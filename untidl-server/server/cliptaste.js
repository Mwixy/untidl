// What each person likes in Clips, learned from what they do (the For You side of the feed, server/clips.js score).
//
// How the big short-video apps describe it (TikTok's "How TikTok recommends videos #ForYou", the "Algo 101" summary:
// predicted like / comment / watch time / play, each weighted; ByteDance's Monolith: learn from every interaction at
// once, let old interests fade): every clip has a few features (who made it, its hashtags, its song), and every time
// someone watches, likes, comments, shares, dislikes or says "not interested", those features move up or down for them.
//
//   D.clipTaste[uid] = { c: { creatorId: w }, t: { tag: w }, s: { songId: w }, at }   (long-term: half-life 14 days)
//   (in memory only) session[uid] = the same, half-life 20 minutes   (this sitting: three dance clips swiped away and
//   dance steps back now, not tomorrow)
// affinity(uid, c): -1 … 1, how much this person should like this clip by what it is. Bounded, so one feature can't
// take over the feed, and each list keeps only its strongest entries so it stays small.

const LONG_HALF = 14 * 86400e3;
const SESSION_HALF = 20 * 60e3;
const KEEP = { c: 80, t: 120, s: 40 };

// how much each thing someone does says (watching through and sharing say the most; a quick swipe away and the
// negative buttons count strongly against, as in the open-sourced ranking weights where "not interested" outweighs
// many likes)
const SIGNAL = { like: 1.5, comment: 2.5, share: 3, dislike: -3, notInterested: -4 };
function viewSignal(part) {
  if (part < 0.15) return -0.7;   // swiped away straight off
  if (part < 0.5) return 0.05;
  if (part < 0.9) return 0.5;
  if (part < 1.2) return 1;       // watched to the end
  return 1.6;                     // watched it again
}

module.exports = function clipTaste({ D, store, tagsOf }) {
  D.clipTaste ||= {};
  const session = new Map(); // uid -> profile (this sitting)

  // a clip's features (tags parsed once per caption)
  const tagCache = new WeakMap();
  function featuresOf(c) {
    let x = tagCache.get(c);
    if (!x || x.cap !== c.caption) { x = { cap: c.caption, tags: tagsOf(c.caption || '').slice(0, 8) }; tagCache.set(c, x); }
    return { creator: c.userId, tags: x.tags, song: c.music?.id ? String(c.music.id) : null };
  }

  const fade = (p, half, now) => {
    const k = Math.pow(0.5, (now - (p.at || now)) / half);
    if (k < 0.999) for (const part of ['c', 't', 's']) for (const id in p[part]) { p[part][id] *= k; if (Math.abs(p[part][id]) < 0.02) delete p[part][id]; }
    p.at = now;
  };
  const trim = (p) => {
    for (const part of ['c', 't', 's']) {
      const e = Object.entries(p[part]);
      if (e.length > KEEP[part]) p[part] = Object.fromEntries(e.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, KEEP[part]));
    }
  };
  const blank = () => ({ c: {}, t: {}, s: {}, at: Date.now() });
  const add = (o, id, v) => { if (id) o[id] = Math.max(-12, Math.min(12, (o[id] || 0) + v)); };

  /** someone did something with a clip: `kind` is 'view' (with how much of it they watched), 'like', 'comment',
   *  'share', 'dislike' or 'notInterested' */
  function learn(uid, c, kind, part = 0) {
    if (!uid || !c || c.userId === uid) return;
    const v = kind === 'view' ? viewSignal(part) : SIGNAL[kind] || 0;
    if (!v) return;
    const f = featuresOf(c), now = Date.now();
    const per = f.tags.length ? v / Math.sqrt(f.tags.length) : 0; // (many tags: each says a little less)
    for (const [p, half] of [[(D.clipTaste[uid] ||= blank()), LONG_HALF], [session.get(uid) || (session.set(uid, blank()), session.get(uid)), SESSION_HALF]]) {
      fade(p, half, now);
      add(p.c, f.creator, kind === 'notInterested' ? v : v * 0.9);
      for (const tag of f.tags) add(p.t, tag, per);
      add(p.s, f.song, v * 0.6);
      trim(p);
    }
    store.touch();
  }

  const raw = (p, f) => {
    if (!p) return 0;
    let sum = (p.c[f.creator] || 0) * 0.9 + (f.song ? (p.s[f.song] || 0) * 0.6 : 0);
    if (f.tags.length) { let t = 0; for (const tag of f.tags) t += p.t[tag] || 0; sum += t / Math.sqrt(f.tags.length); }
    return sum;
  };
  /** -1 … 1: how much this person should like this clip (long-term), and how this sitting is going with its kind */
  function affinity(uid, c) {
    const f = featuresOf(c);
    const long = Math.tanh(raw(D.clipTaste[uid], f) / 5);
    const s = session.get(uid);
    const now = s ? Math.tanh(raw(s, f) / 3) * Math.pow(0.5, (Date.now() - s.at) / SESSION_HALF) : 0;
    return { long, now };
  }
  /** does this person have a taste yet (enough to steer by)? */
  const known = (uid) => { const p = D.clipTaste[uid]; return !!p && Object.keys(p.c).length + Object.keys(p.t).length >= 4; };
  const forget = (uid) => { delete D.clipTaste[uid]; session.delete(uid); };
  // (sessions nobody touched for an hour go)
  setInterval(() => { const old = Date.now() - 3600e3; for (const [uid, s] of session) if (s.at < old) session.delete(uid); }, 600e3).unref();

  return { learn, affinity, known, forget };
};
