// Ordering channels & categories in the server sidebar: drag and drop (desktop) and Move Up / Move Down
// in the right-click menus (works on phones too). Only for members who can manage channels.
import { S, serverChannels } from './state.js';
import { req } from './net.js';
import { esc, toast, haptic } from './util.js';
import { menu, modal, confirmModal } from './ui.js';
import { can } from './perms.js';
import { t } from './i18n.js';
import { cancelLongPress } from './mobile.js';

const catOf = (s, c) => (c?.categoryId && s.categories.some((k) => k.id === c.categoryId) ? c.categoryId : null);
const group = (s, cat) => serverChannels(s).filter((c) => catOf(s, c) === cat);
const clean = (items) => items.filter(Boolean).filter((it, i, a) => it !== 'sep' || (i > 0 && i < a.length - 1 && a[i - 1] !== 'sep'));

async function send(ev, data) {
  const r = await req(ev, data);
  if (r.error) toast(r.error, 'error');
}
const moveChannel = (s, channelId, categoryId, beforeId) => send('channel:move', { serverId: s.id, channelId, categoryId, beforeId });
const moveCategory = (s, categoryId, beforeId) => send('category:move', { serverId: s.id, categoryId, beforeId });

/** Move Up / Move Down items for a channel's right-click menu. */
export function channelMoveItems(cid) {
  const c = S.channels[cid];
  const s = c && S.servers[c.serverId];
  if (!s || !can(s, 'manageChannels')) return [];
  const g = group(s, catOf(s, c));
  const i = g.findIndex((x) => x.id === cid);
  return [
    i > 0 && { label: 'Move Up', action: () => moveChannel(s, cid, catOf(s, c), g[i - 1].id) },
    i < g.length - 1 && { label: 'Move Down', action: () => moveChannel(s, cid, catOf(s, c), g[i + 2]?.id || null) },
  ];
}

/** Right-click on a category header. */
export function categoryMenu(e, catId) {
  e.preventDefault();
  const s = S.servers[S.view.guild];
  const cat = s?.categories.find((k) => k.id === catId);
  if (!cat || !can(s, 'manageChannels')) return;
  const i = s.categories.indexOf(cat);
  menu(e.clientX, e.clientY, clean([
    { label: 'Create Channel', action: () => import('./modals.js').then((m) => m.openCreateChannel(s.id, catId)) },
    { label: 'Rename Category', action: () => renameCategory(s, cat) },
    'sep',
    i > 0 && { label: 'Move Up', action: () => moveCategory(s, catId, s.categories[i - 1].id) },
    i < s.categories.length - 1 && { label: 'Move Down', action: () => moveCategory(s, catId, s.categories[i + 2]?.id || null) },
    'sep',
    {
      label: 'Delete Category', danger: true,
      action: async () => {
        if (await confirmModal({ title: t('Delete Category'), body: t('Delete {name}? The channels inside will stay, without a category.', { name: `<b>${esc(cat.name)}</b>` }), submit: 'Delete', danger: true })) send('category:delete', { serverId: s.id, categoryId: catId });
      },
    },
  ]));
}

/** Right-click on empty space in the channel list. */
export function emptyAreaMenu(e) {
  const s = S.servers[S.view.guild];
  if (!s || !can(s, 'manageChannels')) return;
  e.preventDefault();
  menu(e.clientX, e.clientY, [
    { label: 'Create Channel', action: () => import('./modals.js').then((m) => m.openCreateChannel(s.id)) },
    { label: 'Create Category', action: () => import('./modals.js').then((m) => m.openCreateCategory(s.id)) },
  ]);
}

function renameCategory(s, cat) {
  modal({
    title: 'Rename Category',
    submit: 'Save',
    body: `<label class="field-label">${t('Category Name')}</label><input class="input" name="name" maxlength="100" value="${esc(cat.name)}" required>`,
    onSubmit: (f) => req('category:update', { serverId: s.id, categoryId: cat.id, name: f.name.value }),
  });
}

/** Moving channels and categories in the sidebar (bound once on #sidebar): with the mouse, and on touch screens
 * by holding a channel or category and moving it. */
export function bindChannelDrag(sb) {
  let drag = null;
  const clear = () => sb.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-into'));
  const half = (el, e) => (e.clientY < el.getBoundingClientRect().top + el.offsetHeight / 2 ? 'before' : 'after');
  // While something is being moved the list is not drawn again (a message, someone joining a voice channel or
  // talking would otherwise rebuild it under the mouse, and the drag lost its place); it is drawn once it ends.
  const freeze = (on) => {
    sb._frozen = on;
    clearTimeout(sb._thaw);
    if (on) sb._thaw = setTimeout(() => freeze(false), 60e3); // (in case the end of the drag never comes)
    if (!on && sb._stale) { sb._stale = false; import('./app.js').then((m) => m.renderSidebar()); }
  };
  const items = () => [...sb.querySelectorAll('.server-scroll [data-channel], .server-scroll .cat')];

  // where would the dragged item land? (e: anything with target and clientY)
  const target = (e) => {
    const list = e.target?.closest?.('.server-scroll');
    if (!drag || !list) return null;
    if (drag.kind === 'channel') {
      // (the people in a voice channel, under it, count as that channel)
      const ch = e.target.closest('[data-channel]') || (e.target.closest('.vc-users')?.previousElementSibling?.closest?.('[data-channel]'));
      if (ch) return ch.dataset.channel === drag.id ? null : { el: ch, pos: e.target.closest('.vc-users') ? 'after' : half(ch, e) };
      const cat = e.target.closest('.cat');
      // the top of a category's header (the gap above it): the end of the part above (out of any category above the first)
      if (cat) return { el: cat, pos: e.clientY < cat.getBoundingClientRect().top + cat.offsetHeight * 0.4 ? 'before' : 'into' };
      // the empty space under the list: the end of the last category
      const last = items().at(-1);
      return last && e.clientY > last.getBoundingClientRect().bottom ? { el: last, pos: 'end', cls: 'after' } : null;
    }
    const cat = e.target.closest('.cat');
    if (cat) return cat.dataset.cat !== drag.id ? { el: cat, pos: half(cat, e) } : null;
    const last = items().at(-1);
    return last && e.target === list && e.clientY > last.getBoundingClientRect().bottom ? { el: last, pos: 'end', cls: 'after' } : null;
  };
  const show = (tg) => tg.el.classList.add('drop-' + (tg.cls || tg.pos));
  // put it there
  const dropAt = (d, tg) => {
    const s = S.servers[S.view.guild];
    if (!s || !tg) return;
    if (d.kind === 'channel') {
      if (tg.pos === 'end') return moveChannel(s, d.id, s.categories.at(-1)?.id || null, null);
      if (tg.pos === 'into') {
        const cat = tg.el.dataset.cat;
        return moveChannel(s, d.id, cat, group(s, cat).find((c) => c.id !== d.id)?.id || null);
      }
      if (tg.el.dataset.cat) { // above a category: the end of the one before it, or no category
        const i = s.categories.findIndex((k) => k.id === tg.el.dataset.cat);
        return moveChannel(s, d.id, i > 0 ? s.categories[i - 1].id : null, null);
      }
      const other = S.channels[tg.el.dataset.channel];
      const cat = catOf(s, other);
      if (tg.pos === 'before') return moveChannel(s, d.id, cat, other.id);
      const g = group(s, cat).filter((c) => c.id !== d.id);
      return moveChannel(s, d.id, cat, g[g.findIndex((c) => c.id === other.id) + 1]?.id || null);
    }
    if (tg.pos === 'end') return moveCategory(s, d.id, null);
    const id = tg.el.dataset.cat;
    if (tg.pos === 'before') return moveCategory(s, d.id, id);
    const cats = s.categories.filter((k) => k.id !== d.id);
    moveCategory(s, d.id, cats[cats.findIndex((k) => k.id === id) + 1]?.id || null);
  };

  // ---- moving one: with the mouse, press a channel or category and move it a few pixels; on touch screens, hold
  // it (a third of a second), then move it with your finger. It lifts, a copy follows the pointer, a line shows
  // where it goes, and the list scrolls by itself near its top and bottom. (Not the browser's own drag and drop: that
  // did not start for some people on PC.) On touch, holding without moving still opens its menu, like before.
  let hold = null; // { x, y, el, kind, id, mouse, on, ghost, dy, moved, cx, cy, scroller, raf, timer }
  const endHold = () => {
    if (!hold) return;
    clearTimeout(hold.timer);
    cancelAnimationFrame(hold.raf);
    hold.ghost?.remove();
    hold.el?.classList.remove('dragging', 'lifting');
    document.body.classList.remove('ch-holding');
    freeze(false);
    hold = null;
    drag = null;
    clear();
  };
  const pick = (e) => {
    const s = S.servers[S.view.guild];
    if (!s || !can(s, 'manageChannels')) return null;
    const ch = e.target.closest?.('.server-scroll [data-channel]');
    const cat = !ch && e.target.closest?.('.server-scroll .cat');
    if (!ch && !cat || e.target.closest('button')) return null;
    return { el: ch || cat, kind: ch ? 'channel' : 'cat', id: ch ? ch.dataset.channel : cat.dataset.cat };
  };
  const mark = () => {
    if (!hold?.on) return;
    clear();
    const under = document.elementFromPoint(hold.cx ?? hold.x, hold.cy);
    const tg = under && target({ target: under, clientY: hold.cy });
    if (tg) show(tg);
  };
  // it lifts: the copy, the line, the scrolling near the edges
  const lift = () => {
    const h = hold;
    h.on = true;
    drag = { kind: h.kind, id: h.id };
    const r = h.el.getBoundingClientRect();
    const ghost = h.el.cloneNode(true);
    ghost.classList.add('ch-ghost');
    ghost.classList.remove('active', 'dragging');
    Object.assign(ghost.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' });
    document.body.append(ghost);
    h.ghost = ghost;
    h.dy = h.y - r.top;
    h.el.classList.add('dragging');
    document.body.classList.add('ch-holding');
    freeze(true);
    h.scroller = sb.querySelector('.server-scroll') || sb;
    h.cy ??= h.y;
    // near the top or bottom of the list: it scrolls, a little faster the closer the pointer is to the edge
    const tick = () => {
      if (hold !== h) return;
      const box = h.scroller.getBoundingClientRect(), edge = h.mouse ? 32 : 56;
      const v = h.cy < box.top + edge ? -(box.top + edge - h.cy) / 4 : h.cy > box.bottom - edge ? (h.cy - (box.bottom - edge)) / 4 : 0;
      if (v) { h.scroller.scrollTop += v; mark(); }
      h.raf = requestAnimationFrame(tick);
    };
    h.raf = requestAnimationFrame(tick);
  };
  const follow = (x, y) => {
    hold.moved = Math.max(hold.moved, Math.hypot(x - hold.x, y - hold.y));
    hold.cx = x; hold.cy = y;
    hold.ghost.style.top = y - hold.dy + 'px';
    mark();
  };
  // let go: put it there (the click that comes after must not open the channel that was just moved)
  const drop = () => {
    const h = hold;
    const tg = h.moved > (h.mouse ? 3 : 10) && target({ target: document.elementFromPoint(h.cx ?? h.x, h.cy) || h.el, clientY: h.cy });
    const d = drag;
    endHold();
    const eat = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 500); // (only that one click)
    if (tg) dropAt(d, tg);
    return { h, tg };
  };

  // the mouse
  sb.addEventListener('dragstart', (e) => { if (e.target.closest?.('.server-scroll')) e.preventDefault(); }); // (never the browser's own)
  const mouseUp = () => {
    window.removeEventListener('mousemove', mouseMove, true);
    window.removeEventListener('mouseup', mouseUp, true);
    window.removeEventListener('blur', mouseUp);
    if (!hold?.mouse) return;
    if (!hold.on) return endHold(); // (just a click)
    drop();
  };
  const mouseMove = (e) => {
    if (!hold?.mouse) return;
    if (!(e.buttons & 1)) return mouseUp(); // (the button was let go outside the window)
    if (!hold.on) {
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 5) return;
      lift();
    }
    e.preventDefault();
    follow(e.clientX, e.clientY);
  };
  sb.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || hold || e.sourceCapabilities?.firesTouchEvents) return;
    const p = pick(e);
    if (!p) return;
    e.preventDefault(); // (no text gets selected while moving it)
    hold = { ...p, x: e.clientX, y: e.clientY, mouse: true, on: false, moved: 0 };
    window.addEventListener('mousemove', mouseMove, true);
    window.addEventListener('mouseup', mouseUp, true);
    window.addEventListener('blur', mouseUp);
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && hold?.on) endHold(); });

  // touch
  sb.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return endHold();
    if (hold?.mouse) return;
    const p = pick(e);
    if (!p) return;
    const tch = e.touches[0];
    hold = { ...p, x: tch.clientX, y: tch.clientY, on: false, moved: 0 };
    hold.timer = setTimeout(() => {
      if (!hold) return;
      cancelLongPress(); // (this hold moves it; let go without moving and the menu opens after all, see touchend)
      haptic('medium', 15);
      lift();
    }, 320);
  }, { passive: true });
  sb.addEventListener('touchmove', (e) => {
    if (!hold || hold.mouse) return;
    const tch = e.touches[0];
    const dist = Math.hypot(tch.clientX - hold.x, tch.clientY - hold.y);
    if (!hold.on) { if (dist > 10) endHold(); return; } // (moving before the hold is done: it's a scroll)
    e.preventDefault(); // (while moving a channel the list doesn't scroll under the finger)
    follow(tch.clientX, tch.clientY);
  }, { passive: false });
  sb.addEventListener('touchend', (e) => {
    if (!hold || hold.mouse) return;
    if (!hold.on) return endHold();
    const { h, tg } = drop();
    if (!tg && h.moved <= 10) h.el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: h.x, clientY: h.y })); // (held, not moved: the menu)
    e.preventDefault();
  });
  sb.addEventListener('touchcancel', () => { if (!hold?.mouse) endHold(); });
}
