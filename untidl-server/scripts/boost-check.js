// Read-only: what someone's supporter tier and server boosts look like in the data (for "my boosts didn't come").
// Usage (on the server, in /home/untidl/app): node scripts/boost-check.js <part of a username or display name>
// It changes nothing; it only reads data/core.json.
const fs = require('fs');
const path = require('path');

const q = String(process.argv[2] || '').toLowerCase();
if (!q) { console.log('Usage: node scripts/boost-check.js <name>'); process.exit(1); }
const dir = process.env.ACCORD_DATA || path.join(__dirname, '..', 'data');
const D = JSON.parse(fs.readFileSync(path.join(dir, 'core.json'), 'utf8'));
const users = Object.values(D.users || {}).filter((u) => !u.bot && (String(u.username || '').toLowerCase().includes(q) || String(u.displayName || '').toLowerCase().includes(q)));
const day = (ts) => (ts ? new Date(ts).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '-');
const TIER = ['none', 'Destekçi', 'Destekçi+', 'Efsane'];

for (const u of users.slice(0, 5)) {
  const s = u.sub || {};
  const tier = s.until > Date.now() ? s.tier || 0 : 0;
  const packs = (u.boostPacks || []).filter((p) => p.until > Date.now());
  const slots = [0, 1, 2, 3][tier] + packs.length;
  console.log(`\n@${u.username} (${u.displayName || ''}) id ${u.id}`);
  console.log(`  tier: ${TIER[tier]} (stored tier ${s.tier ?? '-'}, until ${day(s.until)}, stripe ${!!s.stripe}, renews ${!!s.renews})`);
  console.log(`  bought boosts still running: ${packs.length}${packs.length ? ` (until ${packs.map((p) => day(p.until)).join(', ')})` : ''}`);
  console.log(`  boost slots now: ${slots}`);
  console.log(`  boosts given (${(u.boosts || []).length}): ${(u.boosts || []).map((id, i) => `${D.servers?.[id]?.name || id}${i < slots ? '' : ' (not counting: no slot)'}`).join(', ') || 'none'}`);
}
if (!users.length) console.log('Nobody matches that.');
else if (users.length > 5) console.log(`\n(${users.length - 5} more match; be more exact)`);
