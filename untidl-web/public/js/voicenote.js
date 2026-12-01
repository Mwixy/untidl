// Voice messages (server/voicenotes.js): recording (with its sound level, for the bars), listening to it before
// sending, sending it (normal or listen-once), and the player in a message. The phone app records through this page
// too (mobileapp.js 'vrec'): it has no recorder of its own.
import { req } from './net.js';
import { esc, toast, lsGet } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { S } from './state.js';

export const VOICE_MAX = 180; // seconds (the server keeps the first 3 minutes)
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Start recording. Answers { stop() → { blob, duration, wave }, cancel(), levels } or throws (no microphone). onLevel(v,
 * seconds) is told the sound level (0..1) about 12 times a second; it stops by itself at VOICE_MAX.
 */
export async function record(onLevel, onMax) {
  // (no echo cancellation: nothing plays while recording, and it muffles the voice; a light noise filter and the
  // level kept even stay)
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1, sampleRate: 48000 } });
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((x) => window.MediaRecorder?.isTypeSupported?.(x)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 128000 } : { audioBitsPerSecond: 128000 });
  const parts = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  const levels = [];
  const t0 = performance.now();
  const timer = setInterval(() => {
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (const x of buf) sum += ((x - 128) / 128) ** 2;
    const v = Math.min(1, Math.sqrt(sum / buf.length) * 3.2);
    levels.push(v);
    const sec = (performance.now() - t0) / 1000;
    onLevel?.(v, sec);
    if (sec >= VOICE_MAX) onMax?.();
  }, 80);
  rec.start(250);
  const end = () => { clearInterval(timer); stream.getTracks().forEach((x) => x.stop()); ctx.close().catch(() => {}); };
  return {
    levels,
    stop: () => new Promise((resolve) => {
      rec.onstop = () => { end(); resolve({ blob: new Blob(parts, { type: rec.mimeType || type || 'audio/webm' }), duration: (performance.now() - t0) / 1000, wave: waveOf(levels) }); };
      if (rec.state !== 'inactive') rec.stop(); else rec.onstop();
    }),
    cancel: () => { try { rec.onstop = null; if (rec.state !== 'inactive') rec.stop(); } catch { /* already stopped */ } end(); },
  };
}

/** the levels as `n` bars, 0..9 */
export function waveOf(levels, n = 40) {
  if (!levels.length) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * levels.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / n));
    let m = 0;
    for (let j = a; j < b && j < levels.length; j++) m = Math.max(m, levels[j]);
    out.push(Math.round(m * 9));
  }
  return out;
}

/** the recording up to the server: { voiceId, duration, preview } or { error } */
export async function upload(blob) {
  try {
    const r = await fetch('/api/chat/voice', { method: 'POST', headers: { Authorization: 'Bearer ' + lsGet('accord.token', ''), 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
    const j = await r.json().catch(() => null);
    return j?.voiceId ? j : { error: j?.error || 'Could not send.' };
  } catch { return { error: 'Could not send.' }; }
}

export const barsHTML = (wave, n = 40, p = 0) => {
  const w = wave?.length ? wave : Array.from({ length: n }, (_, i) => 2 + ((i * 7) % 5));
  return w.map((x, i) => `<i style="--h:${Math.max(1, x)}"${i / w.length < p ? ' class="done"' : ''}></i>`).join('');
};
/** the bars up to `p` (0..1) shown as played */
export function markBars(el, p) { const all = el?.querySelectorAll('.vn-wave i') || []; all.forEach((b, i) => b.classList.toggle('done', i / all.length < p)); }

/** a message's voice: the player, "listen once", heard, or expired */
export function voiceHTML(m) {
  const v = m.voice;
  if (!v) return '';
  const mine = m.authorId === S.me.id;
  const len = mmss(v.duration || 0);
  if (v.expired) {
    const heard = v.once && Object.keys(v.heard || {}).length;
    return `<div class="vn vn-gone">${icon('mic', 18)}<span>${esc(t(v.once && heard ? 'Voice message · opened' : 'This voice message has expired.'))}</span></div>`;
  }
  if (v.once && !mine && playing?.id !== m.id) {
    if (v.heard?.[S.me.id]) return `<div class="vn vn-gone"><b class="vn-one">1</b><span>${esc(t('Voice message · opened'))}</span></div>`;
    return `<button type="button" class="vn vn-oncebtn" data-vn="${esc(m.id)}"><b class="vn-one">1</b><span>${esc(t('Listen-once voice message'))} · ${len}</span></button>`;
  }
  const opened = v.once && mine ? Object.keys(v.heard || {}).length : 0;
  const on = playing?.id === m.id;
  return `<div class="vn ${on ? 'on' : ''}" data-vn="${esc(m.id)}" style="--p:${on ? playing.p || 0 : 0}"><button type="button" class="vn-play" aria-label="${esc(t('Play'))}">${icon(on && !playing.audio.paused ? 'pause' : 'play', 22)}</button><div class="vn-wave">${barsHTML(v.wave, 40, on ? playing.p || 0 : 0)}</div><span class="vn-time">${len}</span>${v.once ? `<b class="vn-one" data-tip="${esc(t(opened ? 'Opened' : 'Listen once'))}">1</b>` : ''}</div>`;
}

// ---- playing (one at a time)
let playing = null; // { audio, id, p }
const elOf = (id) => document.querySelector(`.vn[data-vn="${CSS.escape(id)}"]`);
function stopPlaying() {
  if (!playing) return;
  playing.audio.pause();
  const el = elOf(playing.id);
  playing = null;
  el?.classList.remove('on');
  el?.style.setProperty('--p', '0');
  markBars(el, 0);
  const b = el?.querySelector('.vn-play');
  if (b) b.innerHTML = icon('play', 22);
}
/** a voice message tapped: play / pause (a listen-once one: confirmed first, then it plays its one time) */
export async function playVoice(c, m, el) {
  if (playing?.id === m.id) {
    const a = playing.audio;
    if (a.paused) a.play(); else a.pause();
    const b = elOf(m.id)?.querySelector('.vn-play');
    if (b) b.innerHTML = icon(a.paused ? 'play' : 'pause', 22);
    return;
  }
  stopPlaying();
  const r = await req('voice:url', { channelId: c.id, id: m.id });
  if (r.error) return toast(t(r.error), 'error');
  const audio = new Audio(r.url);
  playing = { audio, id: m.id, p: 0 };
  el.classList.add('on');
  const b = el.querySelector('.vn-play');
  if (b) b.innerHTML = icon('pause', 22);
  const dur = m.voice.duration || 0;
  audio.ontimeupdate = () => {
    if (playing?.audio !== audio) return;
    const d = audio.duration && isFinite(audio.duration) ? audio.duration : dur || 1;
    playing.p = Math.min(1, audio.currentTime / d);
    const now = elOf(m.id);
    now?.style.setProperty('--p', String(playing.p));
    markBars(now, playing.p);
    const time = now?.querySelector('.vn-time');
    if (time) time.textContent = mmss(audio.currentTime);
  };
  audio.onended = () => {
    if (playing?.audio !== audio) return;
    stopPlaying();
    const time = elOf(m.id)?.querySelector('.vn-time');
    if (time) time.textContent = mmss(dur);
    if (m.voice.once && m.authorId !== S.me.id) window.dispatchEvent(new CustomEvent('accord:voice-done')); // (drawn again: "opened")
  };
  audio.play().catch(() => { toast(t('Could not play it.'), 'error'); stopPlaying(); });
}
/** a listen-once message: it becomes a player for its one listen */
export function openOnce(c, m, btn) {
  const el = document.createElement('div');
  el.className = 'vn';
  el.dataset.vn = m.id;
  el.innerHTML = `<button type="button" class="vn-play">${icon('play', 22)}</button><div class="vn-wave">${barsHTML(m.voice.wave)}</div><span class="vn-time">${mmss(m.voice.duration || 0)}</span><b class="vn-one">1</b>`;
  btn.replaceWith(el);
  playVoice(c, m, el);
}
