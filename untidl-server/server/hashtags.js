// #hashtags in clip captions and UnReads reads: what counts as one, and how two are the same tag.
// A tag is letters, numbers and _ after a # that starts a word (so "&#39;" or "a#b" are not tags). Two tags are the
// same whatever the case or the Turkish letters: "#Günaydın", "#gunaydin" and "#GÜNAYDIN" are one tag.
const RE = /(?:^|[^\p{L}\p{N}_&#])#([\p{L}\p{N}_]{1,40})/gu;

const fold = (x) => String(x || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

/** the tags in a text, folded, each once */
function tagsOf(text) {
  const out = new Set();
  for (const m of String(text || '').matchAll(RE)) out.add(fold(m[1]));
  return [...out];
}
/** "#Tag" (or "Tag") typed in a search box, as a folded tag; null if it isn't one tag */
function asTag(q) {
  const m = /^#([\p{L}\p{N}_]{1,40})$/u.exec(String(q || '').trim());
  return m ? fold(m[1]) : null;
}
/** the most used tags in some texts: [{ tag, count }], the tag as it was written most often */
function trending(texts, n = 12) {
  const count = new Map(), shown = new Map();
  for (const text of texts) {
    const seen = new Set();
    for (const m of String(text || '').matchAll(RE)) {
      const k = fold(m[1]);
      if (seen.has(k)) continue;
      seen.add(k);
      count.set(k, (count.get(k) || 0) + 1);
      const s = shown.get(k) || new Map();
      s.set(m[1], (s.get(m[1]) || 0) + 1);
      shown.set(k, s);
    }
  }
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([k, c]) => ({ tag: [...shown.get(k)].sort((a, b) => b[1] - a[1])[0][0], count: c }));
}
module.exports = { tagsOf, asTag, trending, fold };
