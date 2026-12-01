// What a live gift looks like when it lands (as in TikTok, every gift its own show, not one wave for all): rose petals
// raining, hearts and balloons floating up, a crown dropping in with sparkles, a dolphin jumping across, a rocket
// launching with a fire trail, a dragon flying over, a lion roaring (the screen shakes), a planet with its moons, the
// universe going dark and full of stars... Bigger gifts last longer and have more in them. No emojis: everything is
// drawn (public/gifts/<name>.svg, the gift's own drawing has its key: rose.svg, dragon.svg...).
// The SAME file is in the website (public/js/giftfx.js, used by lives.js) and the phone app (mobile/src/lib/giftfx.js,
// used by app/live.js): change both. giftPlan() only plans (no drawing): what to show, where it goes, when; each side
// draws it its own way (the website with element.animate, the app with Animated).
//
// plan = { dur, items: [{ e, size, text, delay, dur, pts: [{ t, x, y, s, r, o }] }], wave, rainbow, dark, glow, shake, flash }
//   e: the drawing's name (art(e) is its address), size in px; pts: where it is at each moment t (0..1 of its own dur): x, y (its centre,
//   in px of the live screen), s (scale), r (degrees), o (opacity); between them it moves in a straight line.

export const FX = {
  drop: { rain: ['drop', 'drop', 'splash'], n: 16 },
  rose: { rain: ['petal', 'petal', 'petal', 'rose'], n: 20, glow: '#ff4d6d' },
  heart: { rise: ['heart', 'heart-pink'], n: 20, glow: '#ff2d55' },
  gg: { motion: 'zoom', burst: ['star', 'confetti-a', 'confetti-b', 'sparkle'], n: 18 },
  icecream: { motion: 'drop', burst: ['sparkle', 'heart-pink', 'star'], n: 10 },
  shell: { rise: ['bubble', 'bubble', 'shell'], n: 18 },
  donut: { rain: ['donut', 'candy', 'confetti-a', 'confetti-c'], n: 20, spin: 1 },
  wave: { wave: 1, rise: ['bubble'], n: 10 },
  fire: { flames: ['fire'], n: 30, glow: '#ff6a00' },
  surf: { wave: 2, motion: 'ride', rain: ['splash'], n: 8 },
  balloons: { rise: ['balloon-r', 'balloon-b', 'balloon-y'], n: 22, slow: 1 },
  giftbox: { motion: 'pop', burst: ['confetti-a', 'confetti-b', 'confetti-c', 'confetti-d', 'star'], n: 26, at: 0.4 },
  teddy: { motion: 'drop', rise: ['heart', 'heart-pink'], n: 14, glow: '#c98b4a' },
  dolphin: { wave: 1, motion: 'jump', burst: ['splash', 'bubble', 'splash'], n: 12, at: 0.55 },
  rainbow: { rainbow: 1, rise: ['cloud'], n: 6, twinkle: ['sparkle', 'star'], tn: 12 },
  crown: { motion: 'drop', twinkle: ['sparkle', 'star', 'sparkle'], tn: 18, glow: '#ffcc00' },
  whale: { wave: 2, motion: 'swim', rise: ['bubble', 'bubble', 'splash'], n: 16 },
  diamond: { motion: 'zoom', spin: 1, burst: ['diamond', 'sparkle', 'sparkle'], n: 24, at: 0.3, glow: '#4fd1ff', flash: 1 },
  rocket: { motion: 'launch', trail: ['fire', 'smoke', 'smoke'], twinkle: ['star', 'sparkle'], tn: 16, dark: 0.35 },
  tsunami: { wave: 3, motion: 'zoom', spin: 3, rain: ['drop', 'splash'], n: 22, shake: 1 },
  lion: { motion: 'roar', burst: ['sparkle', 'star', 'fire'], n: 22, at: 0.25, glow: '#f5a623', shake: 1, flash: 1 },
  castle: { motion: 'grow', fireworks: ['spark', 'sparkle', 'star', 'confetti-b'], n: 30, glow: '#8a7dff', dark: 0.4 },
  dragon: { motion: 'across', trail: ['fire', 'fire', 'smoke'], twinkle: ['sparkle'], tn: 10, glow: '#2fd08a', dark: 0.35, shake: 1 },
  planet: { motion: 'zoom', spin: 0.25, orbit: ['moon', 'star', 'comet', 'earth', 'sparkle', 'star'], twinkle: ['sparkle', 'star'], tn: 20, dark: 0.55, glow: '#ff9f43' },
  universe: { motion: 'zoom', orbit: ['planet', 'earth', 'moon', 'comet', 'star', 'sparkle', 'star', 'moon'], twinkle: ['sparkle', 'star'], tn: 50, dark: 0.8, glow: '#6c5ce7', flash: 1, shake: 1 },
};
/** a drawing's address (public/gifts/*.svg: each gift has its own, plus the bits around them: petals, stars, bubbles...) */
export const art = (name) => `/gifts/${name}.svg`;

const R = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** where a path is at moment t (0..1) */
export function posAt(pts, t) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (t <= b.t) { const k = (t - a.t) / ((b.t - a.t) || 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
  }
  const z = pts[pts.length - 1];
  return { x: z.x, y: z.y };
}
const P = (t, x, y, s = 1, r = 0, o = 1) => ({ t, x, y, s, r, o });

export function giftPlan(g, W, H) {
  const f = FX[g.k] || { wave: g.n >= 50 ? 3 : g.n >= 10 ? 2 : 1 };
  const tier = g.n >= 300 ? 4 : g.n >= 80 ? 3 : g.n >= 20 ? 2 : g.n >= 5 ? 1 : 0;
  const dur = Math.round(3600 + tier * 900);
  const m = Math.min(W, H), cx = W / 2, cy = H * 0.42;
  const items = [];
  const add = (e, size, delay, d, pts, extra) => items.push({ e, size: Math.round(size), delay: Math.round(delay), dur: Math.round(d), pts, ...extra });
  const n = f.n || 0, more = 1 + tier * 0.15;

  // the gift itself, big
  let hero = null;
  if (f.motion) {
    const S = m * (0.26 + tier * 0.04);
    const sp = (f.spin || 0) * 360;
    const hd = dur * 0.92;
    let pts;
    switch (f.motion) {
      case 'drop': pts = [P(0, cx, -S, 0.8, -12, 0), P(0.16, cx, cy, 1.05, 4), P(0.24, cx, cy, 1, 0), P(0.5, cx, cy - 10, 1.04, -3), P(0.82, cx, cy, 1, 2), P(1, cx, cy - 30, 1.25, 0, 0)]; break;
      case 'pop': pts = [P(0, cx, cy, 0, 0, 0), P(0.14, cx, cy, 1.1, -8), P(0.26, cx, cy, 1, 6), P(0.38, cx, cy, 1.15, -6), P(0.44, cx, cy, 1.5, 0, 0), P(1, cx, cy, 1.5, 0, 0)]; break;
      case 'zoom': pts = [P(0, cx, cy, 0, 0, 0), P(0.15, cx, cy, 1.12, sp * 0.15), P(0.24, cx, cy, 1, sp * 0.24), P(0.8, cx, cy, 1.04, sp * 0.8), P(1, cx, cy, 1.5, sp, 0)]; break;
      case 'roar': pts = [P(0, cx, H + S, 0.6, 0, 1), P(0.18, cx, cy, 1, 0), P(0.24, cx, cy, 1.3, -4), P(0.32, cx, cy, 1.1, 3), P(0.8, cx, cy, 1.12, 0), P(1, cx, cy, 1.5, 0, 0)]; break;
      case 'grow': pts = [P(0, cx, H + S * 0.6, 0.7, 0, 1), P(0.25, cx, H * 0.55, 1.15), P(0.85, cx, H * 0.55, 1.2), P(1, cx, H * 0.55, 1.3, 0, 0)]; break;
      case 'jump': pts = [P(0, -S, H * 0.82, 0.9, 40, 1), P(0.3, W * 0.3, H * 0.35, 1, 10), P(0.5, cx, H * 0.25, 1.05, -10), P(0.7, W * 0.72, H * 0.38, 1, -30), P(1, W + S, H * 0.85, 0.9, -55, 1)]; break;
      case 'swim': pts = [P(0, -S, H * 0.62, 1, 0, 1), P(0.25, W * 0.25, H * 0.58, 1, -5), P(0.5, cx, H * 0.64, 1.05, 4), P(0.75, W * 0.75, H * 0.58, 1, -4), P(1, W + S, H * 0.62, 1, 0, 1)]; break;
      case 'ride': pts = [P(0, -S, H * 0.62, 1, 0, 1), P(0.3, W * 0.3, H * 0.56, 1, -10), P(0.55, W * 0.55, H * 0.62, 1.05, 8), P(0.8, W * 0.8, H * 0.55, 1, -8), P(1, W + S, H * 0.6, 1, 0, 1)]; break;
      case 'launch': pts = [P(0, W * 0.22, H + S, 0.8, 0, 1), P(0.15, W * 0.3, H * 0.72, 0.9, -4), P(0.3, W * 0.34, H * 0.66, 0.95, 4), P(0.45, W * 0.38, H * 0.6, 1, -3), P(1, W + S, -S, 1.2, 0, 1)]; break;
      case 'across': pts = [P(0, W + S, H * 0.3, 1, 0, 1), P(0.25, W * 0.72, H * 0.4, 1.05, -6), P(0.5, cx, H * 0.3, 1.1, 5), P(0.75, W * 0.28, H * 0.42, 1.05, -6), P(1, -S, H * 0.32, 1, 0, 1)]; break;
      default: pts = [P(0, cx, cy, 0, 0, 0), P(0.2, cx, cy, 1), P(0.85, cx, cy, 1), P(1, cx, cy, 1.4, 0, 0)];
    }
    hero = { e: g.k, size: S, delay: 0, dur: hd, pts, hero: true };
  }
  const burstFrom = () => (hero ? posAt(hero.pts, f.at ?? 0.2) : { x: cx, y: cy });

  // rain: falling from the top, swaying, turning
  if (f.rain) for (let i = 0; i < n * more; i++) {
    const x = R(0, W), d = R(1800, 3000), s = R(26, 44), sw = R(-40, 40), r = (f.spin ? R(-360, 360) : R(-40, 40));
    add(pick(f.rain), s, R(0, dur - d), d, [P(0, x, -s, 1, 0, 0), P(0.1, x + sw * 0.2, H * 0.08, 1, r * 0.1), P(0.5, x - sw, H * 0.5, 1, r * 0.5), P(1, x + sw, H + s, 1, r, 0.6)]);
  }
  // rise: floating up from the bottom
  if (f.rise) for (let i = 0; i < n * more; i++) {
    const x = R(W * 0.05, W * 0.95), d = f.slow ? R(3400, 4600) : R(2000, 3200), s = R(28, f.slow ? 56 : 46), sw = R(-50, 50);
    add(pick(f.rise), s, R(0, Math.max(200, dur - d)), d, [P(0, x, H + s, 0.6, 0, 0), P(0.12, x, H * 0.86, 1, 0), P(0.5, x + sw, H * 0.45, 1.05, sw * 0.2), P(1, x - sw * 0.5, -s, 1, -sw * 0.2, 0)]);
  }
  // flames: a wall of fire along the bottom, flickering up
  if (f.flames) for (let i = 0; i < n * more; i++) {
    const x = R(-10, W + 10), d = R(900, 1500), s = R(40, 80), up = R(H * 0.18, H * 0.42);
    add(pick(f.flames), s, R(0, dur - d), d, [P(0, x, H + s * 0.3, 0.5, 0, 0), P(0.2, x, H - s * 0.4, 1, R(-8, 8)), P(0.6, x + R(-20, 20), H - up * 0.7, 1.1, R(-12, 12), 0.9), P(1, x + R(-30, 30), H - up, 0.4, 0, 0)]);
  }
  // burst: flying out from the gift (or the middle)
  if (f.burst) {
    const at = (f.at ?? 0.2) * (hero ? hero.dur : dur);
    for (let i = 0; i < n * more; i++) {
      const o = burstFrom(), a = R(0, Math.PI * 2), dist = R(m * 0.25, m * 0.6), d = R(1200, 2000), s = R(24, 42);
      add(pick(f.burst), s, at + R(0, 180), d, [P(0, o.x, o.y, 0.3, 0, 0), P(0.12, o.x + Math.cos(a) * dist * 0.4, o.y + Math.sin(a) * dist * 0.4, 1.1, R(-30, 30)), P(0.7, o.x + Math.cos(a) * dist, o.y + Math.sin(a) * dist, 1, R(-90, 90)), P(1, o.x + Math.cos(a) * dist * 1.1, o.y + Math.sin(a) * dist * 1.1 + 60, 0.8, R(-120, 120), 0)]);
    }
  }
  // fireworks: bursts high up, one after another
  if (f.fireworks) {
    const k = 4 + tier;
    for (let j = 0; j < k; j++) {
      const ox = R(W * 0.15, W * 0.85), oy = R(H * 0.1, H * 0.4), t0 = 500 + j * ((dur - 2200) / k);
      add('sparkle', 22, t0 - 500, 500, [P(0, ox, H * 0.7, 0.6, 0, 0), P(0.2, ox, H * 0.6, 0.8), P(1, ox, oy, 1, 0, 0.8)]);
      for (let i = 0; i < n / k * 1.5; i++) {
        const a = (i / (n / k * 1.5)) * Math.PI * 2 + R(-0.2, 0.2), dist = R(m * 0.15, m * 0.3), d = R(1100, 1600);
        add(pick(f.fireworks), R(20, 36), t0, d, [P(0, ox, oy, 0.2, 0, 0), P(0.15, ox + Math.cos(a) * dist * 0.5, oy + Math.sin(a) * dist * 0.5, 1), P(0.75, ox + Math.cos(a) * dist, oy + Math.sin(a) * dist + 20, 0.9), P(1, ox + Math.cos(a) * dist, oy + Math.sin(a) * dist + 60, 0.6, 0, 0)]);
      }
    }
  }
  // trail: behind the gift as it flies (fire, smoke), staying where it was left and fading
  if (f.trail && hero) {
    const k = 26 + tier * 6;
    for (let i = 0; i < k; i++) {
      const t = 0.05 + (i / k) * 0.9, p = posAt(hero.pts, t), d = R(700, 1100), s = R(hero.size * 0.25, hero.size * 0.45);
      const back = f.motion === 'across' ? s * 0.6 : -s * 0.4;
      add(pick(f.trail), s, t * hero.dur, d, [P(0, p.x + back, p.y + (f.motion === 'launch' ? s * 0.5 : 0), 0.9, 0, 0.9), P(1, p.x + back + R(-20, 20), p.y + R(10, 50), 0.3, R(-40, 40), 0)]);
    }
  }
  // twinkle: stars popping up all over, here and there
  if (f.twinkle) for (let i = 0; i < (f.tn || 12) * more; i++) {
    const x = R(10, W - 10), y = R(10, H * 0.85), d = R(700, 1400), s = R(14, 32);
    add(pick(f.twinkle), s, R(150, dur - d), d, [P(0, x, y, 0, 0, 0), P(0.4, x, y, 1.2, 20), P(0.6, x, y, 1, 30), P(1, x, y, 0, 60, 0)]);
  }
  // orbit: going round the gift in the middle
  if (f.orbit) f.orbit.forEach((e, i, all) => {
    const rx = m * R(0.34, 0.46), ry = rx * 0.42, a0 = (i / all.length) * Math.PI * 2, d = dur * 0.82, s = R(24, 40), turns = 1.2;
    const pts = [];
    for (let j = 0; j <= 12; j++) {
      const tt = j / 12, a = a0 + tt * Math.PI * 2 * turns;
      pts.push(P(tt, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 0.75 + 0.35 * Math.sin(a), 0, j === 0 || j === 12 ? 0 : 1));
    }
    add(e, s, dur * 0.12, d, pts);
  });

  if (hero) items.push(hero); // (drawn last: on top)
  return {
    dur, items,
    wave: f.wave || 0, rainbow: !!f.rainbow, dark: f.dark || 0, glow: f.glow || null, shake: !!f.shake, flash: !!f.flash,
    shakeAt: f.motion === 'roar' ? 0.2 * dur : 0.25 * dur,
  };
}
