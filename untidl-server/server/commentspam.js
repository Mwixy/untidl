// Spam in clip comments: the same words pasted under many clips, a link pushed around, or comments on clip after clip at
// a speed nobody reads at. Kept in memory for WINDOW only. The same words on a third clip are refused and the earlier ones
// are hidden and go to the moderators; a link needs one clip less. Refused three times: no comments for COOLDOWN.
// Short words ("nice", "lol") are what people really write everywhere, so they never count.
const WINDOW = 15 * 60e3;
const SAME_CLIPS = 3;       // clips with the same words
const LINK_CLIPS = 2;       // clips with the same link
const BURST = 8;            // comments on different clips…
const BURST_MS = 60e3;      // …in this time
const STRIKES = 3;
const COOLDOWN = 30 * 60e3;
const MIN_LENGTH = 8;       // (letters and numbers left after cleaning)
const SIMILAR = 0.8;

/** the words without what spam changes to look different: case, accents, spaces, signs, emoji, repeated letters */
const clean = (text) => text.toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]/gu, '').replace(/(.)\1{2,}/gu, '$1$1');
const pairs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) || 0) + 1); } return m; };
/** how alike two cleaned texts are, 0 to 1 (a changed word or two still counts as the same) */
function alike(a, b) {
  if (a === b) return 1;
  const x = pairs(a), y = pairs(b);
  let both = 0;
  for (const [p, n] of x) both += Math.min(n, y.get(p) || 0);
  return (2 * both) / Math.max(1, a.length + b.length - 2);
}
const LINK = /(https?:\/\/|www\.|\b[\w-]+\.(com|net|org|gg|io|me|xyz|ru)\b|discord\.gg|t\.me)/i;

module.exports = function commentSpam() {
  const seen = new Map();    // uid -> [{ at, clip, comment, words, link }]
  const strikes = new Map(); // uid -> { n, at }
  const blocked = new Map(); // uid -> until

  setInterval(() => {
    const now = Date.now();
    for (const [uid, list] of seen) { const keep = list.filter((x) => now - x.at < WINDOW); if (keep.length) seen.set(uid, keep); else seen.delete(uid); }
    for (const [uid, until] of blocked) if (until < now) blocked.delete(uid);
    for (const [uid, x] of strikes) if (now - x.at > COOLDOWN) strikes.delete(uid);
  }, 5 * 60e3).unref();

  /**
   * May this go up? { spam: false }, or { spam: true, cooldown, earlier: [{ clip, comment }] } with what to hide.
   * Call before saving the comment; note() afterwards.
   */
  function check(uid, clip, text) {
    const now = Date.now();
    if (blocked.get(uid) > now) return { spam: true, cooldown: true, earlier: [] };
    const list = (seen.get(uid) || []).filter((x) => now - x.at < WINDOW);
    const words = clean(text), link = LINK.test(text);
    const others = list.filter((x) => x.clip !== clip);
    let earlier = [];
    if (words.length >= MIN_LENGTH) {
      const same = others.filter((x) => alike(x.words, words) >= SIMILAR);
      if (new Set(same.map((x) => x.clip)).size + 1 >= (link ? LINK_CLIPS : SAME_CLIPS)) earlier = same;
    }
    const fast = new Set(list.filter((x) => now - x.at < BURST_MS).map((x) => x.clip)).add(clip).size > BURST;
    if (!earlier.length && !fast) return { spam: false };
    const s = strikes.get(uid);
    const n = (s && now - s.at < COOLDOWN ? s.n : 0) + 1;
    strikes.set(uid, { n, at: now });
    if (n >= STRIKES) blocked.set(uid, now + COOLDOWN);
    return { spam: true, cooldown: n >= STRIKES, earlier: earlier.map((x) => ({ clip: x.clip, comment: x.comment })) };
  }
  function note(uid, clip, comment, text) {
    const list = seen.get(uid) || [];
    list.push({ at: Date.now(), clip, comment, words: clean(text), link: LINK.test(text) });
    seen.set(uid, list.slice(-60));
  }
  return { check, note };
};
