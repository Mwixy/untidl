// Lives, before they open: "Coming This Christmas" in the LIVE tab, in heavy snow that piles up on every word of it
// and on the bottom, with a countdown, "Remind me" and what going live will give (server/lives.js promo). The founder
// and staff also get "Test lives" (the real LIVE page, only for them until lives open) and the founder a switch to open
// them now. The ads for it elsewhere in the app are at the bottom (liveAd).
import { S } from './state.js';
import { req } from './net.js';
import { $, h, esc, toast } from './util.js';
import { icon } from './icons.js';
import { t, LANG } from './i18n.js';

const COL = 3;
const TITLE = LANG === 'tr' ? ['Noel', 'Güncellemesiyle', 'Geliyor'] : ['Coming', 'with', 'the', 'Christmas', 'Update'];

export function rewardText(r) {
  if (r.k === 'remind') return t('Tap "Remind me": {n} Dalga when lives open', { n: r.n });
  if (r.k === 'first') return t('Your first live (5 minutes or more): {n} Dalga', { n: r.n });
  if (r.k === 'viewers100') return t('100 people watching you at once: {n} Dalga', { n: r.n });
  if (r.k === 'nocut') return t('Launch weeks: you keep 100% of your gifts');
  return '';
}
const rewardIcon = (k) => ({ remind: 'bell', first: 'video', viewers100: 'eye', nocut: 'gift' }[k] || 'star');
const left = (at) => {
  const s = Math.max(0, Math.floor((at - Date.now()) / 1000));
  const d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return { d, hh, m, sec };
};

/** the teaser (info: lives:list / lives:promo) */
export function drawSoon(body, info, { onTest } = {}) {
  body.innerHTML = `<div class="lv-soon">
    <canvas class="lv-soon-snow" aria-hidden="true"></canvas>
    <div class="lv-soon-in">
      <span class="lv-badge lv-badge-big">${t('LIVE')}</span>
      <h1 class="lv-soon-title">${TITLE.map((w) => `<span data-word>${w}</span>`).join(' ')}</h1>
      <div class="lv-count" data-count></div>
      <p class="lv-soon-text">${t('Go live with your camera, chat with everyone watching, get wave gifts and bring friends onto your live.')}</p>
      <button type="button" class="lv-remind ${info.reminded ? 'on' : ''}" data-remind>${icon(info.reminded ? 'check' : 'bell', 20)}<span>${info.reminded ? t("You'll be told when it opens") : t('Remind me')}</span></button>
      <small class="lv-soon-count">${t('{n} people are waiting', { n: info.reminders || 0 })}</small>
      <div class="lv-rewards">${info.rewards.map((r) => `<div class="lv-reward ${r.done ? 'done' : ''}">${icon(r.done ? 'check' : rewardIcon(r.k), 20)}<span>${esc(rewardText(r))}</span></div>`).join('')}</div>
      ${info.tester ? `<div class="lv-tester"><button type="button" class="btn btn-red" data-test>${icon('video', 18)} ${t('Test lives (only staff see them)')}</button>${S.me?.founder ? `<button type="button" class="btn btn-grey" data-openall>${t('Open lives for everyone now')}</button>` : ''}</div>` : ''}
    </div>
  </div>`;
  const root = $('.lv-soon', body);
  const tick = () => {
    const el = $('[data-count]', root);
    if (!el?.isConnected) return clearInterval(timer);
    const x = left(info.launch);
    el.innerHTML = [[x.d, t('days')], [x.hh, t('hours')], [x.m, t('min')], [x.sec, t('sec')]].map(([n, l]) => `<span><b>${String(n).padStart(2, '0')}</b><small>${l}</small></span>`).join('');
  };
  const timer = setInterval(tick, 1000);
  tick();
  root.onclick = async (e) => {
    if (e.target.closest('[data-test]')) return onTest?.();
    if (e.target.closest('[data-openall]')) {
      const { confirmModal } = await import('./ui.js');
      if (!(await confirmModal({ title: t('Open lives for everyone?'), body: t('Everyone can go live and watch from now on, and everyone who asked to be reminded is told and gets their Dalga.'), submit: t('Open lives') }))) return;
      const r = await req('lives:open', { on: true });
      if (r.error) return toast(t(r.error), 'error');
      toast(t('Lives are open!'));
      return onTest?.();
    }
    const b = e.target.closest('[data-remind]');
    if (b) {
      const r = await req('lives:remind', { on: !info.reminded });
      if (r.error) return toast(t(r.error), 'error');
      Object.assign(info, r);
      b.classList.toggle('on', info.reminded);
      b.innerHTML = `${icon(info.reminded ? 'check' : 'bell', 20)}<span>${info.reminded ? t("You'll be told when it opens") : t('Remind me')}</span>`;
      $('.lv-soon-count', root).textContent = t('{n} people are waiting', { n: info.reminders || 0 });
      if (info.reminded) { toast(t("We'll tell you when lives open, with your Dalga.")); burst(root, b); }
    }
  };
  snow(root);
}

// a puff of snow from the button
function burst(root, b) {
  const r = b.getBoundingClientRect(), rr = root.getBoundingClientRect();
  root._snow?.puff(r.left - rr.left + r.width / 2, r.top - rr.top + root.scrollTop + r.height / 2);
}

/** heavy snow over the teaser: it piles up on every word of the title and on the bottom */
function snow(root) {
  const cv = $('.lv-soon-snow', root);
  const ctx = cv.getContext('2d');
  let w = 0, hgt = 0, dpr = 1, floor = [], words = [], flakes = [], loose = [], raf = 0, last = performance.now(), frame = 0;
  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, in: false };
  const flake = (top) => ({ x: Math.random() * w, y: top ? -10 - Math.random() * hgt * 0.4 : Math.random() * hgt, r: 0.8 + Math.random() * 2.6, vy: 30 + Math.random() * 60, vx: 0, ph: Math.random() * 6.3, sw: 10 + Math.random() * 20 });
  function size() {
    const r = root.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    const nw = Math.round(r.width), nh = Math.round(root.scrollHeight); // (the whole page: it scrolls on a small screen)
    // the words, where they are now (their piles kept if they didn't move much)
    const old = words;
    words = [...root.querySelectorAll('[data-word]')].map((el, i) => {
      const b = el.getBoundingClientRect();
      const x = b.left - r.left + b.width * 0.04, y = b.top - r.top + root.scrollTop + b.height * 0.2, ww = b.width * 0.92; // (the letters' tops, not the line box)
      const n = Math.ceil(ww / COL);
      const was = old[i];
      return { x, y, w: ww, pile: was && Math.abs(was.w - ww) < 8 ? Array.from({ length: n }, (_, k) => was.pile[k] || 0) : new Array(n).fill(0) };
    });
    if (nw === w && nh === hgt) return;
    const of = floor;
    w = nw; hgt = nh;
    cv.width = w * dpr; cv.height = hgt * dpr;
    cv.style.height = hgt + 'px';
    floor = Array.from({ length: Math.ceil(w / COL) + 1 }, (_, i) => of[i] || 0);
    const want = Math.min(1100, Math.round((w * hgt) / 1100)); // (a lot of snow)
    while (flakes.length < want) flakes.push(flake(false));
    flakes.length = want;
  }
  const add = (pile, k, amt, max) => { const put = (i, a) => { if (i >= 0 && i < pile.length) pile[i] = Math.min(max, pile[i] + a); }; put(k, amt * 0.5); put(k - 1, amt * 0.25); put(k + 1, amt * 0.25); };
  const settle = (pile) => { for (let i = 1; i < pile.length; i++) { const d = pile[i] - pile[i - 1]; if (Math.abs(d) > 1.6) { const m = d * 0.3; pile[i] -= m; pile[i - 1] += m; } } };
  // the ends of a word's pile slide off (snow on a ledge): they stay rounded instead of sticking out
  const edges = (pile) => { const n = pile.length; for (let i = 0; i < Math.min(4, n); i++) { const cap = (i + 1) * 3; if (pile[i] > cap) pile[i] = cap; if (pile[n - 1 - i] > cap) pile[n - 1 - i] = cap; } };
  function land(x, yPrev, y) {
    for (const wd of words) {
      if (x < wd.x || x >= wd.x + wd.w) continue;
      const k = Math.floor((x - wd.x) / COL), top = wd.y - wd.pile[k];
      if (yPrev <= top && y >= top) return { pile: wd.pile, k, max: 46 };
    }
    const k = Math.max(0, Math.min(floor.length - 1, Math.floor(x / COL)));
    if (y >= hgt - floor[k]) return { pile: floor, k, max: hgt * 0.3 };
    return null;
  }
  // the mouse (or a finger) plays with it: flakes swerve around it, and sweeping through a pile knocks the snow off,
  // which flies the way you swept and settles again (nothing is lost or made: each bit carries what it took)
  const move = (e) => {
    const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top + root.scrollTop, now = performance.now();
    const dt = Math.max(8, now - mouse.t) / 1000;
    if (mouse.in) { mouse.vx = mouse.vx * 0.5 + ((x - mouse.x) / dt) * 0.5; mouse.vy = mouse.vy * 0.5 + ((y - mouse.y) / dt) * 0.5; }
    Object.assign(mouse, { x, y, t: now, in: true });
  };
  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerdown', move, { passive: true });
  root.addEventListener('pointerleave', () => Object.assign(mouse, { x: -1e4, y: -1e4, vx: 0, vy: 0, in: false }), { passive: true });
  function sweep(pile, baseX, baseY, isFloor, max) {
    const speed = Math.hypot(mouse.vx, mouse.vy);
    if (speed < (isFloor ? 30 : 50)) return;
    const reach = isFloor ? 56 : 40;
    for (let i = 0; i < pile.length; i++) {
      if (pile[i] < 0.5) continue;
      const cx = baseX + i * COL + COL / 2, cy = baseY - pile[i];
      const d = Math.hypot(cx - mouse.x, mouse.y > cy && mouse.y <= baseY ? 0 : cy - mouse.y);
      if (d > reach) continue;
      const take = Math.min(pile[i], (1 - d / reach) * Math.min(4, speed / 180));
      const n = Math.min(Math.ceil(take * 0.8), 1200 - loose.length);
      if (n <= 0) continue;
      pile[i] -= take;
      for (let j = 0; j < n; j++) loose.push({ x: cx + (Math.random() - 0.5) * 3, y: cy - Math.random() * 3, vx: mouse.vx * (0.4 + Math.random() * 0.5) + (Math.random() - 0.5) * 60, vy: Math.min(isFloor ? -160 : -60, mouse.vy * 0.6) - Math.random() * (isFloor ? 240 : 140), r: 1 + Math.random() * 1.8, amt: take / n });
    }
    void max;
  }
  function tick(now) {
    if (!cv.isConnected) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (frame++ % 30 === 0) size();
    mouse.vx *= 0.9; mouse.vy *= 0.9;
    if (mouse.in) { sweep(floor, 0, hgt, true); for (const wd of words) sweep(wd.pile, wd.x, wd.y + 2, false); }
    for (const f of flakes) {
      const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 70 && d > 0.1) { const p = (1 - d / 70) * 1400 * dt; f.vx += (dx / d) * p + mouse.vx * 0.02; f.y += (dy / d) * p * 0.02; }
      f.vx *= 0.94;
      f.ph += dt * 1.4;
      const yPrev = f.y;
      f.x += (Math.sin(f.ph) * f.sw * 0.5 + f.vx) * dt;
      f.y += f.vy * dt;
      if (f.x < -6) f.x = w + 5; else if (f.x > w + 6) f.x = -5;
      const hit = land(f.x, yPrev, f.y);
      if (hit) { add(hit.pile, hit.k, f.r * 1.1, hit.max); Object.assign(f, flake(true)); }
      else if (f.y > hgt + 5) Object.assign(f, flake(true));
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const s = loose[i];
      const yPrev = s.y;
      s.vy += 600 * dt; s.vx *= 0.985; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < 0 || s.x > w) { s.vx *= -0.4; s.x = Math.max(0, Math.min(w - 1, s.x)); }
      const hit = s.vy > 0 && land(s.x, yPrev, s.y);
      if (hit) { add(hit.pile, hit.k, s.amt, hit.max); loose.splice(i, 1); }
      else if (s.y > hgt + 10) loose.splice(i, 1);
    }
    if (frame % 3 === 0) { settle(floor); for (const wd of words) { settle(wd.pile); edges(wd.pile); } }
    draw();
  }
  function pile(p, x0, base) {
    if (!p.some((v) => v > 0.3)) return;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    for (let i = 0; i < p.length; i++) ctx.lineTo(x0 + i * COL + COL / 2, base - p[i]);
    ctx.lineTo(x0 + (p.length - 1) * COL + COL, base);
    ctx.closePath();
    ctx.fill();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hgt);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    pile(floor, 0, hgt);
    for (const wd of words) pile(wd.pile, wd.x, wd.y + 2);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    for (const f of flakes) { ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, 6.2832); }
    for (const s of loose) { ctx.moveTo(s.x + s.r, s.y); ctx.arc(s.x, s.y, s.r, 0, 6.2832); }
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.fill();
  }
  root._snow = { puff: (x, y) => { for (let i = 0; i < 60; i++) loose.push({ x, y, vx: (Math.random() - 0.5) * 420, vy: -150 - Math.random() * 300, r: 1 + Math.random() * 2, amt: 1.2 }); } };
  size();
  raf = requestAnimationFrame(tick);
  new ResizeObserver(() => { frame = 0; }).observe(root);
  void raf;
}

// ---------------------------------------------------------------- the ads for lives, around the app
let promoCache = null, promoAt = 0;
export async function livePromo() {
  if (promoCache && Date.now() - promoAt < 60e3) return promoCache;
  const r = await Promise.race([req('lives:promo'), new Promise((res) => setTimeout(() => res({ error: 'timeout' }), 4000))]);
  if (r.error || !r.rewards) return null;
  promoCache = r; promoAt = Date.now();
  return r;
}
export const forgetPromo = () => { promoCache = null; };
const dismissed = (where) => { try { return Number(localStorage.getItem('accord.liveAd.' + where) || 0) > Date.now(); } catch { return false; } };
const dismiss = (where) => { try { localStorage.setItem('accord.liveAd.' + where, String(Date.now() + 3 * 86400e3)); } catch { /* fine */ } };
/** a banner about lives at the top of `box` (where: which place, so closing one keeps it away there for 3 days) */
export async function liveAd(box, where) {
  if (!box || dismissed(where)) return;
  const p = await livePromo();
  if (!p || !box.isConnected || box.querySelector('.lv-ad')) return;
  const first = p.rewards.find((r) => r.k === 'first');
  const remind = p.rewards.find((r) => r.k === 'remind');
  const ad = h(p.open
    ? `<div class="lv-ad open"><span class="lv-ad-ic">${icon('video', 20)}</span><span class="lv-ad-t"><b>${t('LIVE is here!')}</b><small>${esc(first && !first.done ? t('Go live for the first time and get {n} Dalga.', { n: first.n }) : t('Go live and get wave gifts from everyone watching.'))}</small></span><button type="button" class="btn btn-red btn-sm" data-ad-go>${t('Go LIVE')}</button><button type="button" class="lv-ad-x" aria-label="${t('Close')}">${icon('close', 14)}</button></div>`
    : `<div class="lv-ad"><span class="lv-ad-ic">${icon('video', 20)}</span><span class="lv-ad-t"><b>${t('LIVE is coming with the Christmas Update')}</b><small>${esc(p.reminded ? t("You'll be told when it opens, with your Dalga.") : t('Tap "Remind me" and get {n} Dalga when it opens.', { n: remind?.n || 0 }))}</small></span><button type="button" class="btn btn-red btn-sm" data-ad-go>${t(p.reminded ? 'See more' : 'Remind me')}</button><button type="button" class="lv-ad-x" aria-label="${t('Close')}">${icon('close', 14)}</button></div>`);
  ad.onclick = async (e) => {
    e.stopPropagation();
    if (e.target.closest('.lv-ad-x')) { dismiss(where); return ad.remove(); }
    if (!p.open && !p.reminded && e.target.closest('[data-ad-go]')) {
      const r = await req('lives:remind', { on: true });
      if (!r.error) { forgetPromo(); toast(t("We'll tell you when lives open, with your Dalga.")); }
    }
    openLivesTab();
  };
  box.prepend(ad);
}
export async function openLivesTab() {
  const [{ openClipsTab }, clips] = await Promise.all([import('./app.js'), import('./clips.js')]);
  clips.setClipsTab?.('lives');
  openClipsTab();
}
