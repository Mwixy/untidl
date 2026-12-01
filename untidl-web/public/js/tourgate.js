// Pop-ups that open by themselves (announcements, notices from the team, awards, the two-factor reminder, the desktop
// update, the notification permission question) wait while the welcome tour is on, or about to start for a new
// account, and come one after another once it is over (onboarding.js).
//   if (waitForTour('announcements', () => announcementsPopup())) return;
import { S } from './state.js';
import { lsGet } from './util.js';

let running = false;
let firstLook = 0;
const waiting = new Map(); // key -> fn (each pop-up waits once)

/** a new account that hasn't seen the tour on this device: it is about to start (gives up after a minute) */
function due() {
  if (!S.me || lsGet('accord.tour.' + S.me.id, false) || Date.now() - (S.me.createdAt || 0) > 3 * 86400e3) return false;
  firstLook ||= Date.now();
  return Date.now() - firstLook < 60e3;
}
export const tourBusy = () => running || due();

/** true when `fn` was put off until the tour is over (the caller stops there) */
export function waitForTour(key, fn) {
  if (!tourBusy()) return false;
  waiting.set(key, fn);
  if (!running) setTimeout(() => { if (!tourBusy()) release(); }, 61e3); // (the tour never started: don't keep them forever)
  return true;
}

export function tourStarted() { running = true; }
export function tourEnded() {
  running = false;
  release();
}
function release() {
  const list = [...waiting.values()];
  waiting.clear();
  list.forEach((fn, i) => setTimeout(fn, 700 + i * 500)); // (each also waits for the one before it to be closed)
}
