// UI sounds.
// 1) If a file exists in /sounds (e.g. /sounds/message.mp3) it is used as-is.
// 2) Otherwise a soft, low-key electric-piano tone is synthesized: FM "Rhodes"
//    voice, no pitch slides, gentle attack, dark filter and a smooth short room.
import { prefs } from './util.js';

let ctx = null;
let master = null;
let wet = null;
const files = {}; // name -> AudioBuffer
let filesLoaded = false;

function init() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  ctx = new (window.AudioContext || window.webkitAudioContext)();

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.knee.value = 18;
  comp.ratio.value = 3;
  comp.attack.value = 0.005;
  comp.release.value = 0.25;
  const tone = ctx.createBiquadFilter(); // keep everything warm
  tone.type = 'highshelf';
  tone.frequency.value = 4000;
  tone.gain.value = -6;
  master = ctx.createGain();
  master.connect(tone).connect(comp).connect(ctx.destination);

  // Smooth, dark early-reflection room (lowpassed noise, 0.9s)
  const len = Math.floor(ctx.sampleRate * 0.9);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += 0.18 * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - i / len, 2.6) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1);
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  wet = ctx.createGain();
  wet.gain.value = 0.55;
  wet.connect(conv).connect(master);

  loadFiles();
  return ctx;
}

async function loadFiles() {
  if (filesLoaded) return;
  filesLoaded = true;
  try {
    const list = await (await fetch('/api/sounds')).json();
    await Promise.all(list.map(async (file) => {
      const name = file.replace(/\.[^.]+$/, '');
      try {
        const buf = await (await fetch('/sounds/' + encodeURIComponent(file))).arrayBuffer();
        files[name] = await ctx.decodeAudioData(buf);
      } catch {}
    }));
  } catch {}
}

const vol = () => (prefs.soundVolume ?? 80) / 100;

function playFile(name) {
  const buf = files[name];
  if (!buf) return false;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = vol();
  src.connect(g).connect(ctx.destination);
  src.start();
  return true;
}

/**
 * Electric-piano note (2-operator FM with a quiet "tine" partial).
 * f: Hz, t: offset (s), d: decay length (s), g: level, bright: 0..1, pan: -1..1
 */
function ep({ f, t = 0, d = 0.8, g = 0.12, bright = 0.5, pan = 0, cutoff = 2600 }) {
  const c = init();
  const v = vol();
  if (v <= 0) return;
  const start = c.currentTime + 0.015 + t;
  const end = start + d;

  const out = c.createGain();
  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(g * v, start + 0.008);
  out.gain.setTargetAtTime(g * v * 0.55, start + 0.008, 0.06); // quick initial drop
  out.gain.setTargetAtTime(0.0001, start + 0.09, d / 4.5);    // long soft tail

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(cutoff * (1 + bright), start);
  lp.frequency.exponentialRampToValueAtTime(Math.max(600, cutoff * 0.45), start + d * 0.6);
  lp.Q.value = 0.2;

  const panner = c.createStereoPanner ? c.createStereoPanner() : null;
  if (panner) panner.pan.value = pan;
  out.connect(lp);
  (panner ? lp.connect(panner) : lp).connect(master);
  const send = c.createGain();
  send.gain.value = 0.35;
  lp.connect(send).connect(wet);

  // carrier + slightly detuned twin for warmth
  for (const detune of [0, 4]) {
    const car = c.createOscillator();
    car.frequency.value = f;
    car.detune.value = detune;
    const mod = c.createOscillator();
    mod.frequency.value = f; // 1:1 ratio → round, bell-free body
    const idx = c.createGain();
    idx.gain.setValueAtTime(f * (0.9 + bright * 1.2), start);
    idx.gain.exponentialRampToValueAtTime(f * 0.08, start + 0.25);
    mod.connect(idx).connect(car.frequency);

    const carGain = c.createGain();
    carGain.gain.value = detune ? 0.35 : 0.65;
    car.connect(carGain).connect(out);
    for (const o of [car, mod]) { o.start(start); o.stop(end + 0.1); }
  }

  // very short, quiet tine transient
  const tine = c.createOscillator();
  tine.frequency.value = f * 7;
  const tg = c.createGain();
  tg.gain.setValueAtTime(0, start);
  tg.gain.linearRampToValueAtTime(0.05 * bright, start + 0.002);
  tg.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
  tine.connect(tg).connect(out);
  tine.start(start);
  tine.stop(start + 0.06);
}

// Short, soft "tick" used for mute/deafen (a damped sine pop, no pitch slide).
function pop({ f, t = 0, g = 0.14, d = 0.09 }) {
  const c = init();
  const v = vol();
  if (v <= 0) return;
  const start = c.currentTime + 0.015 + t;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.value = f;
  const e = c.createGain();
  e.gain.setValueAtTime(0, start);
  e.gain.linearRampToValueAtTime(g * v, start + 0.004);
  e.gain.setTargetAtTime(0.0001, start + 0.01, d / 4);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  o.connect(e).connect(lp).connect(master);
  o.start(start);
  o.stop(start + d + 0.2);
}

const N = {
  D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88, Cs5: 554.37,
  D5: 587.33, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
};

const SYNTH = {
  message: () => { ep({ f: N.B5, d: 0.7, g: 0.09, bright: 0.35, pan: -0.1 }); ep({ f: N.E5, t: 0.045, d: 0.9, g: 0.08, bright: 0.25, pan: 0.1 }); },
  friend: () => { ep({ f: N.E5, d: 0.8, g: 0.08 }); ep({ f: N.A5, t: 0.09, d: 0.9, g: 0.08 }); },
  connect: () => { ep({ f: N.D5, d: 0.6, g: 0.09, pan: -0.15 }); ep({ f: N.A5, t: 0.09, d: 0.9, g: 0.09, pan: 0.15 }); },
  disconnect: () => { ep({ f: N.A4, d: 0.6, g: 0.09, bright: 0.2, pan: 0.15 }); ep({ f: N.D4, t: 0.1, d: 0.9, g: 0.1, bright: 0.1, pan: -0.15, cutoff: 1800 }); },
  callEnd: () => { ep({ f: N.Fs4, d: 0.5, g: 0.09, bright: 0.2 }); ep({ f: N.D4, t: 0.11, d: 1.0, g: 0.1, bright: 0.1, cutoff: 1600 }); },
  userJoin: () => { ep({ f: N.A4, d: 0.5, g: 0.08, bright: 0.3, pan: -0.1 }); ep({ f: N.D5, t: 0.085, d: 0.7, g: 0.08, bright: 0.3, pan: 0.1 }); },
  userLeave: () => { ep({ f: N.D5, d: 0.5, g: 0.08, bright: 0.2, pan: 0.1 }); ep({ f: N.A4, t: 0.085, d: 0.7, g: 0.08, bright: 0.15, pan: -0.1, cutoff: 1900 }); },
  mute: () => pop({ f: 520, g: 0.13 }),
  unmute: () => pop({ f: 700, g: 0.13 }),
  deafen: () => { pop({ f: 600, g: 0.12 }); pop({ f: 440, t: 0.07, g: 0.12 }); },
  undeafen: () => { pop({ f: 440, g: 0.12 }); pop({ f: 600, t: 0.07, g: 0.12 }); },
  streamStart: () => { ep({ f: N.D5, d: 0.5, g: 0.07 }); ep({ f: N.Fs5, t: 0.06, d: 0.6, g: 0.07 }); ep({ f: N.A5, t: 0.12, d: 0.8, g: 0.07 }); },
  streamStop: () => { ep({ f: N.A5, d: 0.5, g: 0.07, bright: 0.2 }); ep({ f: N.Fs5, t: 0.06, d: 0.6, g: 0.07, bright: 0.2 }); ep({ f: N.D5, t: 0.12, d: 0.8, g: 0.07, bright: 0.1 }); },
  // incoming call: a calm, slowly rolled chord that blooms and fades
  ring: () => {
    [[N.D4, 0], [N.A4, 0.12], [N.D5, 0.24], [N.Fs5, 0.36]].forEach(([f, t], i) => ep({ f, t, d: 1.8, g: 0.085, bright: 0.3, pan: (i - 1.5) * 0.2, cutoff: 2200 }));
    [[N.E5, 0.9], [N.A5, 1.02]].forEach(([f, t]) => ep({ f, t, d: 1.4, g: 0.07, bright: 0.25, cutoff: 2200 }));
  },
  // study mode: gentle falling chime when study starts, brighter rising one for the break
  studyWork: () => { ep({ f: N.A5, d: 0.9, g: 0.08, bright: 0.25 }); ep({ f: N.E5, t: 0.14, d: 1.0, g: 0.08, bright: 0.2 }); ep({ f: N.A4, t: 0.28, d: 1.3, g: 0.08, bright: 0.15 }); },
  studyBreak: () => { ep({ f: N.D5, d: 0.8, g: 0.08, bright: 0.3 }); ep({ f: N.Fs5, t: 0.12, d: 0.9, g: 0.08, bright: 0.3 }); ep({ f: N.A5, t: 0.24, d: 1.2, g: 0.08, bright: 0.35 }); },
  // outgoing call: single soft low dyad, like a muted dial pulse
  outgoing: () => { ep({ f: N.A4, d: 1.1, g: 0.06, bright: 0.1, cutoff: 1400 }); ep({ f: N.E4, d: 1.1, g: 0.05, bright: 0.1, cutoff: 1400 }); },
};

// Christmas mode (xmas.js): bells. A bell is an FM tone (a bright metallic partial that dies fast over a long ring), a
// sleigh shake is a burst of high noise; the ring is Jingle Bells' chorus (a public-domain tune, 1857).
function bell({ f, t = 0, d = 1.2, g = 0.09, pan = 0 }) {
  const c = init();
  const v = vol();
  if (v <= 0) return;
  const start = c.currentTime + 0.015 + t;
  const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), e = c.createGain();
  car.type = 'sine'; mod.type = 'sine';
  car.frequency.value = f; mod.frequency.value = f * 3.5;
  mg.gain.setValueAtTime(f * 2.2, start); mg.gain.exponentialRampToValueAtTime(f * 0.05, start + d * 0.5);
  mod.connect(mg).connect(car.frequency);
  e.gain.setValueAtTime(0, start);
  e.gain.linearRampToValueAtTime(g * v, start + 0.004);
  e.gain.exponentialRampToValueAtTime(0.0001, start + d);
  const p = c.createStereoPanner ? c.createStereoPanner() : null;
  if (p) p.pan.value = pan;
  car.connect(e);
  (p ? e.connect(p) : e).connect(master);
  e.connect(wet);
  car.start(start); mod.start(start);
  car.stop(start + d + 0.1); mod.stop(start + d + 0.1);
}
function sleigh({ t = 0, g = 0.05 }) {
  const c = init();
  const v = vol();
  if (v <= 0) return;
  const start = c.currentTime + 0.015 + t;
  const len = Math.floor(c.sampleRate * 0.2);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.035)) * (1 + 0.6 * Math.sin(i / c.sampleRate * 2 * Math.PI * 38));
  const src = c.createBufferSource(); src.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 7000; bp.Q.value = 1.2;
  const e = c.createGain(); e.gain.value = g * v;
  src.connect(bp).connect(e).connect(master);
  src.start(start);
}
const X = { G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, C6: 1046.5, C4: 261.63 };
const XSYNTH = {
  message: () => { bell({ f: X.E5, g: 0.08, d: 0.9 }); bell({ f: X.G5, t: 0.11, g: 0.08, d: 1.1 }); sleigh({ t: 0 }); },
  friend: () => { bell({ f: X.G4, g: 0.07 }); bell({ f: X.C5, t: 0.12, g: 0.08 }); bell({ f: X.E5, t: 0.24, g: 0.08, d: 1.3 }); sleigh({ t: 0.24 }); },
  connect: () => { bell({ f: X.C5, g: 0.08, pan: -0.15 }); bell({ f: X.E5, t: 0.09, g: 0.08 }); bell({ f: X.G5, t: 0.18, g: 0.08, d: 1.3, pan: 0.15 }); sleigh({ t: 0.18 }); },
  disconnect: () => { bell({ f: X.G5, g: 0.07, pan: 0.15 }); bell({ f: X.E5, t: 0.1, g: 0.07 }); bell({ f: X.C5, t: 0.2, g: 0.08, d: 1.4, pan: -0.15 }); },
  callEnd: () => { bell({ f: X.E5, g: 0.07 }); bell({ f: X.C5, t: 0.12, g: 0.08, d: 1.4 }); },
  userJoin: () => { bell({ f: X.D5, g: 0.07 }); bell({ f: X.G5, t: 0.09, g: 0.07, d: 1.0 }); },
  userLeave: () => { bell({ f: X.G5, g: 0.06 }); bell({ f: X.D5, t: 0.09, g: 0.07, d: 1.0 }); },
  mute: () => bell({ f: X.A4, g: 0.06, d: 0.5 }),
  unmute: () => bell({ f: X.E5, g: 0.06, d: 0.5 }),
  deafen: () => { bell({ f: X.E5, g: 0.05, d: 0.5 }); bell({ f: X.A4, t: 0.07, g: 0.06, d: 0.6 }); },
  undeafen: () => { bell({ f: X.A4, g: 0.05, d: 0.5 }); bell({ f: X.E5, t: 0.07, g: 0.06, d: 0.6 }); },
  streamStart: () => { bell({ f: X.C5, g: 0.06 }); bell({ f: X.E5, t: 0.07, g: 0.06 }); bell({ f: X.G5, t: 0.14, g: 0.06 }); bell({ f: X.C6, t: 0.21, g: 0.06, d: 1.2 }); },
  streamStop: () => { bell({ f: X.C6, g: 0.05 }); bell({ f: X.G5, t: 0.07, g: 0.06 }); bell({ f: X.E5, t: 0.14, g: 0.06 }); bell({ f: X.C5, t: 0.21, g: 0.06, d: 1.2 }); },
  // Jingle Bells: E E E · E E E · E G C D E, with sleigh bells on the beats (fits the ring's 2.6 s)
  ring: () => {
    const q = 0.15;
    [['E5', 0], ['E5', 1], ['E5', 2], ['E5', 4], ['E5', 5], ['E5', 6], ['E5', 8], ['G5', 9], ['C5', 10], ['D5', 11.5], ['E5', 12]]
      .forEach(([n, at], i) => bell({ f: X[n], t: at * q, g: 0.075, d: i === 10 ? 1.6 : 0.9 }));
    [[X.C4, 0], [X.G4, 4], [X.C4, 8], [X.C4, 12]].forEach(([f, at]) => bell({ f, t: at * q, g: 0.035, d: 1.4 }));
    for (let k = 0; k < 16; k += 2) sleigh({ t: k * q, g: 0.035 });
  },
  outgoing: () => { bell({ f: X.G4, g: 0.05, d: 1.1 }); sleigh({ t: 0, g: 0.025 }); },
  studyWork: () => { bell({ f: X.G5, g: 0.07 }); bell({ f: X.E5, t: 0.14, g: 0.07 }); bell({ f: X.C5, t: 0.28, g: 0.07, d: 1.4 }); },
  studyBreak: () => { bell({ f: X.C5, g: 0.07 }); bell({ f: X.E5, t: 0.12, g: 0.07 }); bell({ f: X.G5, t: 0.24, g: 0.07, d: 1.4 }); sleigh({ t: 0.24 }); },
};
const xmasOn = () => document.documentElement.classList.contains('xmas');

export function sfx(name) {
  if (!prefs.sounds) return;
  // Phone app in the background: Android plays the real ringtone / notification sound. Ours on top of it
  // would double up, and stutters there because Android slows hidden pages down.
  if (window.accordMobile?.background && (name === 'ring' || name === 'message' || name === 'outgoing')) return;
  try {
    init();
    if (xmasOn() && XSYNTH[name]) XSYNTH[name]();
    else if (!playFile(name)) SYNTH[name]?.();
  } catch (e) {
    console.warn('sfx', e);
  }
}

const loops = {};
export function loopSfx(name, every, on) {
  if (!!loops[name] === !!on) return;
  clearInterval(loops[name]);
  delete loops[name];
  if (on) {
    sfx(name);
    loops[name] = setInterval(() => sfx(name), every);
  }
}

// Browsers keep audio locked until the first interaction; warm up on first click.
window.addEventListener('pointerdown', () => { try { init(); } catch {} }, { once: true });
