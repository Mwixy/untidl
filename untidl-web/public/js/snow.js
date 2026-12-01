// Christmas mode (xmas.js): snow in the call screen (.stage). Flakes fall, pile up on the floor and on top of each
// person's tile, and the mouse plays with it: flakes swerve around the cursor, and sweeping through a pile knocks the
// snow off, which flies the way you swept and settles again. A canvas over the stage that never takes a click
// (pointer-events: none); the pointer is read from the stage itself. The piles have no limit: they keep growing (up to
// the top of the call screen), and sweeping moves snow around without making more of it.
const COL = 3; // px per column of a pile
const R = 46; // the cursor's reach

function setup(stage) {
  const cv = document.createElement('canvas');
  cv.className = 'xmas-snow';
  cv.setAttribute('aria-hidden', 'true');
  stage.append(cv);
  const ctx = cv.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  let floor = [];
  let tiles = []; // { x, y, w, pile: [] }
  let tileKey = '';
  const flakes = [];
  const loose = []; // knocked-off snow: thrown, then falls under gravity
  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, in: false };

  const newFlake = (top) => ({ x: Math.random() * w, y: top ? -5 - Math.random() * h * 0.3 : Math.random() * h, r: 0.8 + Math.random() * 2.2, vy: 18 + Math.random() * 34, vx: 0, ph: Math.random() * 6.3, sw: 8 + Math.random() * 14 });

  function size() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    const nw = Math.round(r.width), nh = Math.round(r.height);
    if (nw === w && nh === h) return;
    const old = floor;
    w = nw; h = nh;
    cv.width = w * dpr; cv.height = h * dpr;
    floor = Array.from({ length: Math.ceil(w / COL) + 1 }, (_, i) => old[i] || 0);
    const want = Math.min(340, Math.round((w * h) / 5200));
    while (flakes.length < want) flakes.push(newFlake(false));
    flakes.length = want;
  }
  function readTiles() {
    const sr = stage.getBoundingClientRect();
    const list = [...stage.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect()).filter((r) => r.width > 40);
    const key = list.map((r) => [r.left - sr.left, r.top - sr.top, r.width].map(Math.round).join(',')).join(';');
    if (key === tileKey) return;
    tileKey = key;
    tiles = list.map((r, i) => {
      const x = Math.round(r.left - sr.left), y = Math.round(r.top - sr.top), tw = Math.round(r.width);
      const was = tiles[i];
      const n = Math.ceil(tw / COL);
      return { x, y, w: tw, pile: was && Math.abs(was.w - tw) < 6 ? Array.from({ length: n }, (_, k) => was.pile[k] || 0) : new Array(n).fill(0) };
    });
  }
  // the height of the snow surface under x: a tile's pile (if x is over a tile and y above it) or the floor's
  function landAt(x, yPrev, y) {
    for (const t of tiles) {
      if (x < t.x || x >= t.x + t.w) continue;
      const k = Math.floor((x - t.x) / COL);
      const top = t.y - t.pile[k];
      if (yPrev <= top && y >= top) return { pile: t.pile, k, max: t.y, y: top };
    }
    const k = Math.max(0, Math.min(floor.length - 1, Math.floor(x / COL)));
    const top = h - floor[k];
    if (y >= top) return { pile: floor, k, max: h, y: top };
    return null;
  }
  function add(pile, k, amt, max) {
    // most of it here, a little to the sides: soft mounds instead of needles
    const put = (i, a) => { if (i >= 0 && i < pile.length) pile[i] = Math.min(max, pile[i] + a); };
    put(k, amt * 0.5); put(k - 1, amt * 0.25); put(k + 1, amt * 0.25);
  }
  function settle(pile) {
    for (let i = 1; i < pile.length; i++) {
      const d = pile[i] - pile[i - 1];
      if (Math.abs(d) > 2.2) { const m = d * 0.25; pile[i] -= m; pile[i - 1] += m; }
    }
  }
  // the cursor sweeping through a pile: snow off it, thrown the way the mouse went
  function sweep(pile, baseX, baseY, isFloor) {
    const speed = Math.hypot(mouse.vx, mouse.vy);
    if (speed < (isFloor ? 30 : 60)) return; // (a cursor resting on a pile leaves it alone)
    const reach = isFloor ? R : R * 0.6;
    for (let i = 0; i < pile.length; i++) {
      if (pile[i] < 0.5) continue;
      const cx = baseX + i * COL + COL / 2, cy = baseY - pile[i];
      // (inside the snow itself counts as touching its surface)
      const d = Math.hypot(cx - mouse.x, mouse.y > cy && mouse.y <= baseY ? 0 : cy - mouse.y);
      if (d > reach) continue;
      const take = Math.min(pile[i], (1 - d / reach) * Math.min(isFloor ? 4 : 3, speed / (isFloor ? 160 : 250)));
      // (each flying bit carries exactly its share back down: sweeping never makes more snow)
      const n = Math.min(Math.ceil(take * 0.8), 900 - loose.length);
      if (n <= 0) continue;
      pile[i] -= take;
      for (let j = 0; j < n; j++) {
        loose.push({ x: cx + (Math.random() - 0.5) * 3, y: cy - Math.random() * 3, vx: mouse.vx * (0.4 + Math.random() * 0.5) + (Math.random() - 0.5) * 60, vy: isFloor ? Math.min(-160, mouse.vy * 0.8) - Math.random() * 260 : Math.min(-40, mouse.vy * 0.5) - Math.random() * 120, r: 1 + Math.random() * 1.6, amt: take / n });
      }
    }
  }

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
    const dt = Math.max(8, now - mouse.t) / 1000;
    if (mouse.in) { mouse.vx = mouse.vx * 0.5 + ((x - mouse.x) / dt) * 0.5; mouse.vy = mouse.vy * 0.5 + ((y - mouse.y) / dt) * 0.5; }
    Object.assign(mouse, { x, y, t: now, in: true });
  }, { passive: true });
  stage.addEventListener('pointerleave', () => Object.assign(mouse, { x: -1e4, y: -1e4, vx: 0, vy: 0, in: false }), { passive: true });

  let last = performance.now(), frame = 0, raf = 0;
  function tick(now) {
    if (!cv.isConnected || !document.documentElement.classList.contains('xmas')) { cv.remove(); stage._snow = null; return; }
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (frame++ % 30 === 0) { size(); readTiles(); }
    mouse.vx *= 0.9; mouse.vy *= 0.9;
    if (mouse.in) {
      sweep(floor, 0, h, true);
      for (const t of tiles) sweep(t.pile, t.x, t.y, false);
    }
    for (const f of flakes) {
      // around the cursor: pushed aside (and along, if it moves)
      const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < R && d > 0.1) {
        const p = (1 - d / R) * 900 * dt;
        f.vx += (dx / d) * p + mouse.vx * 0.02;
        f.vy += (dy / d) * p * 0.5;
      }
      f.vx *= 0.95;
      f.ph += dt * 1.3;
      const yPrev = f.y;
      f.x += (Math.sin(f.ph) * f.sw * 0.4 + f.vx) * dt;
      f.y += Math.max(6, f.vy + (f.vy > 60 ? -(f.vy - 60) * 0.5 : 0)) * dt;
      if (f.x < -6) f.x = w + 5; else if (f.x > w + 6) f.x = -5;
      const hit = landAt(f.x, yPrev, f.y);
      if (hit) { add(hit.pile, hit.k, f.r * 1.5, hit.max); Object.assign(f, newFlake(true)); }
      else if (f.y > h + 5 || f.y < -h) Object.assign(f, newFlake(true));
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const s = loose[i];
      const yPrev = s.y;
      s.vy += 650 * dt; s.vx *= 0.985;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < 0 || s.x > w) { s.vx *= -0.4; s.x = Math.max(0, Math.min(w - 1, s.x)); }
      const hit = s.vy > 0 && landAt(s.x, yPrev, s.y);
      if (hit) { add(hit.pile, hit.k, s.amt, hit.max); loose.splice(i, 1); }
      else if (s.y > h + 10) loose.splice(i, 1);
    }
    if (frame % 3 === 0) { settle(floor); for (const t of tiles) settle(t.pile); }
    draw();
  }
  function drawPile(pile, x0, base) {
    if (!pile.some((v) => v > 0.3)) return;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    for (let i = 0; i < pile.length; i++) ctx.lineTo(x0 + i * COL + COL / 2, base - pile[i]);
    ctx.lineTo(x0 + (pile.length - 1) * COL + COL, base);
    ctx.closePath();
    ctx.fill();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.shadowColor = 'rgba(160,190,230,.55)';
    ctx.shadowBlur = 6;
    drawPile(floor, 0, h);
    for (const t of tiles) drawPile(t.pile, t.x, t.y + 1);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    for (const f of flakes) { ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, 6.2832); }
    for (const s of loose) { ctx.moveTo(s.x + s.r, s.y); ctx.arc(s.x, s.y, s.r, 0, 6.2832); }
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fill();
  }
  size(); readTiles();
  raf = requestAnimationFrame(tick);
  return { stop: () => { cancelAnimationFrame(raf); cv.remove(); } };
}

// every call screen open now gets snow while Christmas mode is on (checked each second: call screens come and go)
setInterval(() => {
  if (!document.documentElement.classList.contains('xmas')) return;
  for (const st of document.querySelectorAll('.stage')) {
    if (st._snow && st.querySelector(':scope > canvas.xmas-snow')) continue;
    st._snow?.stop();
    if (st.offsetWidth > 120 && st.offsetHeight > 120) st._snow = setup(st);
  }
}, 1000);
