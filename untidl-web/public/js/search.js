// Searching messages, like Discord: the box in the chat header (Ctrl+F). Words, plus filters written in the box
// (from: in: has: mentions: before: during: after:), which the little menu under the box helps write. The results
// show in the panel on the right (on phones: the drawer), 25 a page; clicking one jumps to it in its channel.
// The server does the searching (search:messages in server/index.js).
import { S, user, uname, nameHTML, isDMish, serverChannels } from './state.js';
import { req } from './net.js';
import { $, esc, avatar, fmtTime, toast, lsGet, lsSet } from './util.js';
import { icon } from './icons.js';
import { md } from './markdown.js';
import { t, LOCALE } from './i18n.js';
import { isMobile, toggleDrawer } from './mobile.js';

const HAS = [['link', 'link', 'Link'], ['embed', 'layers', 'Embed'], ['file', 'upload', 'File'], ['image', 'image', 'Image'], ['gif', 'playCircle', 'GIF'], ['sticker', 'sticker', 'Sticker'], ['poll', 'poll', 'Poll']];
const FILTERS = [
  ['from:', 'person', 'From a specific user'],
  ['in:', 'hash', 'Sent in a specific channel', true],
  ['has:', 'link', 'Includes a specific type of data'],
  ['mentions:', 'at', 'Mentions a specific user'],
];
const DATES = [['before:', 'Before a specific date'], ['during:', 'During a specific date'], ['after:', 'After a specific date']];
const fold = (x) => String(x || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** where a search is made from: a server (all its channels) or one DM / group */
const scopeOf = (c) => (c && (isDMish(c) ? c.id : c.serverId)) || null;
/** the search shown for this channel's place, if there is one */
export const activeSearch = (c) => (S.search && S.search.scope === scopeOf(c) ? S.search : null);

// ---------------------------------------------------------------- the box in the header

export function searchBoxHTML(c) {
  if (isMobile()) return `<button class="hdr-btn ${activeSearch(c) ? 'on' : ''}" data-act="search" data-tip="${esc(t('Search'))}" data-tip-pos="bottom">${icon('search', 24)}</button>`;
  const q = activeSearch(c)?.q || '';
  return `<div class="hdr-search ${q ? 'has-q' : ''}"><input class="hs-input" id="hs-input" placeholder="${esc(t('Search'))}" value="${esc(q)}" autocomplete="off" spellcheck="false"><span class="hs-ic">${icon('search', 16)}</span><button class="hs-clear" data-act="search-clear" aria-label="${esc(t('Clear'))}">${icon('close', 16)}</button></div>`;
}

/** wires the header box (chat.js renderHeader) */
export function bindSearchBox(c) {
  const input = $('#hs-input');
  if (!input) return;
  input.onfocus = () => { input.parentElement.classList.add('focus'); openMenu(input, c); };
  input.onblur = () => { input.parentElement.classList.remove('focus'); setTimeout(() => { if (document.activeElement !== input) closeMenu(); }, 150); };
  input.oninput = () => { input.parentElement.classList.toggle('has-q', !!input.value); openMenu(input, c); };
  input.onkeydown = (e) => onKey(e, input, c);
}

// ---------------------------------------------------------------- the little menu under the box

let menuEl = null, sel = -1;
function closeMenu() { menuEl?.remove(); menuEl = null; sel = -1; }

/** the word being written where the cursor is: { start, end, text } */
function tokenAt(input) {
  const v = input.value, at = input.selectionStart ?? v.length;
  let s = at; while (s > 0 && v[s - 1] !== ' ') s--;
  let e = at; while (e < v.length && v[e] !== ' ') e++;
  return { start: s, end: e, text: v.slice(s, at) };
}

function people(c, q) {
  const ids = isDMish(c) ? c.recipients : S.servers[c.serverId]?.members || [];
  const n = fold(q);
  return ids.map(user).filter((u) => !n || fold(u.username).includes(n) || fold(u.displayName).includes(n))
    .sort((a, b) => (fold(a.username).startsWith(n) ? 0 : 1) - (fold(b.username).startsWith(n) ? 0 : 1)).slice(0, 8);
}

function options(input, c) {
  const tok = tokenAt(input);
  const m = /^(from|mentions|in|has|before|after|during):(.*)$/i.exec(tok.text);
  const opt = (html, value, extra = '') => ({ html, value, extra });
  if (m) {
    const [, k, v] = m, key = k.toLowerCase();
    if (key === 'from' || key === 'mentions') return { title: t(key === 'from' ? 'From User' : 'Mentions User'), items: people(c, v).map((u) => opt(`${avatar(u, 20)}<span class="hs-nm" data-nt>${nameHTML(u)}</span><small>${esc(u.username)}</small>`, `${key}:${u.username}`)) };
    if (key === 'in') {
      const chans = isDMish(c) ? [] : serverChannels(S.servers[c.serverId]).filter((x) => (x.type === 'text' || x.type === 'forum') && (!v || fold(x.name).includes(fold(v.replace(/^#/, ''))))).slice(0, 10);
      return { title: t('In Channel'), items: chans.map((x) => opt(`${icon(x.type === 'forum' ? 'forum' : 'hash', 16)}<span data-nt>${esc(x.name)}</span>`, `in:${x.name}`)) };
    }
    if (key === 'has') return { title: t('Message Contains'), items: HAS.filter(([h]) => h.startsWith(v.toLowerCase())).map(([h, ic, l]) => opt(`${icon(ic, 16)}<span>${esc(t(l))}</span>`, `has:${h}`)) };
    const now = new Date(), day = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return ymd(d); };
    const items = [[t('Today'), day(0)], [t('Yesterday'), day(1)], [t('A week ago'), day(7)], [t('A month ago'), day(30)]]
      .map(([l, d]) => opt(`${icon('clock', 16)}<span>${esc(l)}</span><small>${d}</small>`, `${key}:${d}`));
    items.push({ date: key });
    return { title: t('Date'), items };
  }
  const items = FILTERS.filter((f) => !(f[3] && isDMish(c))).map(([k, ic, l]) => opt(`${icon(ic, 16)}<span><b>${k}</b> ${esc(t(l === 'From a specific user' ? 'user' : l === 'Sent in a specific channel' ? 'channel' : l === 'Includes a specific type of data' ? 'link, embed or file' : 'user'))}</span><small>${esc(t(l))}</small>`, k, 'keep'));
  const more = DATES.map(([k, l]) => opt(`${icon('clock', 16)}<span><b>${k}</b> ${esc(t('date'))}</span><small>${esc(t(l))}</small>`, k, 'keep'));
  const recent = (lsGet('accord.searchHistory', []) || []).slice(0, 5).map((q) => opt(`${icon('history', 16)}<span data-nt>${esc(q)}</span>`, q, 'run'));
  return { title: t('Search Options'), items, more, recent };
}

function openMenu(input, c) {
  const { title, items, more, recent } = options(input, c);
  if (!menuEl) {
    menuEl = document.createElement('div');
    menuEl.className = 'hs-menu';
    menuEl.onmousedown = (e) => { if (!e.target.closest('input')) e.preventDefault(); }; // (the box keeps the focus)
    menuEl.onclick = (e) => {
      const it = e.target.closest('[data-i]');
      if (it) pick(input, c, menuEl._items[+it.dataset.i]);
    };
    document.body.append(menuEl);
  }
  const all = [...items, ...(more || []), ...(recent || [])];
  menuEl._items = all;
  sel = Math.min(sel, all.length - 1);
  let i = 0;
  const row = (it) => it.date
    ? `<label class="hs-date">${icon('clock', 16)}<span>${esc(t('Pick a date'))}</span><input type="date" data-date="${it.date}" max="${ymd(new Date())}"></label>`
    : `<div class="hs-item ${i === sel ? 'sel' : ''}" data-i="${i++}">${it.html}</div>`;
  let html = `<h4>${esc(title)}</h4>${items.length ? items.map(row).join('') : `<div class="hs-none">${esc(t('No matches'))}</div>`}`;
  if (more) html += `<h4>${esc(t('More Filters'))}</h4>${more.map(row).join('')}`;
  if (recent?.length) html += `<h4>${esc(t('History'))}<button class="hs-forget" data-forget>${esc(t('Clear'))}</button></h4>${recent.map(row).join('')}`;
  menuEl.innerHTML = html;
  $('[data-forget]', menuEl)?.addEventListener('click', () => { lsSet('accord.searchHistory', []); openMenu(input, c); });
  $('[data-date]', menuEl)?.addEventListener('change', (e) => { if (e.target.value) pick(input, c, { value: `${e.target.dataset.date}:${e.target.value}` }); });
  const r = input.getBoundingClientRect();
  const w = Math.max(r.width, 320);
  menuEl.style.top = `${r.bottom + 8}px`;
  menuEl.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
  menuEl.style.width = `${w}px`;
}

function pick(input, c, it) {
  if (!it) return;
  if (it.extra === 'run') { input.value = it.value; return run(input.value, c); }
  const tok = tokenAt(input);
  const v = input.value;
  const add = it.extra === 'keep' ? it.value : it.value + ' ';
  input.value = v.slice(0, tok.start) + add + v.slice(tok.end).replace(/^ /, '');
  const at = tok.start + add.length;
  input.focus();
  input.setSelectionRange(at, at);
  input.parentElement?.classList.add('has-q');
  sel = -1;
  openMenu(input, c);
}

function onKey(e, input, c) {
  const n = menuEl?._items?.filter((x) => !x.date).length || 0;
  if (e.key === 'ArrowDown' && n) { e.preventDefault(); sel = (sel + 1) % n; return openMenu(input, c); }
  if (e.key === 'ArrowUp' && n) { e.preventDefault(); sel = (sel - 1 + n) % n; return openMenu(input, c); }
  if (e.key === 'Enter') {
    e.preventDefault();
    if (sel >= 0 && menuEl) return pick(input, c, menuEl._items.filter((x) => !x.date)[sel]);
    return run(input.value, c);
  }
  if (e.key === 'Escape') {
    e.stopPropagation();
    if (menuEl) return closeMenu();
    input.blur();
  }
}

// ---------------------------------------------------------------- searching

export async function run(q, c, { page = 0, sort } = {}) {
  q = String(q || '').trim();
  closeMenu();
  if (!q) return clearSearch();
  const hist = (lsGet('accord.searchHistory', []) || []).filter((x) => x !== q);
  lsSet('accord.searchHistory', [q, ...hist].slice(0, 10));
  const prev = activeSearch(c);
  S.search = { scope: scopeOf(c), q, page, sort: sort || prev?.sort || 'new', loading: true, data: prev?.q === q ? prev.data : null };
  $('#hs-input')?.blur();
  await redraw();
  const r = await req('search:messages', { channelId: c.id, q, page, sort: S.search.sort });
  if (!S.search || S.search.q !== q) return;
  if (r.error) { S.search.loading = false; toast(t(r.error), 'error'); return redraw(); }
  for (const u of r.users || []) if (!S.users[u.id]) S.users[u.id] = u;
  Object.assign(S.search, { loading: false, data: r, page: r.page || 0 });
  redraw();
}

export function clearSearch() {
  S.search = null;
  closeMenu();
  const i = $('#hs-input');
  if (i) { i.value = ''; i.parentElement.classList.remove('has-q'); }
  redraw();
}

async function redraw() {
  const chat = await import('./chat.js');
  chat.refreshChat();
  if (isMobile() && S.search && !document.body.classList.contains('drawer-open')) toggleDrawer();
}

// ---------------------------------------------------------------- the results panel

/** words searched for, matched the way the server matches them (Turkish letters, accents, any case) */
function wordRx(words) {
  const alt = { i: '[iıİI]', o: '[oöÖO]', u: '[uüÜU]', c: '[cçÇC]', s: '[sşŞS]', g: '[gğĞG]' };
  const parts = (words || []).filter(Boolean).map((w) => [...w].map((ch) => alt[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(''));
  return parts.length ? new RegExp(`(${parts.join('|')})`, 'gi') : null;
}

export function searchPanelHTML(c) {
  const s = activeSearch(c);
  const r = s.data;
  const mobileBox = isMobile() ? `<div class="sr-mbox"><div class="hdr-search has-q"><input class="hs-input" id="hs-input" value="${esc(s.q)}" placeholder="${esc(t('Search'))}" autocomplete="off"><span class="hs-ic">${icon('search', 16)}</span><button class="hs-clear" data-act="search-clear">${icon('close', 16)}</button></div></div>` : '';
  const head = `<div class="sr-head">${r ? `<b>${esc(t(r.total === 1 ? '{n} Result' : '{n} Results', { n: r.total.toLocaleString(LOCALE) }))}</b>` : `<b>${esc(t('Searching…'))}</b>`}
    <div class="sr-sort">${[['new', 'Newest'], ['old', 'Oldest']].map(([k, l]) => `<button class="${s.sort === k ? 'on' : ''}" data-sr-sort="${k}">${esc(t(l))}</button>`).join('')}</div>
    <button class="sr-x" data-act="search-clear" aria-label="${esc(t('Close'))}">${icon('close', 18)}</button></div>`;
  if (!s.q) return `${mobileBox}<div class="sr-list"><div class="sr-empty">${icon('search', 48)}<b>${esc(t('Search messages'))}</b><p>${esc(t('Write words, or use filters like from: in: has: mentions: before: after:'))}</p></div></div>`;
  if (!r) return `${mobileBox}${head}<div class="sr-list"><div class="sr-empty sr-loading">${icon('search', 40)}</div></div>`;
  if (!r.total) return `${mobileBox}${head}<div class="sr-list"><div class="sr-empty">${icon('search', 48)}<b>${esc(t('No results found'))}</b><p>${esc(t('Try different words or fewer filters.'))}</p></div></div>`;
  let html = '', lastCh = '';
  for (const m of r.results) {
    if (!isDMish(c) && m.channelId !== lastCh) { html += `<div class="sr-ch">${icon('hash', 14)}<span data-nt>${esc(m.channelName)}</span></div>`; lastCh = m.channelId; }
    const u = user(m.authorId);
    const extra = [m.attachments?.length && `${icon('image', 14)} ${t('{n} attachments', { n: m.attachments.length })}`, m.gif && `${icon('playCircle', 14)} GIF`, m.sticker && `${icon('sticker', 14)} ${t('Sticker')}`, m.poll && `${icon('poll', 14)} ${esc(m.poll.question || '')}`].filter(Boolean);
    html += `<div class="sr-msg" data-sr-jump="${esc(m.id)}" data-ch="${esc(m.channelId)}">
      ${avatar(u, 32)}<div class="sr-body"><div class="sr-top"><span class="sr-name">${nameHTML(u)}</span><time>${esc(fmtTime(m.ts))}</time><span class="sr-go">${esc(t('Jump'))}</span></div>
      ${m.content ? `<div class="sr-content">${md(m.content)}</div>` : ''}${extra.length ? `<div class="sr-extra">${extra.join(' · ')}</div>` : ''}</div></div>`;
  }
  const pages = Math.ceil(r.total / 25);
  const pager = pages > 1 ? `<div class="sr-pager"><button class="prev" data-sr-page="${s.page - 1}" ${s.page ? '' : 'disabled'}>${icon('chevronRight', 16)}</button>${pageList(s.page, pages).map((p) => (p < 0 ? '<span>…</span>' : `<button class="${p === s.page ? 'on' : ''}" data-sr-page="${p}">${p + 1}</button>`)).join('')}<button data-sr-page="${s.page + 1}" ${s.page + 1 < pages ? '' : 'disabled'}>${icon('chevronRight', 16)}</button></div>` : '';
  return `${mobileBox}${head}<div class="sr-list">${html}${pager}</div>`;
}

function pageList(cur, n) {
  const out = [];
  for (let p = 0; p < n; p++) {
    if (p === 0 || p === n - 1 || Math.abs(p - cur) <= 1) out.push(p);
    else if (out[out.length - 1] !== -1) out.push(-1);
  }
  return out;
}

/** after the panel is drawn: highlights, clicks */
export function bindSearchPanel(el, c) {
  const s = activeSearch(c);
  const rx = wordRx(s?.data?.words);
  if (rx) for (const box of el.querySelectorAll('.sr-content')) mark(box, rx);
  if (isMobile()) bindSearchBox(c);
}

/** a click in the results panel (chat.js hands it over while a search shows there) */
export function searchPanelClick(e, c) {
  const s = activeSearch(c), el = e.currentTarget;
  {
    if (e.target.closest('[data-act="search-clear"]')) return clearSearch();
    const so = e.target.closest('[data-sr-sort]');
    if (so) return run(s.q, c, { sort: so.dataset.srSort });
    const pg = e.target.closest('[data-sr-page]');
    if (pg && !pg.disabled) { el.scrollTop = 0; return run(s.q, c, { page: +pg.dataset.srPage }); }
    if (e.target.closest('a[href]')) return;
    const j = e.target.closest('[data-sr-jump]');
    if (j) jumpToMessage(j.dataset.ch, j.dataset.srJump);
  }
}

function mark(root, rx) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    rx.lastIndex = 0;
    if (!rx.test(n.data)) continue;
    const span = document.createElement('span');
    span.innerHTML = esc(n.data).replace(rx, '<mark>$1</mark>');
    n.replaceWith(...span.childNodes);
  }
}

// ---------------------------------------------------------------- jumping to a message

/** opens the channel at that message (loading it and what came after if it's further back) and flashes it */
export async function jumpToMessage(cid, mid) {
  const c = S.channels[cid];
  if (!c) return toast(t("You don't have access to that channel."), 'error');
  if (!S.messages[cid]?.some((m) => m.id === mid)) {
    const r = await req('messages:fetch', { channelId: cid, from: mid });
    if (r.error) return toast(t(r.error), 'error');
    if (!r.messages.some((m) => m.id === mid)) return toast(t('That message was deleted.'), 'error');
    S.messages[cid] = r.messages;
    S.hasMore[cid] = r.hasMore;
  }
  S.jumpTo = mid;
  const app = await import('./app.js');
  if (S.view.channel !== cid) app.navigate(isDMish(c) ? '@me' : c.serverId, cid);
  else (await import('./chat.js')).renderMessages();
  if (isMobile() && document.body.classList.contains('drawer-open')) toggleDrawer();
  const show = () => {
    const el = document.querySelector(`#messages .msg[data-mid="${CSS.escape(mid)}"]`);
    if (!el) return;
    $('#messages')._stick = false;
    el.scrollIntoView({ block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  };
  requestAnimationFrame(show);
  setTimeout(show, 350); // (cards above it fill in and push it down)
  setTimeout(() => { if (S.jumpTo === mid) S.jumpTo = null; }, 2000);
}

// Ctrl+F: the search box (Discord's shortcut)
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'f' || e.shiftKey || e.altKey) return;
  const c = S.channels[S.view?.channel];
  if (!c || !$('#chat-header')) return;
  const i = $('#hs-input');
  if (i) { e.preventDefault(); i.focus(); i.select(); }
});
