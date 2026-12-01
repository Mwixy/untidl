// UnReads on the phone, native (app/ureads/*, app/ur*.js): the same server as the web app's (server/unreads.js,
// public/js/unreads.js), its own plain look, light or dark with the phone. Here: the colours, the reads kept by id (so a
// like shows everywhere at once), and the little helpers the screens share.
import { useColorScheme } from 'react-native';
import { useSyncExternalStore } from 'react';
import { router } from 'expo-router';
import { req } from './data';
import { t } from './i18n';

const DARK = { bg: '#101010', card: '#181818', bg2: '#1e1e1e', text: '#f3f5f7', muted: '#777777', line: '#2d2d2d', dark: '#f3f5f7', darkText: '#000000', like: '#ff3040', blue: '#0095f6' };
const LIGHT = { bg: '#ffffff', card: '#ffffff', bg2: '#f2f2f2', text: '#000000', muted: '#999999', line: '#e3e3e3', dark: '#000000', darkText: '#ffffff', like: '#ff3040', blue: '#0095f6' };
export const useUR = () => (useColorScheme() === 'light' ? LIGHT : DARK);

// ---- reads by id: one object each; screens draw again when one changes
const posts = new Map();
let version = 0;
const subs = new Set();
const bump = () => { version++; subs.forEach((f) => f()); };
export const usePosts = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
/** keep what the server sent (and give back the kept one) */
export function keep(p) {
  if (!p?.id) return p;
  const was = posts.get(p.id);
  const x = was ? Object.assign(was, p) : p;
  posts.set(p.id, x);
  if (p.quote?.id && !p.quote.gone && !p.quote.more) keep(p.quote);
  return x;
}
export const postById = (id) => posts.get(id);
export function change(id, patch) {
  const p = posts.get(id);
  if (!p) return;
  Object.assign(p, patch);
  bump();
}

// ---- me (joined or not, unread activity)
export const UR = { me: null };
export async function loadMe() {
  const r = await Promise.race([req('reads:me'), new Promise((ok) => setTimeout(() => ok({ error: 'late' }), 8000))]);
  if (!r.error) { UR.me = r; bump(); }
  return r;
}

// ---- actions
export async function like(p) {
  const on = !p.liked;
  change(p.id, { liked: on, likes: (p.likes || 0) + (on ? 1 : -1) });
  const r = await req('reads:like', { id: p.id, on });
  change(p.id, r.error ? { liked: !on, likes: (p.likes || 0) + (on ? -1 : 1) } : r);
  return r;
}
export async function repost(p) {
  const r = await req('reads:repost', { id: p.id, on: !p.reposted });
  if (!r.error) change(p.id, r);
  return r;
}

// ---- words
export function ago(ts) {
  const s = Math.max(1, (Date.now() - ts) / 1000);
  if (s < 60) return t('{n}s', { n: Math.floor(s) });
  if (s < 3600) return t('{n}m', { n: Math.floor(s / 60) });
  if (s < 86400) return t('{n}h', { n: Math.floor(s / 3600) });
  if (s < 7 * 86400) return t('{n}d', { n: Math.floor(s / 86400) });
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
export const num = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n || 0));

/** out of UnReads: back where it was opened from */
// (back to the chats, as leaving Sosyal: going back to the UnReads tab would just open UnReads again)
export const leaveUnreads = () => { try { router.dismissTo('/chats'); } catch { if (router.canGoBack()) router.back(); else router.replace('/chats'); } };
