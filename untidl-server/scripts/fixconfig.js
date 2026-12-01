// Repairs accord.config.json in place (server/config.js lenient): comments, extra or missing commas, values broken
// onto two lines, Windows line ends, a BOM, phone-keyboard quotes. The old file is kept next to it first
// (accord.config.json.bak-<time>). Prints only which sections are there, never the keys.
//   node scripts/fixconfig.js
const fs = require('fs');
const path = require('path');
const { readConfig } = require('../server/config');

const file = path.join(__dirname, '..', 'accord.config.json');
if (!fs.existsSync(file)) { console.log('No accord.config.json here.'); process.exit(1); }
const r = readConfig(file);
if (!r.problem) { console.log('accord.config.json is fine. Sections:', Object.keys(r.config).join(', ')); process.exit(0); }
if (r.problem !== 'fixed') { console.log('Could not repair accord.config.json:', r.problem); process.exit(1); }
const backup = `${file}.bak-${Date.now()}`;
fs.copyFileSync(file, backup);
fs.writeFileSync(file, JSON.stringify(r.config, null, 2) + '\n');
console.log(`Repaired accord.config.json (it had: ${r.first}). The old one is ${path.basename(backup)}.`);
console.log('Sections:', Object.keys(r.config).join(', '));
console.log('Now restart the server: node scripts/restart.js');
