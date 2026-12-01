// :shortcodes: in every text box of the app, not only the message box.
// Typing ":smi" shows suggestions next to the box you are in; a finished ":smile:" turns into the emoji at once.
// Works in comments and replies on clips, server and channel names, announcements, bios, captions, story text...
// The message box keeps its own, richer version (emoji.js attachAutocomplete: it also does @ and #).
import { searchEmoji, emojiForShortcode, emojiImg, loadEmoji } from './emoji.js';
import { h, esc } from './util.js';
import { myEmojis } from './markdown.js';
import { S, uname } from './state.js';

// boxes where a ":" is never an emoji: logins, codes, searches, addresses, colours
const SKIP_NAME = /^(username|usernames|login|email|password|pass|code|q|mid|owner|names|url|link)$/i;
const eligible = (el) => {
  if (!el || el.id === 'composer-input' || el.readOnly || el.disabled || el.closest?.('[data-no-emoji]')) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT' || !['text', ''].includes((el.getAttribute('type') || '').toLowerCase())) return false;
  if (SKIP_NAME.test(el.name || '') || el.dataset.hex !== undefined || el.dataset.vanity !== undefined) return false;
  return !/search/i.test(el.className) && !el.closest('.gif-picker, .emoji-picker, .game-picker, .auth, #auth');
};

let box = null, items = [], sel = 0, range = null, target = null;
const close = () => { box?.remove(); box = null; items = []; target = null; };
const setValue = (el, value, caret) => {
  el.value = el.maxLength > 0 ? value.slice(0, el.maxLength) : value;
  el.selectionStart = el.selectionEnd = Math.min(caret, el.value.length);
  el.dispatchEvent(new Event('input', { bubbles: true })); // (so the page that owns the box notices the change)
};
const choose = (i) => {
  const e = items[i], el = target;
  if (!e || !el || !range) return close();
  const v = el.value;
  close();
  setValue(el, v.slice(0, range[0]) + e.u + ' ' + v.slice(range[1]), range[0] + e.u.length + 1);
  el.focus();
};
const render = () => {
  if (!items.length || !target) return close();
  if (!box) {
    box = h('<div class="emoji-ac emoji-ac-float" role="listbox"></div>');
    box.addEventListener('mousedown', (e) => { const row = e.target.closest('[data-i]'); if (row) { e.preventDefault(); choose(+row.dataset.i); } });
    document.body.append(box);
  }
  if (items[0].person) box.innerHTML = '<div class="emoji-ac-title" data-nt>@</div>' + items.map((e, i) => `<div class="emoji-ac-row ac-person ${i === sel ? 'sel' : ''}" data-i="${i}" data-nt><span>${esc(e.person.name)}</span><small>${esc(e.person.username)}</small></div>`).join('');
  else box.innerHTML = '<div class="emoji-ac-title">EMOJI</div>' + items.map((e, i) => `<div class="emoji-ac-row ${i === sel ? 'sel' : ''}" data-i="${i}">${e.custom ? `<img class="emoji" src="${esc(e.custom)}" alt="">` : emojiImg(e.u)}<span>:${esc(e.s[0])}:</span></div>`).join('');
  // under the box if there is room, otherwise above it
  const r = target.getBoundingClientRect();
  const hgt = box.offsetHeight;
  box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + 'px';
  box.style.top = (r.bottom + hgt + 8 < innerHeight ? r.bottom + 4 : Math.max(8, r.top - hgt - 4)) + 'px';
};

document.addEventListener('input', (e) => {
  const el = e.target;
  if (!eligible(el)) return;
  const pos = el.selectionStart ?? el.value.length;
  const before = el.value.slice(0, pos);
  // "@" in a box where people can be tagged (the bio): friends first, then everyone else this app knows
  const at = el.closest('[data-mentions]') && before.match(/(^|\s)@([a-zA-Z0-9_.]{0,32})$/);
  if (at) {
    const q = at[2].toLowerCase();
    const people = Object.values(S.users || {}).filter((u) => u && !u.deleted && u.username && u.username !== 'unknown-user')
      .map((u) => ({ username: u.username, name: uname(u), friend: S.rels?.[u.id] === 'friend' }))
      .filter((p) => p.username.includes(q) || p.name.toLowerCase().includes(q))
      .sort((a, b) => (b.friend - a.friend) || (b.username.startsWith(q) - a.username.startsWith(q)) || a.name.localeCompare(b.name)).slice(0, 8);
    target = el;
    range = [pos - at[2].length - 1, pos];
    items = people.map((p) => ({ u: '@' + p.username, person: p }));
    sel = 0;
    return render();
  }
  if (!before.includes(':')) return close();
  // a completed :code: turns into the emoji right away
  const done = before.match(/(^|[\s>(]):([a-z0-9_+\-]{2,40}):$/i);
  if (done && emojiForShortcode(done[2])) {
    const start = pos - done[2].length - 2;
    const u = emojiForShortcode(done[2]);
    close();
    return setValue(el, el.value.slice(0, start) + u + el.value.slice(pos), start + u.length);
  }
  const m = before.match(/(^|[\s>(]):([a-z0-9_+\-]{2,40})$/i);
  if (!m) return close();
  target = el;
  range = [pos - m[2].length - 1, pos];
  // the custom emoji of this person's servers first, in the boxes where they are understood (they stay as :name:
  // in the box and become the picture when it is saved or sent)
  const q = m[2].toLowerCase();
  const own = el.closest('[data-custom-emoji]') ? myEmojis().filter((x) => x.name.includes(q)).sort((a, b) => b.name.startsWith(q) - a.name.startsWith(q)).slice(0, 5).map((x) => ({ u: `:${x.name}:`, s: [x.name], custom: x.url })) : [];
  items = [...own, ...searchEmoji(m[2], 8 - own.length)];
  sel = 0;
  render();
}, true);

// while suggestions are open they take the arrows, Enter, Tab and Esc (before the form the box sits in does)
document.addEventListener('keydown', (e) => {
  if (!box || !items.length || e.target !== target) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; render(); }
  else if (e.key === 'Enter' || e.key === 'Tab') choose(sel);
  else if (e.key === 'Escape') close();
  else return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
}, true);
document.addEventListener('focusout', (e) => { if (e.target === target) setTimeout(close, 150); }, true);
window.addEventListener('resize', close);
loadEmoji();
