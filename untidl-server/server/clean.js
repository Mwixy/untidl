// What browsers and the desktop app get: the JS, CSS and HTML of public/ without the comments (they stay in the
// files here, for us). esbuild reads the code properly, so a "//" inside a string, a URL or a regex is never taken
// for a comment. A cleaned file is kept in memory until the file changes; if cleaning ever fails, the file goes out
// as it is.
const fs = require('fs');
const path = require('path');
let esbuild = null;
try { esbuild = require('esbuild'); } catch { /* not installed: everything goes out as it is */ }

const opts = (loader) => ({ loader, legalComments: 'none', charset: 'utf8', logLevel: 'silent', minifyWhitespace: true }); // (on one line: no comment survives, not even where esbuild would keep one)
const failed = new Set(); // (each file's failure is logged once)
function js(code, name = '') {
  if (!esbuild) return code;
  try { return esbuild.transformSync(code, opts('js')).code; } catch (e) { if (!failed.has(name)) { failed.add(name); console.error('[clean] js', name, e.message.split('\n')[0]); } return code; }
}
function css(code, name = '') {
  if (!esbuild) return code;
  try { return esbuild.transformSync(code, opts('css')).code; } catch (e) { if (!failed.has(name)) { failed.add(name); console.error('[clean] css', name, e.message.split('\n')[0]); } return code; }
}
/** an HTML page: its <!-- comments -->, and the comments in its own <script> and <style> blocks */
function html(code, name = '') {
  return code
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
    .replace(/(<script\b(?![^>]*\bsrc=)(?![^>]*type="application\/(?:ld\+)?json")[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, body, b) => (body.trim() ? a + js(body, name + ' <script>') + b : m))
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, a, body, b) => (body.trim() ? a + css(body, name + ' <style>') + b : m));
}

const cache = new Map(); // file -> { mtime, text }
/** a file of public/, cleaned (null when it isn't a JS, CSS or HTML file) */
function file(abs) {
  const ext = path.extname(abs).toLowerCase();
  if (!['.js', '.mjs', '.css', '.html'].includes(ext)) return null;
  let st;
  try { st = fs.statSync(abs); } catch { return null; }
  if (!st.isFile()) return null;
  const hit = cache.get(abs);
  if (hit && hit.mtime === st.mtimeMs) return hit.text;
  const raw = fs.readFileSync(abs, 'utf8');
  const text = ext === '.css' ? css(raw, abs) : ext === '.html' ? html(raw, abs) : js(raw, abs);
  cache.set(abs, { mtime: st.mtimeMs, text });
  return text;
}

module.exports = { js, css, html, file, on: () => !!esbuild };
