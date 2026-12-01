// Google Play Billing for Dalga packs bought in the Android app (mobile/src/lib/billing.js).
// The app buys a pack (product dalga_<n>) and sends its purchase token here. We ask Google whether it is real and
// paid, give the Dalga (with the same bonus as on the website), and consume it so the token can't be used twice.
// Refunds (Google's "voided purchases") take the Dalga back.
// The key: a Google Cloud service account with access to the app in Play Console, as a JSON file the founder puts on
// the server by hand at KEY_FILE (never in the code or the chat). Without it, Play purchases are refused.
//   D.playPaid[purchaseToken] = { uid, n (Dalga given), productId, orderId, at, voided? }
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PKG = 'com.untidl.app';
const KEY_FILE = path.join(__dirname, '..', 'google-play.json');
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}`;

// Tide subscriptions (tide_basic / tide_plus / tide_pro, monthly): the app sends the purchase token; Google says until
// when it runs and whether it renews; the tier is set until then (subs.setPlay) and the purchase acknowledged. Every few
// hours the server asks Google again about each one, so renewals, cancellations and refunds follow by themselves.
//   D.playSubs[purchaseToken] = { uid, productId, tier, at }
const SUB_TIER = { tide_basic: 1, tide_plus: 2, tide_pro: 3 };

module.exports = function googlePlay({ D, store, fail, str, safety, dalga, changed, subs }) {
  let key = null, keyAt = 0, token = null;
  const loadKey = () => {
    if (key || Date.now() - keyAt < 60e3) return key; // (looked for again once a minute until it is there)
    keyAt = Date.now();
    try { key = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8')); } catch { key = null; }
    return key;
  };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  async function accessToken() {
    if (token && token.exp > Date.now() + 60e3) return token.value;
    const k = loadKey();
    if (!k?.client_email || !k?.private_key) throw new Error('no Google Play key');
    const now = Math.floor(Date.now() / 1000);
    const head = b64({ alg: 'RS256', typ: 'JWT' });
    const claim = b64({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
    const sig = crypto.createSign('RSA-SHA256').update(`${head}.${claim}`).sign(k.private_key, 'base64url');
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
    });
    const j = await r.json();
    if (!j.access_token) throw new Error('Google auth: ' + (j.error_description || j.error || r.status));
    token = { value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    return token.value;
  }
  async function api(method, p) {
    const r = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + (await accessToken()) } });
    const text = await r.text();
    const j = text ? JSON.parse(text) : {};
    if (!r.ok) throw Object.assign(new Error(j.error?.message || `Google ${r.status}`), { status: r.status });
    return j;
  }

  // refunds and chargebacks: the Dalga goes back (as much as is left)
  async function voided() {
    if (!loadKey() || !Object.keys(D.playPaid || {}).length) return;
    const since = Date.now() - 29 * 864e5;
    const r = await api('GET', `/purchases/voidedpurchases?maxResults=1000&startTime=${since}`);
    for (const v of r.voidedPurchases || []) {
      const p = D.playPaid?.[v.purchaseToken];
      if (!p || p.voided) continue;
      p.voided = Date.now();
      const took = dalga.take(p.uid, p.n * dalga.UNIT, 'refund');
      safety.log(null, 'play_refund', 'user', p.uid, '', `${p.productId}, ${took / dalga.UNIT} of ${p.n} Dalga taken back`);
      changed(p.uid);
    }
    store.save();
  }
  setInterval(() => voided().catch((e) => console.error('[play] voided', e.message)), 6 * 3600e3).unref();
  setTimeout(() => voided().catch((e) => console.error('[play] voided', e.message)), 60e3).unref();

  /** asks Google about one subscription and sets the tier from what it says; returns the state */
  async function checkSub(token, uid) {
    const g = await api('GET', `/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`);
    const item = (g.lineItems || [])[0] || {};
    const productId = item.productId, tier = SUB_TIER[productId];
    if (!tier) throw Object.assign(new Error('not a Tide subscription'), { mine: true });
    const owner = g.externalAccountIdentifiers?.obfuscatedExternalAccountId;
    if (owner && owner !== uid) throw Object.assign(new Error('This purchase belongs to another account.'), { mine: true });
    const state = g.subscriptionState || '';
    const ok = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'].includes(state);
    const until = ok ? Date.parse(item.expiryTime) || 0 : 0;
    D.playSubs ||= {};
    D.playSubs[token] = { uid, productId, tier, at: D.playSubs[token]?.at || Date.now(), state };
    // (a newer purchase replaces an older one: an upgrade or a downgrade)
    if (g.linkedPurchaseToken && D.playSubs[g.linkedPurchaseToken]) D.playSubs[g.linkedPurchaseToken].replaced = true;
    const u = D.users[uid];
    // (a free trial through Google Play: the account's one trial, so the website's card trial isn't offered after it)
    if (u && !u.trialUsed && (item.offerPhase?.freeTrial || /trial/i.test(item.offerDetails?.offerId || ''))) u.trialUsed = true;
    if (until > Date.now() || u?.sub?.play === token) subs.setPlay(uid, { tier, until: until || Date.now(), renews: !!item.autoRenewingPlan?.autoRenewEnabled && state === 'SUBSCRIPTION_STATE_ACTIVE', token, productId });
    if (g.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING' && ok) {
      api('POST', `/purchases/subscriptions/${productId}/tokens/${encodeURIComponent(token)}:acknowledge`).catch((e) => console.error('[play] ack', e.message));
    }
    store.save();
    return { state, until, tier };
  }
  // every few hours: the subscriptions still running (or just ended) are asked about again
  async function refreshSubs() {
    if (!loadKey()) return;
    for (const [token, x] of Object.entries(D.playSubs || {})) {
      if (x.replaced) continue;
      const u = D.users[x.uid];
      if (!u || u.sub?.play !== token) continue;
      try { await checkSub(token, x.uid); } catch (e) { if (e.status !== 404) console.error('[play] sub', e.message); }
    }
  }
  setInterval(() => refreshSubs().catch(() => {}), 4 * 3600e3).unref();
  setTimeout(() => refreshSubs().catch(() => {}), 90e3).unref();

  function attach(socket, on, uid) {
    on('pay:google:sub', async (d) => {
      if (!loadKey()) fail('Google Play payments are not set up yet.');
      const productId = str(d.productId, 40), token = String(d.token || '').slice(0, 600);
      if (!SUB_TIER[productId] || !token) fail('Choose a tier.');
      const seen = D.playSubs?.[token];
      if (seen && seen.uid !== uid) fail('This purchase belongs to another account.');
      let r;
      try { r = await checkSub(token, uid); } catch (e) {
        if (e.mine) fail(e.message);
        console.error('[play] sub check', e.message);
        fail('Could not check the purchase with Google. Try again in a moment.');
      }
      if (!seen) safety.log(uid, 'sub_play', 'user', uid, '', `${productId}, ${r.state}`);
      return { ok: true, sub: subs.mine(uid) };
    });
    on('pay:google', async (d) => {
      if (!loadKey()) fail('Google Play payments are not set up yet.');
      const productId = str(d.productId, 40), purchase = String(d.token || '').slice(0, 600);
      const m = /^dalga_(\d+)$/.exec(productId), count = m ? Number(m[1]) : 0;
      if (!dalga.PACKS.includes(count) || !purchase) fail('Choose an amount.');
      D.playPaid ||= {};
      const seen = D.playPaid[purchase];
      if (seen) {
        if (seen.uid !== uid) fail('This purchase belongs to another account.');
        return { ok: true, dalga: seen.n, balance: dalga.balance(uid) / dalga.UNIT }; // (already given: the app just didn't hear back)
      }
      let p;
      try { p = await api('GET', `/purchases/products/${productId}/tokens/${encodeURIComponent(purchase)}`); } catch (e) {
        console.error('[play] check', e.message);
        fail('Could not check the purchase with Google. Try again in a moment.');
      }
      if (p.purchaseState === 2) fail('The payment is still pending. Your Dalga arrives when it goes through.');
      if (p.purchaseState !== 0) fail('This purchase was not completed.');
      if (p.obfuscatedExternalAccountId && p.obfuscatedExternalAccountId !== uid) fail('This purchase belongs to another account.');
      if (D.playPaid[purchase]) return { ok: true, dalga: D.playPaid[purchase].n, balance: dalga.balance(uid) / dalga.UNIT }; // (a second request at the same time)
      const n = dalga.bought(uid, count, 'buy_play');
      D.playPaid[purchase] = { uid, n, productId, orderId: p.orderId || '', at: Date.now() };
      store.save();
      safety.log(uid, 'dalga_buy', 'user', uid, '', `${n} Dalga, Google Play ${p.orderId || ''}`);
      // (consumed here too, so the pack can be bought again even if the app is closed before it does it)
      api('POST', `/purchases/products/${productId}/tokens/${encodeURIComponent(purchase)}:consume`).catch((e) => { if (e.status !== 400) console.error('[play] consume', e.message); });
      return { ok: true, dalga: n, balance: dalga.balance(uid) / dalga.UNIT };
    });
  }
  return { attach, ready: () => !!loadKey() };
};
