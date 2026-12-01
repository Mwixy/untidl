// Study Mode (client): the shared Pomodoro panel in study voice channels, the start/settings
// dialog, and auto-mute during study time (people can still unmute themselves).
import { S, on as onState } from './state.js';
import { req } from './net.js';
import { esc, toast, prefs, savePrefs, sfx } from './util.js';
import { icon } from './icons.js';
import { modal } from './ui.js';
import { t } from './i18n.js';
import { rtc } from './rtc.js';

S.study = {}; // channelId -> session
export const PRESETS = [[25, 5], [30, 10], [45, 15], [50, 10]];
const pad = (n) => String(n).padStart(2, '0');
const left = (s) => Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000));
const clock = (sec) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;

// ---------------------------------------------------------------- auto-mute
let autoMuted = false; // we muted the mic for study time (so we only unmute what we muted)
function applyAutoMute(cid) {
  const s = S.study[cid];
  if (rtc.channelId !== cid) return;
  const shouldMute = !!(s && s.autoMute && s.phase === 'work');
  if (shouldMute && !prefs.muted && !autoMuted) {
    prefs.muted = true;
    autoMuted = true;
    rtc.applyMute();
    rtc.sendState();
  } else if (!shouldMute && autoMuted) {
    if (prefs.muted) { prefs.muted = false; rtc.applyMute(); rtc.sendState(); }
    autoMuted = false;
  }
  savePrefs();
}

/** Socket 'study': a session started, changed phase, or ended. */
export function onStudy({ channelId, session }) {
  const prev = S.study[channelId];
  if (session) S.study[channelId] = session;
  else delete S.study[channelId];
  if (rtc.channelId === channelId && prev && session && prev.phase !== session.phase) sfx(session.phase === 'break' ? 'studyBreak' : 'studyWork');
  applyAutoMute(channelId);
}
export function setStudyState(map) {
  S.study = map || {};
}

// first person in an empty study room is asked to start a session
let lastRoom = null;
onState('rtc', () => {
  if (rtc.channelId === lastRoom) return;
  if (lastRoom && autoMuted) { prefs.muted = false; autoMuted = false; savePrefs(); }
  lastRoom = rtc.channelId;
  const c = S.channels[rtc.channelId];
  if (c?.study && !S.study[c.id]) setTimeout(() => { if (rtc.channelId === c.id && !S.study[c.id]) openStudySetup(c.id); }, 600);
  else if (c?.study) applyAutoMute(c.id);
});

// ---------------------------------------------------------------- dialog
export function openStudySetup(cid, existing) {
  const s = existing || S.study[cid];
  const cur = s ? [s.work, s.brk] : [25, 5];
  const isPreset = PRESETS.some(([w, b]) => w === cur[0] && b === cur[1]);
  modal({
    title: s ? 'Study Session Settings' : 'Start a Study Session',
    desc: t('Everyone in this room shares the same timer.'),
    submit: s ? 'Save' : 'Start',
    cls: 'study-modal',
    body: `<label class="field-label">${t('Study / break (minutes)')}</label>
      <div class="study-presets">${PRESETS.map(([w, b]) => `<label class="study-preset"><input type="radio" name="preset" value="${w}:${b}" ${w === cur[0] && b === cur[1] ? 'checked' : ''}><span><b>${w}:${b}</b><small>${t('{w} min study, {b} min break', { w, b })}</small></span></label>`).join('')}
        <label class="study-preset"><input type="radio" name="preset" value="custom" ${isPreset ? '' : 'checked'}><span><b>${t('Custom')}</b><small class="study-custom"><input class="input" type="number" name="work" min="1" max="180" value="${cur[0]}" data-tip="${t('Study (minutes)')}"> : <input class="input" type="number" name="brk" min="1" max="60" value="${cur[1]}" data-tip="${t('Break (minutes)')}"></small></span></label></div>
      <label class="toggle-row"><div><div class="tr-label">${t('Auto-mute during study time')}</div><div class="tr-desc">${t('Everyone is muted when study time starts and unmuted for the break. People can still unmute themselves.')}</div></div><input type="checkbox" name="autoMute" ${s?.autoMute ?? true ? 'checked' : ''}><span class="switch"></span></label>`,
    onOpen: (f) => {
      // typing in the custom boxes picks "Custom"
      for (const n of [f.work, f.brk]) n.addEventListener('focus', () => { f.querySelector('input[value=custom]').checked = true; });
    },
    onSubmit: async (f) => {
      const [work, brk] = f.preset.value === 'custom' ? [+f.work.value, +f.brk.value] : f.preset.value.split(':').map(Number);
      if (!(work >= 1 && work <= 180 && brk >= 1 && brk <= 60)) return { error: t('Study time can be 1-180 minutes and break time 1-60 minutes.') };
      const r = await req(s ? 'study:update' : 'study:start', { channelId: cid, work, brk, autoMute: f.autoMute.checked });
      if (r.error) return r;
    },
  });
}

// ---------------------------------------------------------------- panel in the voice stage
export function studyPanelHTML(c) {
  if (!c?.study) return '';
  const s = S.study[c.id];
  const joined = rtc.channelId === c.id;
  if (!s) {
    return `<div class="study-panel idle">${icon('book', 22)}<div class="sp-text"><b>${t('Study Room')}</b><span>${joined ? t('No session yet. Start one to share a Pomodoro timer with everyone here.') : t('Join to start a shared Pomodoro timer.')}</span></div>
      ${joined ? `<button class="btn btn-brand btn-sm" data-study="start">${t('Start Session')}</button>` : ''}</div>`;
  }
  const total = (s.phase === 'work' ? s.work : s.brk) * 60;
  const pct = Math.min(100, Math.max(0, (1 - left(s) / total) * 100));
  return `<div class="study-panel ${s.phase}" data-study-cid="${c.id}">
    <div class="sp-phase">${icon(s.phase === 'work' ? 'book' : 'star', 18)} ${s.phase === 'work' ? t('Study time') : t('Break time')} <small>${t('Round {n}', { n: s.round })} · ${s.work}:${s.brk}</small></div>
    <div class="sp-clock" data-study-clock>${clock(left(s))}</div>
    <div class="sp-bar"><i data-study-bar style="width:${pct}%"></i></div>
    <div class="sp-row">
      <span class="sp-chip ${s.autoMute ? 'on' : ''}">${icon(s.autoMute ? 'micOff' : 'mic', 14)} ${s.autoMute ? t('Auto-mute on') : t('Auto-mute off')}</span>
      ${joined ? `<span class="grow"></span><button class="btn btn-grey btn-sm" data-study="skip">${s.phase === 'work' ? t('Start Break') : t('Back to Studying')}</button>
        <button class="btn btn-grey btn-sm icon-only" data-study="settings" data-tip="${t('Settings')}">${icon('settings', 16)}</button>
        <button class="btn btn-grey btn-sm icon-only" data-study="stop" data-tip="${t('End Session')}">${icon('close', 16)}</button>` : ''}
    </div>
  </div>`;
}
export async function onStudyClick(e, cid) {
  const act = e.target.closest('[data-study]')?.dataset.study;
  if (!act) return false;
  if (act === 'start' || act === 'settings') openStudySetup(cid);
  else {
    const r = await req(act === 'skip' ? 'study:skip' : 'study:stop', { channelId: cid });
    if (r.error) toast(r.error, 'error');
  }
  return true;
}

/** Small timer next to study channels in the sidebar. */
export function studyBadgeHTML(c) {
  const s = c?.study && S.study[c.id];
  if (!s) return '';
  return `<span class="ch-study ${s.phase}" data-study-mini="${c.id}">${clock(left(s))}</span>`;
}

// tick every second (only touches the timer text)
setInterval(() => {
  for (const el of document.querySelectorAll('[data-study-clock]')) {
    const s = S.study[el.closest('[data-study-cid]')?.dataset.studyCid];
    if (!s) continue;
    el.textContent = clock(left(s));
    const bar = el.parentElement.querySelector('[data-study-bar]');
    if (bar) bar.style.width = Math.min(100, (1 - left(s) / ((s.phase === 'work' ? s.work : s.brk) * 60)) * 100) + '%';
  }
  for (const el of document.querySelectorAll('[data-study-mini]')) {
    const s = S.study[el.dataset.studyMini];
    if (s) el.textContent = clock(left(s));
  }
}, 1000);
