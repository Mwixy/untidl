// Emoji as the web app draws them: Twemoji pictures (the server has them: /twemoji/<code>.svg, public/js/emoji.js),
// so they look the same on every phone, and servers' own emoji (<:name:hash.ext>, /media/hash.ext).
import { S } from './data';
import { url } from './config';

/** Twemoji's file name for an emoji: its code points in hex, without the variation selector (unless it is a ZWJ sequence) */
export function emojiCode(e) {
  const s = e.includes('‍') ? e : e.replace(/️/g, '');
  return [...s].map((c) => c.codePointAt(0).toString(16)).join('-');
}
export const twemoji = (e) => url(`/twemoji/${emojiCode(e)}.svg`);

/** one emoji, or a run of them joined into one (flags, skin tones, families): what Twemoji has a picture for */
export const EMOJI = /(\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic}(️|[\u{1F3FB}-\u{1F3FF}])?(‍\p{Extended_Pictographic}(️|[\u{1F3FB}-\u{1F3FF}])?)*)/gu;

/** a server's own emoji token, from the picker */
export const customToken = (e) => `<:${e.name}:${String(e.url).replace(/^\/media\//, '')}>`;

/** every server emoji I can use: [{ name, url, server }] (the web app's markdown.js has the same list) */
export function customEmojis() {
  const out = [], seen = new Set();
  for (const id of S.serverOrder || []) {
    const s = S.servers[id];
    for (const e of s?.emojis || []) if (!seen.has(e.id)) { seen.add(e.id); out.push({ ...e, server: s.name }); }
  }
  return out;
}
