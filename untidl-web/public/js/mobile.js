// Phone support: one-pane navigation (list <-> chat), back swipe, members drawer,
// and long-press as a stand-in for right-click on touch screens.
import { icon } from './icons.js';
import { haptic } from './util.js';

const mq = window.matchMedia('(max-width: 768px)');
export const isMobile = () => mq.matches;
export const isTouch = () => window.matchMedia('(hover: none)').matches;

function sync() {
  document.body.classList.toggle('mobile', mq.matches);
  if (!mq.matches) document.body.classList.remove('show-main', 'drawer-open');
  fitKeyboard();
}

// The on-screen keyboard (an iPhone above all) covers the page instead of making it shorter, and Safari scrolls the
// whole app up to show the text box: the header slides away, and sometimes stays away after the keyboard closes. So
// on phones the app is exactly as tall as what can be seen above the keyboard, and kept at the top.
const vv = window.visualViewport;
let fullH = 0; // the screen's height without the keyboard (the biggest seen)
function fitKeyboard() {
  const root = document.documentElement;
  if (!vv || !mq.matches) return root.style.removeProperty('--app-h');
  root.style.setProperty('--app-h', Math.round(vv.height) + 'px');
  // while the keyboard is up, the home bar is under it: no room kept for it above the keyboard (body.kb-open)
  fullH = Math.max(fullH, vv.height);
  document.body.classList.toggle('kb-open', vv.height < fullH - 120);
  if (window.scrollY || root.scrollTop || document.body.scrollTop) { window.scrollTo(0, 0); document.body.scrollTop = 0; }
}
vv?.addEventListener('resize', fitKeyboard);
vv?.addEventListener('scroll', fitKeyboard);
window.addEventListener('orientationchange', () => { fullH = 0; setTimeout(fitKeyboard, 300); });

// A touch screen has no mouse to hover with, but an iPhone keeps the "hover" look on whatever was last tapped
// (a row stays lit, a tooltip colour sticks). In the phone app, the stylesheet's hover rules are taken out on touch
// screens; pressing still shows (:active).
function dropHover() {
  if (!window.accordMobile || !window.matchMedia('(hover: none)').matches) return;
  const strip = (list) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const r = list[i];
      if (r.cssRules && !r.selectorText) { strip(r.cssRules); continue; } // (@media and the like)
      if (!r.selectorText?.includes(':hover')) continue;
      const keep = r.selectorText.split(/,(?![^(]*\))/).filter((s) => !s.includes(':hover'));
      if (keep.length) r.selectorText = keep.join(','); else (r.parentRule || r.parentStyleSheet).deleteRule(i);
    }
  };
  for (const sh of document.styleSheets) { try { strip(sh.cssRules); } catch { /* (another site's sheet: not readable) */ } }
}
if (document.readyState === 'complete') dropHover(); else window.addEventListener('load', dropHover);
// (Safari ignores "no zooming" in the page settings: pinching would zoom the whole app)
document.addEventListener('gesturestart', (e) => { if (mq.matches) e.preventDefault(); });

mq.addEventListener('change', sync);
sync();

export const BACK_BTN = `<button class="hdr-back" data-act="mobile-back" aria-label="Back">${icon('arrowOut', 22)}</button>`;

export function showMain(on = true) {
  if (!isMobile()) return;
  document.body.classList.toggle('show-main', on);
  const app = document.querySelector('.app');
  if (app) app.scrollLeft = 0;
  if (!on) closeDrawer();
}
export function toggleDrawer(force) {
  document.body.classList.toggle('drawer-open', force ?? !document.body.classList.contains('drawer-open'));
}
export function closeDrawer() {
  document.body.classList.remove('drawer-open');
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="mobile-back"]')) {
    e.preventDefault();
    showMain(false);
  }
  if (e.target.closest('[data-act="close-drawer"]')) closeDrawer();
});

// ---------------------------------------------------------------- swipe right to go back
// As on an iPhone: the open screen follows the finger to the right, with the list sliding in a little behind it,
// and letting go far enough (or with a flick) finishes going back; otherwise it springs back.

let sw = null;
const mainEl = () => document.querySelector('.app > .main, .main');
const listEls = () => [...document.querySelectorAll('.app > .rail, .app > .sidebar, .app > .app-tabs')];
function dragTo(x) {
  const main = mainEl();
  if (!main) return;
  const w = window.innerWidth;
  main.style.transform = `translateX(${x}px)`;
  const f = 1 - x / w; // (1: the list is still under the screen, 0: it's back)
  listEls().forEach((el) => { el.style.transform = `translateX(${-f * w * 0.25}px)`; el.style.filter = `brightness(${1 - f * 0.35})`; });
}
function dragEnd(back) {
  const main = mainEl();
  const els = [main, ...listEls()].filter(Boolean);
  const ease = 'transform .26s cubic-bezier(.2,.8,.2,1), filter .26s ease';
  els.forEach((el) => { el.style.transition = ease; });
  requestAnimationFrame(() => {
    if (back) { if (main) main.style.transform = `translateX(${window.innerWidth}px)`; listEls().forEach((el) => { el.style.transform = 'translateX(0px)'; el.style.filter = 'none'; }); }
    else { if (main) main.style.transform = 'translateX(0px)'; listEls().forEach((el) => { el.style.transform = `translateX(${-window.innerWidth * 0.25}px)`; el.style.filter = 'brightness(.65)'; }); }
  });
  setTimeout(() => {
    if (back) showMain(false);
    // (after the switch the stylesheet takes over again, without animating a second time)
    els.forEach((el) => { el.style.transition = 'none'; el.style.transform = ''; el.style.filter = ''; });
    requestAnimationFrame(() => els.forEach((el) => { el.style.transition = ''; }));
  }, 270);
}
document.addEventListener('touchstart', (e) => {
  if (!isMobile() || e.touches.length !== 1) return;
  const t = e.touches[0];
  sw = { x: t.clientX, y: t.clientY, at: Date.now(), target: e.target, drag: false, last: t.clientX, lastAt: Date.now(), v: 0 };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!sw || e.touches.length !== 1) return;
  const t = e.touches[0];
  const dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (!sw.drag) {
    if (sw.dead) return;
    const inMain = sw.target.closest?.('#main');
    const scrollsX = sw.target.closest?.('.friends-header .hdr-left, .attach-tray, .sp-grid, input, textarea, .layer, .capp, video');
    // a swipe that starts on a message answers it (chat.js): it only goes back when it starts at the very left edge of the screen
    const onMessage = sw.x > 28 && sw.target.closest?.('#messages .msg:not(.system)');
    if (Math.abs(dy) > 12 || dx < -8 || scrollsX || onMessage || !inMain || !document.body.classList.contains('show-main') || document.body.classList.contains('drawer-open')) { if (Math.abs(dy) > 12 || Math.abs(dx) > 12) sw.dead = true; return; }
    if (dx > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      sw.drag = true;
      sw.x = t.clientX - 1; // (the screen starts moving from here, not with a jump)
      [mainEl(), ...listEls()].forEach((el) => el && (el.style.transition = 'none'));
    } else return;
  }
  const now = Date.now();
  sw.v = (t.clientX - sw.last) / Math.max(1, now - sw.lastAt); // px per ms
  sw.last = t.clientX; sw.lastAt = now;
  dragTo(Math.max(0, t.clientX - sw.x));
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!sw) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - sw.x;
  if (sw.drag) {
    dragEnd(dx > window.innerWidth * 0.35 || (sw.v > 0.45 && dx > 30));
  } else if (document.body.classList.contains('drawer-open') && dx > 70 && Math.abs(t.clientY - sw.y) < 50 && Date.now() - sw.at < 600) {
    closeDrawer();
  }
  sw = null;
}, { passive: true });
document.addEventListener('touchcancel', () => { if (sw?.drag) dragEnd(false); sw = null; }, { passive: true });

// switches click under the finger
document.addEventListener('change', (e) => { if (e.target.matches?.('.toggle-row input[type=checkbox], .switch-input, input[type=checkbox] + .switch')) haptic('select'); });

// ---------------------------------------------------------------- long-press = context menu

let lp = null;
let suppressClick = false;
document.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  const target = e.target;
  if (target.closest('input, textarea, .layer .emoji-grid')) return;
  clearTimeout(lp?.timer);
  lp = {
    x: t.clientX, y: t.clientY, target,
    timer: setTimeout(() => {
      lp = null;
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY });
      target.dispatchEvent(ev);
      if (ev.defaultPrevented) {
        suppressClick = true;
        haptic('medium', 12);
      }
    }, 480),
  };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!lp) return;
  const t = e.touches[0];
  if (Math.hypot(t.clientX - lp.x, t.clientY - lp.y) > 10) { clearTimeout(lp.timer); lp = null; }
}, { passive: true });
document.addEventListener('touchend', () => { clearTimeout(lp?.timer); lp = null; }, { passive: true });
/** a hold that became something else (moving a channel: channelorder.js) does not open the menu */
export function cancelLongPress() { clearTimeout(lp?.timer); lp = null; }
// Android fires a native contextmenu on long-press; don't open a second one.
document.addEventListener('contextmenu', (e) => { if (e.isTrusted && lp) { clearTimeout(lp.timer); lp = null; } }, true);
// After a long-press the browser still fires mousedown/click on the pressed element;
// swallow them so the menu that just opened isn't closed or clicked through.
let suppressDown = false;
window.addEventListener('mousedown', (e) => {
  if (suppressDown) {
    suppressDown = false;
    e.stopImmediatePropagation();
  }
}, true);
window.addEventListener('click', (e) => {
  if (suppressClick) {
    suppressClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, true);
window.addEventListener('touchend', () => {
  if (!suppressClick) return;
  suppressDown = true;
  // some browsers (iOS) send no click after a long hold — don't eat the next real tap
  setTimeout(() => { suppressDown = false; suppressClick = false; }, 350);
}, true);
