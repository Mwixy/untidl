// Who the ban-evasion / VPN guard (server/guard.js) turned away, per day and kind: to see whether it stops real
// people. Counts only (no accounts, no addresses). Reads data/core.json (D.evasion, the last 1000 rows; a row
// repeated within 10 minutes is one row with a count); changes nothing.
//   on the server: cd /home/untidl/app && sudo -u untidl node scripts/blocks.js
const fs = require('fs');
const path = require('path');

const DIR = process.env.ACCORD_DATA || path.join(__dirname, '..', 'data');
const D = JSON.parse(fs.readFileSync(path.join(DIR, 'core.json'), 'utf8'));
const rows = D.evasion || [];
const dayOf = (t) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
const days = new Map();
const kinds = new Set();
for (const e of rows) {
  if (!e.blocked) continue;
  const k = `${e.kind}/${e.action || '?'}`;
  kinds.add(k);
  const d = days.get(dayOf(e.at)) || {};
  d[k] = (d[k] || 0) + (e.count || 1);
  days.set(dayOf(e.at), d);
}
const cols = [...kinds].sort();
console.log(`Turned away by the guard (${rows.length} rows kept, oldest ${rows[0] ? dayOf(rows[0].at) : '-'}). kind/action:`);
console.log(['day       ', ...cols.map((c) => c.padStart(16))].join(' '));
for (const [day, d] of [...days].sort()) console.log([day, ...cols.map((c) => String(d[c] || 0).padStart(16))].join(' '));
const s = { blockVpn: true, blockHosting: true, ...(D.settings?.netguard || {}) };
console.log(`\nSettings: VPN block ${s.blockVpn ? 'on' : 'off'}, hosting block ${s.blockHosting ? 'on' : 'off'}, time-zone check ${s.tzCheck === false ? 'off' : 'on'}`);
console.log(`Accounts allowed a VPN: ${Object.values(D.users || {}).filter((u) => u.vpnOk && !u.deleted).length}`);
