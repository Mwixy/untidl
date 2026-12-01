// Stripe: how much money came in, and stop every subscription from renewing. Run ON THE SERVER (it reads the Stripe key
// from accord.config.json there; nothing secret is printed):
//   node scripts/subs-shutdown.js            → the money report and the subscriptions that would be stopped (changes nothing)
//   node scripts/subs-shutdown.js --cancel   → the same, then every running subscription is set to end at the end of
//                                              its paid period (no more charges; people keep what they already paid for)
// Google Play subscriptions are not at Stripe: they are cancelled in the Play Console (Order management).
const fs = require('fs');
const path = require('path');

let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'accord.config.json'), 'utf8')).stripe || {}; } catch { /* none */ }
const KEY = process.env.STRIPE_SECRET_KEY || cfg.secretKey || '';
if (!/^(sk|rk)_(test|live)_/.test(KEY)) { console.log('No Stripe key on this server: nothing to do.'); process.exit(0); }
const MODE = KEY.includes('_live_') ? 'LIVE (real money)' : 'TEST (no real money)';
const CANCEL = process.argv.includes('--cancel');

const form = (obj, prefix = '', out = new URLSearchParams()) => {
  for (const [k, v] of Object.entries(obj || {})) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
};
async function api(method, p, params) {
  const r = await fetch('https://api.stripe.com/v1' + p + (method === 'GET' && params ? '?' + form(params) : ''), {
    method, headers: { Authorization: 'Bearer ' + KEY, ...(method === 'GET' ? {} : { 'Content-Type': 'application/x-www-form-urlencoded' }) },
    body: method === 'GET' ? undefined : form(params || {}), signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || `Stripe answered ${r.status}`);
  return j;
}
/** every item of a Stripe list, page by page */
async function all(p, params = {}) {
  const out = [];
  let after;
  for (;;) {
    const r = await api('GET', p, { ...params, limit: 100, ...(after ? { starting_after: after } : {}) });
    out.push(...r.data);
    if (!r.has_more || !r.data.length) return out;
    after = r.data[r.data.length - 1].id;
  }
}
const money = (minor, cur) => `${(minor / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${String(cur).toUpperCase()}`;
const day = (s) => new Date(s * 1000).toISOString().slice(0, 10);

(async () => {
  console.log(`Stripe mode: ${MODE}\n`);
  // ---- the money: every balance movement (what came in, fees, refunds)
  const tx = await all('/balance_transactions');
  const by = {};
  let first = Infinity, last = 0;
  for (const t of tx) {
    const c = (by[t.currency] ||= { gross: 0, fees: 0, refunds: 0, net: 0, payments: 0 });
    if (t.type === 'charge' || t.type === 'payment') { c.gross += t.amount; c.payments++; first = Math.min(first, t.created); last = Math.max(last, t.created); }
    if (t.type === 'refund' || t.type === 'payment_refund') c.refunds += -t.amount;
    c.fees += t.fee;
    if (t.type !== 'payout') c.net += t.net;
  }
  console.log('=== MONEY ===');
  if (!Object.keys(by).length) console.log('No payments at all.');
  for (const [cur, c] of Object.entries(by)) {
    console.log(`${cur.toUpperCase()}: ${c.payments} payments · came in ${money(c.gross, cur)} · refunded ${money(c.refunds, cur)} · Stripe fees ${money(c.fees, cur)} · left after fees and refunds ${money(c.net, cur)}`);
  }
  if (first < Infinity) console.log(`First payment ${day(first)}, last payment ${day(last)}`);
  const payouts = tx.filter((t) => t.type === 'payout');
  if (payouts.length) console.log(`Sent to the bank account: ${payouts.length} payouts, ${Object.entries(payouts.reduce((m, t) => ((m[t.currency] = (m[t.currency] || 0) - t.amount), m), {})).map(([c, a]) => money(a, c)).join(', ')}`);

  // ---- the subscriptions still running
  const subs = (await all('/subscriptions', { status: 'all' })).filter((s) => ['active', 'trialing', 'past_due', 'unpaid'].includes(s.status));
  const renewing = subs.filter((s) => !s.cancel_at_period_end);
  console.log(`\n=== SUBSCRIPTIONS ===\nRunning: ${subs.length} · still set to renew: ${renewing.length} · already set to end: ${subs.length - renewing.length}`);
  for (const s of renewing) {
    const end = s.current_period_end || s.items?.data?.[0]?.current_period_end;
    console.log(`  ${s.id} · ${s.status} · ${money(s.items?.data?.[0]?.price?.unit_amount || 0, s.currency)} / ${s.items?.data?.[0]?.price?.recurring?.interval || '?'} · paid until ${end ? day(end) : '?'}`);
  }
  if (!CANCEL) { console.log(`\nNothing changed. To stop all ${renewing.length} from renewing: node scripts/subs-shutdown.js --cancel`); return; }

  console.log(`\nStopping ${renewing.length} subscriptions from renewing…`);
  let ok = 0, bad = 0;
  for (const s of renewing) {
    try { await api('POST', '/subscriptions/' + s.id, { cancel_at_period_end: true }); ok++; } catch (e) { bad++; console.log(`  FAILED ${s.id}: ${e.message}`); }
  }
  console.log(`Done: ${ok} will end at the end of their paid period (no more charges)${bad ? `, ${bad} failed (see above)` : ''}.`);
  console.log('Google Play subscriptions are not at Stripe: cancel those in the Play Console → Order management.');
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
