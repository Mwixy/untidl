// Google Play Billing (Android): Dalga packs, and the Tide subscriptions (Tide Basic / Plus / Pro, monthly, renewing).
// Google's payment sheet takes the money; the server checks the purchase with Google (server/googleplay.js) and gives
// the Dalga (then the pack is consumed so it can be bought again) or the tier until the subscription's end (then it
// is acknowledged). A subscription renewing is seen again each time the app connects, and by the server itself.
// The Dalga page is a web page (public/js/dalga.js) inside app/page.js, which passes its requests here.
// Only builds that have the native part (expo-iap) can do this; on older ones `available()` is false.
import { Platform } from 'react-native';
import { req, S } from './data';

let iap = null;
if (Platform.OS === 'android') {
  try {
    if (require('expo-modules-core').requireOptionalNativeModule('ExpoIap')) iap = require('expo-iap');
  } catch { iap = null; }
}
export const SKUS = ['dalga_4', 'dalga_25', 'dalga_50', 'dalga_100'];
// the Tide subscriptions in Play Console (Monetize → Subscriptions), each with a monthly base plan
export const SUB_SKUS = ['tide_basic', 'tide_plus', 'tide_pro'];
export const available = () => !!iap;

let ready = null;
let waiting = null; // (the screen that started a purchase hears how it went)
const tell = (x) => { waiting?.(x); if (x.type !== 'pending') waiting = null; };
const cancelled = (e) => e?.code === 'user-cancelled' || e?.code === iap?.ErrorCode?.UserCancelled;

/** a finished purchase: the server checks it and gives the Dalga, and only then is it consumed */
async function settle(p) {
  if (p.purchaseState === 'pending') return tell({ type: 'pending' });
  if (!p.purchaseToken) return;
  if (SUB_SKUS.includes(p.productId)) {
    // a subscription: the server checks it, gives the tier until it ends, and acknowledges it with Google
    const r = await req('pay:google:sub', { productId: p.productId, token: p.purchaseToken });
    if (r.error) return tell({ type: 'error', message: r.error });
    try { await iap.finishTransaction({ purchase: p, isConsumable: false }); } catch {}
    return tell({ type: 'done', sub: r.sub });
  }
  const r = await req('pay:google', { productId: p.productId, token: p.purchaseToken });
  if (r.error) return tell({ type: 'error', message: r.error }); // (not consumed: it is tried again next time)
  try { await iap.finishTransaction({ purchase: p, isConsumable: true }); } catch {}
  tell({ type: 'done', dalga: r.dalga });
}

/** connects to Google Play once, and finishes purchases left over from before (the app closed, no connection) */
export function connect() {
  if (!iap) return Promise.resolve(false);
  ready ||= (async () => {
    if (!(await iap.initConnection())) { ready = null; return false; }
    iap.purchaseUpdatedListener((p) => { settle(p).catch(() => tell({ type: 'error' })); });
    iap.purchaseErrorListener((e) => tell({ type: cancelled(e) ? 'cancelled' : 'error', message: e?.message }));
    // (left over packs, and the subscriptions running: a renewal moves the tier's end date on)
    try { for (const p of await iap.getAvailablePurchases()) if (SKUS.includes(p.productId) || SUB_SKUS.includes(p.productId)) await settle(p).catch(() => {}); } catch {}
    return true;
  })().catch(() => { ready = null; return false; });
  return ready;
}

/** the packs with Google's prices, in the phone's currency */
export async function products() {
  if (!(await connect())) return [];
  const list = await iap.fetchProducts({ skus: SKUS, type: 'in-app' });
  return (list || []).map((x) => ({ id: x.id, price: x.displayPrice }));
}

/** opens Google's payment sheet for one pack; `done` hears { type: 'done' | 'cancelled' | 'pending' | 'error' } */
export async function buy(sku, done) {
  if (!SKUS.includes(sku) || !(await connect())) return done({ type: 'error' });
  waiting = done;
  try {
    await iap.requestPurchase({ request: { google: { skus: [sku], obfuscatedAccountId: S.me?.id } }, type: 'in-app' });
  } catch (e) { tell({ type: cancelled(e) ? 'cancelled' : 'error', message: e?.message }); }
}

// An offer with a free phase is a free trial (made in the Play Console on the subscription: Google only lists it to
// people who may still have it). The base plan is the offer without one: what "Subscribe" buys.
const phasesOf = (o) => o?.pricingPhasesAndroid?.pricingPhaseList || [];
const isFree = (o) => phasesOf(o).some((p) => Number(p.priceAmountMicros) === 0);
const daysOf = (period) => { const m = /^P(?:(\d+)W)?(?:(\d+)D)?$/.exec(period || ''); return m ? (+m[1] || 0) * 7 + (+m[2] || 0) : 0; };
/** the Tide subscriptions: [{ id, price (the monthly one), offerToken, trialToken (null: no trial for this person), trialDays }] */
export async function subProducts() {
  if (!(await connect())) return [];
  const list = await iap.fetchProducts({ skus: SUB_SKUS, type: 'subs' });
  return (list || []).map((x) => {
    const offers = (x.subscriptionOffers || []).filter((y) => y.offerTokenAndroid);
    const trial = offers.find(isFree) || null;
    const base = offers.find((y) => !isFree(y) && (!y.id || y.id === y.basePlanIdAndroid)) || offers.find((y) => !isFree(y)) || {};
    const paid = phasesOf(base).slice(-1)[0];
    return {
      id: x.id, price: paid?.formattedPrice || base.displayPrice || x.displayPrice, offerToken: base.offerTokenAndroid || null,
      trialToken: trial?.offerTokenAndroid || null, trialDays: trial ? daysOf(phasesOf(trial).find((p) => Number(p.priceAmountMicros) === 0)?.billingPeriod) || 7 : 0,
    };
  });
}
let trialCache = null;
/** does Google offer this person the Tide Pro free trial? (asked once per app start; false where there's no Play) */
export const trialOffered = () => (trialCache ||= (available() ? subProducts().then((l) => !!l.find((p) => p.id === 'tide_pro')?.trialToken).catch(() => false) : Promise.resolve(false)));

/** Google's subscription sheet for one tier (the one running now is replaced: an upgrade or a downgrade) */
export async function subscribe(sku, done, { trial = false } = {}) {
  if (!SUB_SKUS.includes(sku) || !(await connect())) return done({ type: 'error' });
  const p = (await subProducts()).find((x) => x.id === sku);
  const token = trial ? p?.trialToken : p?.offerToken;
  if (trial && !token) return done({ type: 'error', message: 'The free trial is not available for this account.' });
  if (!token) return done({ type: 'error', message: 'This subscription is not available in Google Play yet.' });
  if (trial) trialCache = null;
  waiting = done;
  let old = null;
  try { old = (await iap.getAvailablePurchases()).find((x) => SUB_SKUS.includes(x.productId) && x.productId !== sku); } catch {}
  try {
    await iap.requestPurchase({
      request: { google: { skus: [sku], subscriptionOffers: [{ sku, offerToken: token }], obfuscatedAccountId: S.me?.id, ...(old?.purchaseToken ? { purchaseToken: old.purchaseToken } : {}) } },
      type: 'subs',
    });
  } catch (e) { tell({ type: cancelled(e) ? 'cancelled' : 'error', message: e?.message }); }
}

/** Google Play's own page to manage or cancel the subscription */
export function manageSubs() {
  try { return iap.deepLinkToSubscriptions?.({ skuAndroid: undefined, packageNameAndroid: 'com.untidl.app' }); } catch { return null; }
}
