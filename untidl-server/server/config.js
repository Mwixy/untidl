// Reading accord.config.json (the keys: GIFs, payments, the call relay, lives…) so that the usual mistakes made while
// editing it by hand don't switch everything off: comments, a comma before } or ], a missing comma between two lines,
// a value broken onto two lines (a long key pasted into a terminal editor), Windows line ends, a BOM, phone-keyboard
// quotes. Used by server/index.js and by scripts/fixconfig.js (which writes the repaired file back).
const fs = require('fs');

/** the text, repaired as far as it safely can be */
function lenient(txt) {
  let out = '', i = 0, inStr = false;
  txt = String(txt).replace(/^﻿/, '').replace(/[“”„]/g, '"');
  while (i < txt.length) {
    const ch = txt[i];
    if (inStr) {
      if (ch === '\\') { out += ch + (txt[i + 1] || ''); i += 2; continue; }
      if (ch === '\r' || ch === '\n') { i++; continue; } // (a key broken onto two lines: joined again)
      out += ch;
      if (ch === '"') inStr = false;
      i++;
      continue;
    }
    if (ch === '"') { inStr = true; out += ch; i++; continue; }
    if (ch === '/' && txt[i + 1] === '/') { while (i < txt.length && txt[i] !== '\n') i++; continue; }
    if (ch === '/' && txt[i + 1] === '*') { i = txt.indexOf('*/', i + 2); i = i < 0 ? txt.length : i + 2; continue; }
    out += ch === '\r' ? '' : ch;
    i++;
  }
  return out
    .replace(/,(\s*[}\]])/g, '$1') // a comma before } or ]
    .replace(/("|\}|\]|\d|true|false|null)([ \t]*\n\s*)(")/g, '$1,$2$3'); // a missing comma at the end of a line
}

/** { config, problem }: problem is null, 'fixed' (read after repairing) or the error (with the line) */
function readConfig(file) {
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { return { config: {}, problem: null }; }
  try { return { config: JSON.parse(raw), problem: null, raw }; } catch (e1) {
    const fixed = lenient(raw);
    try { return { config: JSON.parse(fixed), problem: 'fixed', first: e1.message, raw, fixed }; } catch (e2) {
      const pos = Number((/position (\d+)/.exec(e2.message) || [])[1]);
      const line = Number.isFinite(pos) ? fixed.slice(0, pos).split('\n').length : null;
      return { config: {}, problem: `${e2.message}${line ? ` (around line ${line})` : ''}`, raw };
    }
  }
}

module.exports = { lenient, readConfig };
