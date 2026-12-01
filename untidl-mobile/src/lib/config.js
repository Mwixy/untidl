// Where UnTidl is, the colours of the app (the same as the web app's dark theme), and small helpers.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

export const SERVER = (Constants.expoConfig?.extra?.serverUrl || 'https://untidl.com').replace(/\/$/, '');
export const IOS = Platform.OS === 'ios';
// the language and colors chosen in the web app's Settings (components/WebHost.js keeps them: 'untidl.prefs')
let saved = {};
try { saved = JSON.parse(SecureStore.getItem('untidl.prefs') || '{}') || {}; } catch { saved = {}; }
export const PREFS = saved;
// English only (server/lockdown.js englishOnly): the founder's switch. false = Turkish comes back
const ENGLISH_ONLY = true;
export const LANG = ENGLISH_ONLY ? 'en' : saved.lang === 'tr' || saved.lang === 'en' ? saved.lang : /^tr/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? 'tr' : 'en';
export const VERSION = Constants.expoConfig?.version || '';

// the web app's default theme, "Graphite Olive" (public/css/app.css :root), or the one picked in its Settings
const th = saved.theme || {};
const hex = (k, d) => (/^#[0-9a-f]{6}$/i.test(th[k] || '') ? th[k] : d);
const rgba = (h, a) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')}, ${a})`;
export const C = {
  bg: hex('bg-3', '#161718'),      // screens
  bg2: hex('bg-2', '#1e1f21'),     // cards, sheets
  bg1: hex('bg-1', '#25272a'),     // inputs, rows
  line: rgba(hex('tint', '#c9cfbc'), 0.1),
  text: hex('text', '#dfe3d6'),
  strong: hex('text-strong', '#f3f5ee'),
  muted: hex('muted', '#9ca191'),
  faint: hex('faint', '#80857a'),
  brand: hex('brand', '#87a330'),
  onBrand: hex('on-brand', '#17210a'),
  mine: hex('green-btn', '#5f7f1f'), // my chat bubbles
  red: hex('red', '#f23f43'),
  green: hex('green', '#a1c349'),
  yellow: hex('yellow', '#f0b232'),
};
// (a light theme from Settings, e.g. Automatic on a phone in light mode: the native iOS lists, the keyboard and the
// headers go light with it, instead of dark lists with the light theme's dark-grey words on them)
export const LIGHT = (() => { const h = C.bg.replace('#', ''); if (h.length !== 6) return false; const [r, g, b] = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 160; })();
C.scheme = LIGHT ? 'light' : 'dark';


/** a path from the server ("/media/…") as a full address; data: and http(s): ones as they are */
export const url = (p) => (!p ? null : /^(https?:|data:|file:)/.test(p) ? p : SERVER + (p.startsWith('/') ? p : '/' + p));

/**
 * A tab's title on Android: big and bold, as iPhone's large titles (Android's navigation bar can't make them shrink
 * as the list scrolls, so it stays big). Nothing on iPhone, which has the real ones.
 */
export const BIG_TITLE = Platform.OS === 'android' ? { headerTitleStyle: { fontSize: 27, fontFamily: 'Inter-800', color: C.strong }, headerTitleAlign: 'left' } : {};
