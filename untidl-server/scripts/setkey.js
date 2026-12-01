// Puts secret keys into accord.config.json without them ever showing on screen, in the shell history or in a chat.
// Asks for each one (typing is hidden), keeps the old file next to it (accord.config.json.bak-<time>), writes the new
// one in one step (a half-written file can't be left behind) and checks it reads back. Prints only which sections and
// fields are set, never the values. Empty answer = leave that field as it is.
//   node scripts/setkey.js <section> <field> [field…]
//   e.g. node scripts/setkey.js didit apiKey webhookSecret workflowId
const fs = require('fs');
const path = require('path');
const { readConfig } = require('../server/config');

const [section, ...fields] = process.argv.slice(2);
if (!section || !fields.length || !/^[A-Za-z][\w]*$/.test(section) || fields.some((f) => !/^[A-Za-z][\w]*$/.test(f))) {
  console.log('Usage: node scripts/setkey.js <section> <field> [field…]   e.g. node scripts/setkey.js didit apiKey webhookSecret workflowId');
  process.exit(1);
}
const file = path.join(__dirname, '..', 'accord.config.json');

// one hidden line from the keyboard (nothing echoed; Ctrl+C stops without writing anything)
function ask(q) {
  return new Promise((done) => {
    const inp = process.stdin;
    process.stdout.write(q);
    if (!inp.isTTY) { console.log('\nRun this in a real terminal (ssh -t …) so the typing can be hidden.'); process.exit(1); }
    inp.setRawMode(true); inp.resume(); inp.setEncoding('utf8');
    let v = '';
    const on = (s) => {
      for (const ch of s) {
        if (ch === '\u0003') { inp.setRawMode(false); console.log('\nStopped. Nothing was changed.'); process.exit(1); }
        if (ch === '\r' || ch === '\n') {
          inp.setRawMode(false); inp.pause(); inp.removeListener('data', on);
          process.stdout.write(v ? `  (got ${v.length} characters)\n` : '  (left as it is)\n');
          return done(v.trim());
        }
        if (ch === '\u007f' || ch === '\b') { v = v.slice(0, -1); continue; }
        if (ch >= ' ') v += ch;
      }
    };
    inp.on('data', on);
  });
}

(async () => {
  let config = {};
  if (fs.existsSync(file)) {
    const r = readConfig(file);
    if (r.problem && r.problem !== 'fixed') { console.log('accord.config.json is broken and could not be read:', r.problem, '\nRun node scripts/fixconfig.js first.'); process.exit(1); }
    config = r.config || {};
  }
  const cur = (config[section] && typeof config[section] === 'object' && !Array.isArray(config[section])) ? config[section] : {};
  const next = { ...cur };
  let changed = 0;
  for (const f of fields) {
    const v = await ask(`${section}.${f}${cur[f] ? ' (already set, Enter keeps it)' : ''}: `);
    if (v) { next[f] = v; changed++; }
  }
  if (!changed) { console.log('Nothing typed. Nothing was changed.'); process.exit(0); }
  config[section] = next;

  if (fs.existsSync(file)) {
    const backup = `${file}.bak-${Date.now()}`;
    fs.copyFileSync(file, backup);
    try { fs.chmodSync(backup, 0o600); } catch {}
    console.log('Old file kept as', path.basename(backup));
  }
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
  JSON.parse(fs.readFileSync(tmp, 'utf8')); // reads back, or throws before touching the real file
  fs.renameSync(tmp, file);
  console.log(`Saved. ${section}: ${Object.keys(next).filter((k) => next[k]).join(', ')} set.`);
  console.log('Sections:', Object.keys(config).join(', '));
  console.log('Now restart the server: node scripts/restart.js');
})();
