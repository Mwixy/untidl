// User-configurable keybinds. Combos are stored as "Ctrl+Shift+M", "F5", "Alt+ArrowUp"…
import { prefs, savePrefs } from './util.js';

export const ACTIONS = [
  { id: 'accept', label: 'Accept incoming call', def: 'F5', global: true },
  { id: 'decline', label: 'Decline incoming call', def: 'F6', global: true },
  { id: 'mute', label: 'Toggle mute', def: 'Ctrl+Shift+M', global: true },
  { id: 'deafen', label: 'Toggle deafen', def: 'Ctrl+Shift+D', global: true },
  { id: 'bubble', label: 'Say something in voice (chat bubble)', def: 'Ctrl+Shift+B', global: true },
  { id: 'quickSwitcher', label: 'Quick switcher', def: 'Ctrl+K' },
  { id: 'prevChannel', label: 'Previous channel', def: 'Alt+ArrowUp' },
  { id: 'nextChannel', label: 'Next channel', def: 'Alt+ArrowDown' },
];
const byId = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

/** Current combo for an action ('' = unset). */
export function getBind(id) {
  const v = prefs.keybinds?.[id];
  return v === undefined ? byId[id]?.def || '' : v;
}
export function setBind(id, combo) {
  prefs.keybinds = { ...(prefs.keybinds || {}), [id]: combo };
  savePrefs();
  syncNative();
  window.dispatchEvent(new Event('accord:keybinds'));
}
export function resetBinds() {
  prefs.keybinds = {};
  savePrefs();
  syncNative();
  window.dispatchEvent(new Event('accord:keybinds'));
}
export function actionUsing(combo, except) {
  return combo ? ACTIONS.find((a) => a.id !== except && getBind(a.id) === combo) : null;
}

const MODS = ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Fn'];
/** Normalized combo from a keydown event, or null for a lone modifier. */
export function comboFromEvent(e) {
  if (MODS.includes(e.key)) return null;
  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (key.length === 1) key = key.toUpperCase();
  // with Shift/Alt held, e.key can be a symbol; fall back to the physical key for letters/digits
  if (/^Key[A-Z]$/.test(e.code) && (e.altKey || e.ctrlKey || e.metaKey)) key = e.code.slice(3);
  if (/^Digit\d$/.test(e.code) && (e.shiftKey || e.altKey)) key = e.code.slice(5);
  const parts = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');
  parts.push(key);
  return parts.join('+');
}
export const matches = (e, id) => {
  const b = getBind(id);
  return !!b && comboFromEvent(e) === b;
};

const PRETTY = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Meta: 'Win' };
export function display(combo) {
  if (!combo) return '';
  return combo.split('+').map((k) => PRETTY[k] || k).join(' + ');
}

// Electron accelerator syntax
const ACCEL = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Meta: 'Super', Escape: 'Esc', Ctrl: 'Control' };
export function toAccelerator(combo) {
  return combo ? combo.split('+').map((k) => ACCEL[k] || k).join('+') : '';
}

export function syncNative(suspended = false) {
  const native = window.accordNative;
  if (!native?.setKeybinds) return;
  const binds = {};
  if (!suspended) for (const a of ACTIONS.filter((x) => x.global)) binds[a.id] = toAccelerator(getBind(a.id));
  native.setKeybinds(binds);
}

// Shortcuts the desktop app couldn't grab globally (another app already uses them).
export const failed = new Set();
window.accordNative?.onKeybindsFailed?.((ids) => {
  const before = [...failed].join();
  failed.clear();
  ids.forEach((id) => failed.add(id));
  if (ids.length && ids.join() !== before) window.dispatchEvent(new Event('accord:keybinds-failed'));
  window.dispatchEvent(new Event('accord:keybinds'));
});
