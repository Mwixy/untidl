// Forum channels, like Reddit (server/forum.js): a feed of posts (Hot / New / Top, filtered by flair), each with its
// votes, flair, picture or link; a post's page with its comments in threads (reply to any comment, collapse a
// thread), Best or New first. The phone app shows this same page.
import { S, user, nameHTML } from './state.js';
import { req } from './net.js';
import { $, esc, avatar, toast, pickFile, readImage, fmtTime, copy } from './util.js';
import { icon } from './icons.js';
import { modal, confirmModal } from './ui.js';
import { md, emo } from './markdown.js';
import { t } from './i18n.js';
import { BACK_BTN } from './mobile.js';
import { showProfile } from './actions.js';
import { canIn } from './perms.js';

// [key, name, colour]
const FLAIRS = [['discussion', 'Discussion', '#5865f2'], ['question', 'Question', '#0a84ff'], ['meme', 'Meme', '#ff9f0a'], ['news', 'News', '#ff453a'],
  ['showcase', 'Showcase', '#bf5af2'], ['help', 'Help', '#30d158'], ['guide', 'Guide', '#64d2ff'], ['other', 'Other', '#8e8e93']];
// (a forum's own flairs, made by its admins, replace these: view.flairs, [{ id, name, color }])
const flairList = () => (view.flairs?.length ? view.flairs.map((f) => [f.id, f.name, f.color, true]) : FLAIRS);
const flairOf = (k) => flairList().find((f) => f[0] === k);
const flairName = (f) => (f[3] ? f[1] : t(f[1]));
const flairHTML = (k) => { const f = flairOf(k); return f ? `<span class="rd-flair" style="--fc:${f[2]}">${esc(flairName(f))}</span>` : ''; };
const view = { channel: null, post: null, sort: 'hot', range: 'week', flair: '', csort: 'best', collapsed: new Set(), replyTo: null, flairs: null };

export function renderForum(main, c) {
  if (view.channel !== c.id) Object.assign(view, { channel: c.id, post: null, flair: '', collapsed: new Set(), replyTo: null, flairs: null });
  main.innerHTML = `
    <header class="chat-header"><div class="hdr-left">${BACK_BTN}${icon('forum', 24, 'hdr-icon')}<h1 data-nt>${esc(c.name)}</h1>${c.topic ? `<div class="hdr-divider"></div><span class="hdr-topic" data-nt>${emo(esc(c.topic))}</span>` : ''}</div>
      <div class="hdr-right"><button class="btn btn-brand btn-sm" data-forum="new" ${canIn(c, 'sendMessages') ? '' : 'hidden'}>${icon('plus', 16)} ${t('Create Post')}</button></div></header>
    <div class="forum rd" id="forum"></div>`;
  main.querySelector('.chat-header').onclick = (e) => { if (e.target.closest('[data-forum="new"]')) newPost(c); };
  draw(c);
}

/** Socket 'forum': something changed in a forum channel. */
export function onForum({ channelId, postId }) {
  if (view.channel !== channelId || !$('#forum')) return;
  const c = S.channels[channelId];
  if (!view.post || view.post === postId) draw(c, { keepScroll: true });
}

function draw(c, opts) {
  return view.post ? drawPost(c, view.post, opts) : drawList(c, opts);
}

const ago = (ts) => fmtTime(ts);
const num = (n) => (Math.abs(n) >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n));
const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
/** up, the score, down: standing (posts) or lying (comments) */
const voteHTML = (m, flat = false) => `<div class="rd-vote ${flat ? 'flat' : ''} ${m.myVote === 1 ? 'up' : m.myVote === -1 ? 'down' : ''}" data-vote-id="${m.id}">
  <button class="rd-up" data-vote="1" aria-label="${esc(t('Upvote'))}">${icon('chevronDown', 20, 'flip-y')}</button>
  <b>${num(m.score)}</b>
  <button class="rd-down" data-vote="-1" aria-label="${esc(t('Downvote'))}">${icon('chevronDown', 20)}</button></div>`;
const who = (id) => `<span class="rd-who" data-user="${id}">${avatar(user(id), 20)}<b data-nt>${nameHTML(user(id))}</b></span>`;

async function drawList(c, { keepScroll } = {}) {
  const box = $('#forum');
  const r = await req('forum:list', { channelId: c.id, sort: view.sort, range: view.range, flair: view.flair });
  if (!box?.isConnected || view.post) return;
  if (r.error) return (box.innerHTML = `<div class="empty-note">${esc(r.error)}</div>`);
  view.flairs = r.flairs;
  const scroll = box.scrollTop;
  const sorts = [['hot', 'Hot', 'rocket'], ['new', 'New', 'sparkle'], ['top', 'Top', 'trophy']];
  box.innerHTML = `<div class="forum-inner">
    <div class="rd-bar">
      ${sorts.map(([k, l, ic]) => `<button class="rd-sort ${view.sort === k ? 'on' : ''}" data-sort="${k}">${icon(ic, 16)} ${t(l)}</button>`).join('')}
      ${view.sort === 'top' ? `<select class="input rd-range" data-range>${[['day', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All time']].map(([k, l]) => `<option value="${k}" ${view.range === k ? 'selected' : ''}>${t(l)}</option>`).join('')}</select>` : ''}
    </div>
    <div class="rd-flairs"><button class="rd-chip ${!view.flair ? 'on' : ''}" data-flair="">${t('All')}</button>${flairList().map((f) => `<button class="rd-chip ${view.flair === f[0] ? 'on' : ''}" style="--fc:${f[2]}" data-flair="${esc(f[0])}">${esc(flairName(f))}</button>`).join('')}${r.canFlairs ? `<button class="rd-chip rd-edit-flairs" data-edit-flairs>${icon('edit', 14)} ${t('Edit flairs')}</button>` : ''}</div>
    ${r.posts.map((p) => `<article class="rd-post" data-post="${p.id}">
      ${voteHTML(p)}
      <div class="rd-main">
        <div class="rd-meta">${who(p.authorId)}<span>· ${ago(p.ts)}</span></div>
        <h3>${flairHTML(p.flair)}<span data-nt>${esc(p.title)}</span></h3>
        ${p.link ? `<a class="rd-link" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer" data-ext>${icon('link', 14)} ${esc(domain(p.link))}</a>` : ''}
        ${p.image ? `<div class="rd-media"><img src="${esc(p.image)}" alt="" loading="lazy">${p.images > 1 ? `<span class="rd-more">+${p.images - 1}</span>` : ''}</div>` : p.snippet ? `<p class="rd-snip" data-nt>${esc(p.snippet)}</p>` : ''}
        <div class="rd-foot"><span class="rd-btn">${icon('chat', 16)} ${p.replies === 1 ? t('1 comment') : t('{n} comments', { n: num(p.replies) })}</span><button class="rd-btn" data-share="${p.id}">${icon('share', 16)} ${t('Share')}</button></div>
      </div>
    </article>`).join('') || `<div class="empty-note">${icon('forum', 40)}<p>${t('No posts yet. Start the first one!')}</p></div>`}
  </div>`;
  if (keepScroll) box.scrollTop = scroll;
  bind(c);
}

async function drawPost(c, postId, { keepScroll } = {}) {
  const box = $('#forum');
  const r = await req('forum:get', { channelId: c.id, postId });
  if (!box?.isConnected) return;
  if (r.error) { view.post = null; toast(r.error, 'error'); return drawList(c); }
  const p = r.post;
  if (r.flairs !== undefined) view.flairs = r.flairs;
  const drafts = {};
  box.querySelectorAll('[data-draft]').forEach((x) => { drafts[x.dataset.draft] = x.value; });
  const scroll = box.scrollTop;
  const images = (m) => (m.attachments || []).map((a) => `<a class="attachment" data-src="${esc(a.url)}"><img src="${esc(a.url)}" alt="" loading="lazy"></a>`).join('');
  const mod = (m) => `${m.authorId !== S.me.id && !m.deleted ? `<button class="rd-btn" data-report="${m.id}">${icon('flag', 14)} ${t('Report')}</button>` : ''}${(m.authorId === S.me.id || r.canModerate) && !m.deleted ? `<button class="rd-btn danger" data-del="${m.id}">${icon('trash', 14)} ${t('Delete')}</button>` : ''}`;
  // the comments as a tree, Best (votes) or New first at each level
  const kids = {};
  for (const x of r.replies) (kids[x.parentId || 'root'] ||= []).push(x);
  const order = (a, b) => (view.csort === 'new' ? b.ts - a.ts : b.score - a.score || a.ts - b.ts);
  const count = (id) => (kids[id] || []).reduce((n, x) => n + 1 + count(x.id), 0);
  const box2 = (id) => `<div class="rd-reply-box"><textarea class="input" rows="3" maxlength="4000" data-custom-emoji data-draft="${id}" placeholder="${esc(t('Write a reply…'))}">${esc(drafts[id] || '')}</textarea>
    <div class="rd-reply-tray" data-tray="${id}"></div>
    <div class="rd-reply-acts"><button class="btn btn-grey btn-sm" data-reply-img="${id}">${icon('image', 16)}</button><span class="grow"></span><button class="btn btn-grey btn-sm" data-cancel>${t('Cancel')}</button><button class="btn btn-brand btn-sm" data-send="${id}">${t('Reply')}</button></div></div>`;
  const comment = (x, depth) => {
    const shut = view.collapsed.has(x.id);
    const sub = (kids[x.id] || []).sort(order);
    return `<div class="rd-c ${shut ? 'shut' : ''}" style="--d:${Math.min(depth, 8)}">
      <button class="rd-line" data-collapse="${x.id}" aria-label="${esc(t(shut ? 'Show' : 'Hide'))}"></button>
      <div class="rd-c-body">
        <div class="rd-meta">${x.deleted ? `<i>${t('[deleted]')}</i>` : who(x.authorId)}${x.authorId === p.authorId && !x.deleted ? `<span class="rd-op">OP</span>` : ''}<span>· ${ago(x.ts)}</span>${shut ? `<button class="rd-btn" data-collapse="${x.id}">${icon('plus', 14)} ${t('{n} more', { n: 1 + count(x.id) })}</button>` : ''}</div>
        ${shut ? '' : `${x.deleted ? `<div class="rd-text gone">${t('This comment was deleted.')}</div>` : `${x.content ? `<div class="rd-text" data-nt>${md(x.content)}</div>` : ''}<div class="rd-images">${images(x)}</div>`}
        <div class="rd-foot">${voteHTML(x, true)}${x.deleted ? '' : `<button class="rd-btn" data-reply-to="${x.id}">${icon('chat', 14)} ${t('Reply')}</button>`}<button class="rd-btn" data-collapse="${x.id}"><b class="rd-minus">−</b></button>${mod(x)}</div>
        ${view.replyTo === x.id ? box2(x.id) : ''}
        ${sub.map((y) => comment(y, depth + 1)).join('')}`}
      </div></div>`;
  };
  box.innerHTML = `<div class="forum-inner">
    <button class="btn-link tk-back" data-back>${icon('arrowOut', 16)} ${t('Back')}</button>
    <article class="rd-post open">
      ${voteHTML(p)}
      <div class="rd-main">
        <div class="rd-meta">${who(p.authorId)}<span>· ${ago(p.ts)}</span></div>
        <h2>${flairHTML(p.flair)}<span data-nt>${esc(p.title)}</span></h2>
        ${p.link ? `<a class="rd-link big" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${icon('link', 16)} ${esc(p.link)}</a>` : ''}
        ${p.content ? `<div class="rd-text" data-nt>${md(p.content)}</div>` : ''}
        <div class="rd-images big">${images(p)}</div>
        <div class="rd-foot"><span class="rd-btn">${icon('chat', 16)} ${r.replies.length === 1 ? t('1 comment') : t('{n} comments', { n: r.replies.length })}</span><button class="rd-btn" data-share="${p.id}">${icon('share', 16)} ${t('Share')}</button>${mod(p)}</div>
      </div>
    </article>
    ${canIn(c, 'sendMessages') ? box2('post').replace('data-cancel', 'data-cancel hidden').replace(esc(t('Write a reply…')), esc(t('Add a comment'))) : ''}
    <div class="rd-csort">${t('Sort by')}: ${[['best', 'Best'], ['new', 'New']].map(([k, l]) => `<button class="rd-chip ${view.csort === k ? 'on' : ''}" data-csort="${k}">${t(l)}</button>`).join('')}</div>
    <div class="rd-comments">${(kids.root || []).sort(order).map((x) => comment(x, 0)).join('') || `<div class="empty-note"><p>${t('No comments yet. Be the first to share what you think!')}</p></div>`}</div>
  </div>`;
  if (keepScroll) box.scrollTop = scroll;
  box._post = p;
  box._imgs ||= {};
  bind(c);
}

function bind(c) {
  const box = $('#forum');
  box.onchange = (e) => { if (e.target.matches('[data-range]')) { view.range = e.target.value; drawList(c); } };
  box.onclick = async (e) => {
    if (e.target.closest('[data-ext]')) { e.stopPropagation(); return; }
    const u = e.target.closest('[data-user]');
    if (u) { e.stopPropagation(); return showProfile(u.dataset.user, u, 'right'); }
    const att = e.target.closest('.attachment');
    if (att) return import('./chat.js').then((m) => m.showImage(att.dataset.src));
    const v = e.target.closest('[data-vote]');
    if (v) {
      e.stopPropagation();
      const wrap = v.closest('[data-vote-id]');
      const cur = wrap.classList.contains('up') ? 1 : wrap.classList.contains('down') ? -1 : 0;
      const want = cur === +v.dataset.vote ? 0 : +v.dataset.vote;
      const r = await req('forum:vote', { channelId: c.id, id: wrap.dataset.voteId, value: want });
      if (r.error) return toast(t(r.error), 'error');
      wrap.querySelector('b').textContent = num(r.score);
      wrap.classList.toggle('up', r.myVote === 1);
      wrap.classList.toggle('down', r.myVote === -1);
      return;
    }
    const sh = e.target.closest('[data-share]');
    if (sh) { e.stopPropagation(); copy(`${location.origin}/channels/${c.serverId}/${c.id}`); return; }
    const s = e.target.closest('[data-sort]');
    if (s) { view.sort = s.dataset.sort; return drawList(c); }
    if (e.target.closest('[data-edit-flairs]')) return editFlairs(c);
    const fl = e.target.closest('[data-flair]');
    if (fl) { view.flair = fl.dataset.flair; return drawList(c); }
    const cs = e.target.closest('[data-csort]');
    if (cs) { view.csort = cs.dataset.csort; return drawPost(c, view.post, { keepScroll: true }); }
    const col = e.target.closest('[data-collapse]');
    if (col) { const id = col.dataset.collapse; view.collapsed.has(id) ? view.collapsed.delete(id) : view.collapsed.add(id); return drawPost(c, view.post, { keepScroll: true }); }
    const rt = e.target.closest('[data-reply-to]');
    if (rt) { view.replyTo = view.replyTo === rt.dataset.replyTo ? null : rt.dataset.replyTo; await drawPost(c, view.post, { keepScroll: true }); box.querySelector(`[data-draft="${view.replyTo}"]`)?.focus(); return; }
    if (e.target.closest('[data-cancel]')) { view.replyTo = null; return drawPost(c, view.post, { keepScroll: true }); }
    const p = e.target.closest('[data-post]');
    if (p && !view.post) { view.post = p.dataset.post; view.replyTo = null; box.scrollTop = 0; return drawPost(c, view.post); }
    if (e.target.closest('[data-back]')) { view.post = null; return drawList(c); }
    const del = e.target.closest('[data-del]');
    if (del) {
      const isPost = del.dataset.del === view.post;
      if (!(await confirmModal({ title: isPost ? t('Delete Post') : t('Delete Comment'), body: isPost ? t('Delete this post and all its comments?') : t('Delete this comment?'), submit: 'Delete', danger: true }))) return;
      const r = await req('forum:delete', { channelId: c.id, id: del.dataset.del });
      if (r.error) return toast(t(r.error), 'error');
      if (isPost) { view.post = null; drawList(c); }
      return;
    }
    const rep = e.target.closest('[data-report]');
    if (rep) {
      const item = rep.closest('.rd-c-body, .rd-main');
      const text = item?.querySelector('.rd-text, h2')?.textContent.slice(0, 160) || '';
      return import('./report.js').then((m) => m.reportMessages(c.id, [rep.dataset.report], `<div class="report-msgs"><div class="report-msg"><div><span>${esc(text)}</span></div></div></div>`));
    }
    const ri = e.target.closest('[data-reply-img]');
    if (ri) {
      const id = ri.dataset.replyImg, list = (box._imgs[id] ||= []);
      for (const f of (await pickFile('image/*', true)).slice(0, 4 - list.length)) { try { list.push(await readImage(f, 1600)); } catch {} }
      box.querySelector(`[data-tray="${id}"]`).innerHTML = list.map((a) => `<img src="${a.url}" alt="">`).join('');
      return;
    }
    const send = e.target.closest('[data-send]');
    if (send) {
      const id = send.dataset.send, ta = box.querySelector(`[data-draft="${id}"]`), imgs = box._imgs[id] || [];
      if (!ta.value.trim() && !imgs.length) return;
      send.disabled = true;
      const r = await req('forum:reply', { channelId: c.id, postId: view.post, parentId: id === 'post' ? null : id, content: ta.value, attachments: imgs });
      send.disabled = false;
      if (r.error) return toast(t(r.error), 'error');
      ta.value = '';
      box._imgs[id] = [];
      view.replyTo = null;
      drawPost(c, view.post, { keepScroll: true });
    }
  };
}

function newPost(c) {
  let images = [];
  let flair = '';
  modal({
    title: 'Create Post',
    submit: 'Post',
    cls: 'forum-new',
    body: `<label class="field-label">${t('Flair')}</label><div class="rd-flairs pick">${flairList().map((f) => `<button type="button" class="rd-chip" style="--fc:${f[2]}" data-pick-flair="${esc(f[0])}">${esc(flairName(f))}</button>`).join('')}</div>
      <label class="field-label">${t('Title')}</label><input class="input" name="title" maxlength="150" required placeholder="${t('An interesting title')}">
      <label class="field-label">${t('Text (optional)')}</label><textarea class="input" name="content" rows="6" maxlength="4000" data-custom-emoji placeholder="${t('Say more about it…')}"></textarea>
      <label class="field-label">${t('Link (optional)')}</label><input class="input" name="link" maxlength="500" placeholder="https://…">
      ${canIn(c, 'attachFiles') ? `<div class="freply-tray" data-tray></div><button type="button" class="btn btn-grey btn-sm" data-img>${icon('image', 16)} ${t('Add Image')}</button>` : ''}`,
    onOpen: (f) => {
      f.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pick-flair]');
        if (!b) return;
        flair = flair === b.dataset.pickFlair ? '' : b.dataset.pickFlair;
        f.querySelectorAll('[data-pick-flair]').forEach((x) => x.classList.toggle('on', x.dataset.pickFlair === flair));
      });
      f.querySelector('[data-img]')?.addEventListener('click', async () => {
        const files = await pickFile('image/*', true);
        for (const file of files.slice(0, 4 - images.length)) {
          try { images.push(await readImage(file, 1600)); } catch {}
        }
        f.querySelector('[data-tray]').innerHTML = images.map((a) => `<img src="${a.url}" alt="">`).join('');
      });
    },
    onSubmit: async (f) => {
      const r = await req('forum:post', { channelId: c.id, title: f.title.value, content: f.content.value, link: f.link.value, flair, attachments: images });
      if (r.error) return r;
      view.post = r.postId;
      draw(c);
    },
  });
}

/** the forum's own flairs (whoever may manage its channels): add, rename, recolour, remove; none = the standard ones */
function editFlairs(c) {
  const COLORS = ['#5865f2', '#0a84ff', '#30d158', '#ff9f0a', '#ff453a', '#bf5af2', '#ff2d55', '#64d2ff', '#ffd60a', '#8e8e93'];
  let list = view.flairs?.length ? view.flairs.map((f) => ({ ...f })) : FLAIRS.map(([id, name, color]) => ({ id, name: t(name), color }));
  const row = (f, i) => `<div class="rd-fl-row" data-i="${i}"><span class="rd-flair" style="--fc:${f.color}">${esc(f.name || t('Flair'))}</span>
    <input class="input" data-fl-name maxlength="24" value="${esc(f.name)}" placeholder="${esc(t('Name'))}">
    <input type="color" data-fl-color value="${f.color}" aria-label="${esc(t('Colour'))}">
    <button type="button" class="btn btn-grey btn-sm" data-fl-del aria-label="${esc(t('Remove'))}">${icon('trash', 15)}</button></div>`;
  const m = modal({
    title: 'Edit flairs', submit: 'Save', cls: 'rd-fl-modal',
    desc: t('The tags people put on their posts in #{name}. Only people who can manage channels can change them.', { name: esc(c.name) }),
    body: `<div data-fl-list>${list.map(row).join('')}</div>
      <div class="row-gap"><button type="button" class="btn btn-grey btn-sm" data-fl-add>${icon('plus', 15)} ${t('Add flair')}</button><span class="grow"></span><button type="button" class="btn-link" data-fl-reset>${t('Back to the standard flairs')}</button></div>`,
    onOpen: (f) => {
      const draw = () => { f.querySelector('[data-fl-list]').innerHTML = list.map(row).join(''); };
      f.addEventListener('input', (e) => {
        const r = e.target.closest('[data-i]');
        if (!r) return;
        const x = list[+r.dataset.i];
        if (e.target.matches('[data-fl-name]')) x.name = e.target.value;
        if (e.target.matches('[data-fl-color]')) x.color = e.target.value;
        const tag = r.querySelector('.rd-flair');
        tag.textContent = x.name || t('Flair');
        tag.style.setProperty('--fc', x.color);
      });
      f.addEventListener('click', (e) => {
        if (e.target.closest('[data-fl-add]')) { if (list.length < 25) list.push({ name: '', color: COLORS[list.length % COLORS.length] }); draw(); f.querySelector('[data-i]:last-child [data-fl-name]')?.focus(); return; }
        if (e.target.closest('[data-fl-reset]')) { list = []; draw(); return; }
        const del = e.target.closest('[data-fl-del]');
        if (del) { list.splice(+del.closest('[data-i]').dataset.i, 1); draw(); }
      });
    },
    onSubmit: async () => {
      const r = await req('forum:flairs', { channelId: c.id, flairs: list.filter((x) => x.name.trim()) });
      if (r.error) return r;
      view.flairs = r.flairs;
      view.flair = '';
      toast(t('Changes saved'));
      drawList(c);
    },
  });
  return m;
}
