// After scripts/refund-all.js --go: what was bought with the refunded money is taken back, once, at the next start.
// It reads data/refunds/*-takeback.json and, for each payment:
//   sub         a tier paid through Stripe ends (Stripe ended the subscription too)
//   dalga       the bought Dalga leave the balance (never below 0); a Dalga gift's code goes if nobody used it yet
//   boostpack   that many bought boosts go
//   donate      the donation leaves the "donated" total
//   gift, boostgift (and other gifts)  the buyer's paid gift codes that nobody used yet go
// Each file is applied once (D.settings.refundsApplied[file]); what was done is written in the log ([refund]).
const fs = require('fs');
const path = require('path');

module.exports = function applyRefunds({ D, store, dataDir, changed }) {
  const dir = path.join(dataDir, 'refunds');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('-takeback.json')).sort(); } catch { return; }
  D.settings ||= {};
  const done = (D.settings.refundsApplied ||= {});
  for (const f of files) {
    if (done[f]) continue;
    let items = [];
    try { items = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).items || []; } catch (e) { console.error('[refund] cannot read', f, e.message); continue; }
    const touched = new Set();
    const n = { tiers: 0, dalga: 0, boosts: 0, donations: 0, codes: 0 };
    for (const it of items) {
      const u = D.users[it.uid];
      if (!u) continue;
      touched.add(u.id);
      if (it.kind === 'sub') {
        if (u.sub?.stripe) { delete u.sub; n.tiers++; }
      } else if (it.kind === 'dalga') {
        if (it.gift) {
          const code = D.dalgaPaid?.[it.session];
          if (typeof code === 'string' && D.giftCodes?.[code] && !D.giftCodes[code].claimedBy) { delete D.giftCodes[code]; n.codes++; }
        } else {
          const before = u.dalga || 0;
          u.dalga = Math.max(0, before - (it.count || 0));
          n.dalga += before - u.dalga;
        }
      } else if (it.kind === 'boostpack') {
        const packs = (u.boostPacks || []).sort((a, b) => b.until - a.until);
        const drop = Math.min(packs.length, it.count || 0);
        u.boostPacks = packs.slice(drop);
        n.boosts += drop;
      } else if (it.kind === 'donate') {
        u.donated = Math.max(0, (u.donated || 0) - (it.amount || 0));
        n.donations++;
      } else {
        // a gift bought for someone else: the buyer's paid codes nobody used yet (the newest one for this payment)
        const code = Object.values(D.giftCodes || {}).filter((g) => g.from === u.id && g.paid && !g.claimedBy).sort((a, b) => b.at - a.at)[0];
        if (code) { delete D.giftCodes[code.code]; n.codes++; }
      }
    }
    done[f] = Date.now();
    store.save();
    for (const id of touched) changed?.(id);
    console.log(`[refund] ${f}: ${items.length} payments · tiers ended ${n.tiers} · Dalga taken back ${n.dalga} · boosts taken back ${n.boosts} · donations removed ${n.donations} · unused gift codes removed ${n.codes}`);
  }
};
