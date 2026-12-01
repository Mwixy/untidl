// A clip's comments fetched ahead, while it plays (components/ClipItem.js), so opening them (app/comments.js) shows
// them at once instead of waiting for the server; they're asked again there, to be up to date. A minute at most.
import { req } from './data';

const cache = new Map(); // clip id -> { r, at }
const pending = new Map(); // clip id -> promise

export function prefetchComments(id) {
  if (!id || cache.has(id) || pending.has(id)) return;
  const p = req('clips:comments', { id }).then((r) => {
    pending.delete(id);
    if (r.error) return;
    cache.set(id, { r, at: Date.now() });
    if (cache.size > 20) cache.delete(cache.keys().next().value);
  });
  pending.set(id, p);
}
/** what was fetched ahead (if it's fresh) */
export function cachedComments(id) {
  const x = cache.get(id);
  return x && Date.now() - x.at < 60e3 ? x.r : null;
}
