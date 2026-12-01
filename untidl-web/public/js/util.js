import { icon } from './icons.js';
import { t, LOCALE } from './i18n.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export function h(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export const pad = (n) => String(n).padStart(2, '0');
export const shortTime = (ts) => {
  const d = new Date(+ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const sameDay = (a, b) => new Date(+a).toDateString() === new Date(+b).toDateString();
export function fmtTime(ts) {
  const d = new Date(+ts);
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return t('Today at {time}', { time: shortTime(ts) });
  if (sameDay(d, y)) return t('Yesterday at {time}', { time: shortTime(ts) });
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${shortTime(ts)}`;
}
export const dayLabel = (ts) => new Date(+ts).toLocaleDateString(LOCALE, { year: 'numeric', month: 'long', day: 'numeric' });
export const monthDay = (ts) => new Date(+ts).toLocaleDateString(LOCALE, { year: 'numeric', month: 'short', day: 'numeric' });

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => [...w][0])
    .join('')
    .slice(0, 4);
}

export const STATUS_LABEL = { online: 'Online', idle: 'Idle', dnd: 'Do Not Disturb', invisible: 'Invisible', offline: 'Offline' };

// Default avatars are real images (public/avatars/default-N.png), one per avatar colour.
export const DEFAULT_AVATAR_COLORS = ['#5865f2', '#757e8a', '#3ba55c', '#faa61a', '#ed4245', '#eb459e', '#9b59b6', '#1abc9c'];
/**
 * A copy of an uploaded picture the size it is shown (server/thumbs.js): a big GIF profile picture shown as a small
 * avatar no longer makes phones decode the whole GIF. `px` is the size on screen (CSS pixels); banners use 'banner'.
 * Pictures that are not uploads (default avatars, data: URLs while editing) come back as they are.
 */
/**
 * Put `html` in `el` only if it is different from what was put there last time. Live updates (someone's status,
 * someone joining voice, …) arrive many times a second; most of them don't change what a given part of the screen
 * shows, and rebuilding it anyway (the chat, the member list, the sidebar) is what made the app slow, mostly on phones
 * and in big calls. Returns true when it was rebuilt.
 */
export function setHTML(el, html) {
  if (!el || el._html === html) return false;
  el._html = html;
  el.innerHTML = html;
  return true;
}

export function sized(url, px) {
  const m = /^\/media\/([a-f0-9]{40}\.(?:png|jpg|gif|webp))$/.exec(url || '');
  if (!m) return url;
  if (px === 'banner') return `/media/s/b600/${m[1]}`;
  const need = px * Math.min(2, window.devicePixelRatio || 1);
  const size = [64, 96, 160, 256].find((s) => s >= need);
  return size ? `/media/s/${size}/${m[1]}` : url;
}
// a small copy that can't be loaded (e.g. the app was updated before the server was restarted): show the original
document.addEventListener('error', (e) => {
  const img = e.target;
  const m = img?.tagName === 'IMG' && /^\/media\/s\/[a-z0-9]+\/([a-f0-9]{40}\.(?:png|jpg|gif|webp))$/.exec(img.getAttribute('src') || '');
  if (m) img.src = '/media/' + m[1];
}, true);
// In voice (call tiles, the voice list) a moving profile picture stands still and only moves while that person is
// talking: avatar(…, { still: true }) marks it, and when it has loaded a still copy (a canvas) is laid over it; the
// CSS shows the moving one only inside something with the "speaking" class (see updateSpeaking in voiceui.js).
const MOVING = /\.(gif|webp)(\?|$)/i;
document.addEventListener('load', (e) => {
  const img = e.target;
  if (img?.tagName !== 'IMG' || !img.hasAttribute('data-still') || !MOVING.test(img.getAttribute('src') || '')) return;
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h) return;
  const side = Math.min(w, h, 320);
  let c = img.nextElementSibling;
  if (!c?.classList.contains('av-still')) { c = document.createElement('canvas'); c.className = 'av-still'; img.after(c); }
  c.width = c.height = side;
  const k = Math.min(w, h); // (cut to a square from the middle, like object-fit: cover)
  try { c.getContext('2d').drawImage(img, (w - k) / 2, (h - k) / 2, k, k, 0, 0, side, side); } catch { return c.remove(); }
  img.classList.add('frozen');
}, true);

export function avatarUrl(u) {
  if (u?.avatar) return u.avatar;
  const i = DEFAULT_AVATAR_COLORS.indexOf(String(u?.avatarColor || '').toLowerCase());
  return `/avatars/default-${i < 0 ? 0 : i}.png`;
}

// profile picture frames (the same list as FRAMES in server/index.js; drawn in app.css)
export const FRAMES = ['gold', 'rainbow', 'neon', 'fire', 'ice', 'galaxy', 'hearts', 'stars', 'sakura', 'cat', 'crown', 'halo', 'horns', 'headphones', 'emerald', 'rosegold', 'pixel', 'ocean', 'flowers', 'leaves', 'snow', 'butterflies', 'music', 'lightning', 'bubbles', 'moon', 'bunny', 'bow', 'partyhat', 'witchhat', 'santa', 'sprout', 'pride', 'trans', 'bi', 'lesbian', 'pan', 'nonbinary', 'ace', 'genderfluid', 'aro', 'aroace', 'agender', 'omni', 'gay', 'demiboy', 'demigirl', 'diamond', 'lava', 'aurora', 'sunset', 'void', 'roses', 'clovers', 'ghosts', 'wings', 'fox', 'thorns', 'polka', 'gothic', 'angel', 'greenstars', 'pixelcat', 'cherry', 'whiteflowers', 'pastel',
  'eclipse', 'nebula', 'phoenix', 'prism', 'frostfire', 'sapphire', 'amethyst', 'ruby', 'topaz', 'jade', 'obsidian', 'celestial', 'solstice', 'tidal', 'thunder', 'venom', 'bloodmoon', 'starlight', 'quasar', 'supernova', 'borealis', 'sakuranight', 'goldleaf', 'platinum', 'opal', 'abyss', 'inferno', 'glacier', 'cyber', 'synthwave', 'vaporwave', 'holo', 'plasma', 'ember', 'twilight', 'midnight', 'spectrum', 'mythic', 'divine', 'dragon', 'koi', 'lotus', 'orchid', 'candy', 'bubblegum', 'mint', 'lagoon', 'sandstorm', 'meteor', 'cosmos'];
/** the Legendary frames: drawn with their own layers (app.css .av-frame.lg) */
export const LEGENDARY_FRAMES = ['eclipse', 'nebula', 'phoenix', 'prism', 'frostfire', 'sapphire', 'amethyst', 'ruby', 'topaz', 'jade', 'obsidian', 'celestial', 'solstice', 'tidal', 'thunder', 'venom', 'bloodmoon', 'starlight', 'quasar', 'supernova', 'borealis', 'sakuranight', 'goldleaf', 'platinum', 'opal', 'abyss', 'inferno', 'glacier', 'cyber', 'synthwave', 'vaporwave', 'holo', 'plasma', 'ember', 'twilight', 'midnight', 'spectrum', 'mythic', 'divine', 'dragon', 'koi', 'lotus', 'orchid', 'candy', 'bubblegum', 'mint', 'lagoon', 'sandstorm', 'meteor', 'cosmos'];
// their names (t() translates them)
export const FRAME_NAMES = { gold: 'Gold', rainbow: 'Rainbow', neon: 'Neon', fire: 'Fire', ice: 'Ice', galaxy: 'Galaxy', hearts: 'Hearts', stars: 'Stars', sakura: 'Sakura', cat: 'Cat ears', crown: 'Crown', halo: 'Halo', horns: 'Horns', headphones: 'Headphones',
    emerald: 'Emerald', rosegold: 'Rose gold', pixel: 'Pixel', ocean: 'Ocean', flowers: 'Flowers', leaves: 'Laurel', snow: 'Snowflakes', butterflies: 'Butterflies', music: 'Music', lightning: 'Lightning', bubbles: 'Bubbles', moon: 'Moon', bunny: 'Bunny ears', bow: 'Bow', partyhat: 'Party hat', witchhat: 'Witch hat', santa: 'Santa hat', sprout: 'Sprout',
    pride: 'Pride', trans: 'Trans', demiboy: 'Demiboy', demigirl: 'Demigirl', bi: 'Bi', lesbian: 'Lesbian', pan: 'Pan', nonbinary: 'Non-binary', ace: 'Asexual', genderfluid: 'Genderfluid', aroace: 'Aroace', aro: 'Aromantic', agender: 'Agender', omni: 'Omnisexual', gay: 'MLM',
    diamond: 'Diamond', lava: 'Lava', aurora: 'Aurora', sunset: 'Sunset', void: 'Void', roses: 'Roses', clovers: 'Clovers', ghosts: 'Ghosts', wings: 'Wings', fox: 'Fox ears',
    thorns: 'Thorns', polka: 'Polka dots', gothic: 'Gothic', angel: 'Angel', greenstars: 'Green stars', pixelcat: 'Pixel cat', cherry: 'Cherry blossom', whiteflowers: 'White flowers', pastel: 'Pastel',
    eclipse: "Eclipse", nebula: "Nebula", phoenix: "Phoenix", prism: "Prism", frostfire: "Frostfire", sapphire: "Royal Sapphire", amethyst: "Amethyst", ruby: "Ruby", topaz: "Imperial Topaz", jade: "Jade Dynasty", obsidian: "Obsidian", celestial: "Celestial", solstice: "Solstice", tidal: "Tidal", thunder: "Thunderstrike", venom: "Venom", bloodmoon: "Blood Moon", starlight: "Starlight", quasar: "Quasar", supernova: "Supernova", borealis: "Borealis", sakuranight: "Sakura Night", goldleaf: "Gold Leaf", platinum: "Platinum", opal: "Opal", abyss: "Abyss", inferno: "Inferno", glacier: "Glacier", cyber: "Cyberpunk", synthwave: "Synthwave", vaporwave: "Vaporwave", holo: "Hologram", plasma: "Plasma", ember: "Ember", twilight: "Twilight", midnight: "Midnight", spectrum: "Spectrum", mythic: "Mythic", divine: "Divine", dragon: "Dragon Scale", koi: "Koi Pond", lotus: "Lotus", orchid: "Orchid", candy: "Candy Crush", bubblegum: "Bubblegum", mint: "Mint Frost", lagoon: "Lagoon", sandstorm: "Sandstorm", meteor: "Meteor", cosmos: "Cosmos" };
// the frames that come with Tide Plus and Tide Pro (the server checks; this only marks them in the picker)
export const PREMIUM_FRAMES = ['rainbow', 'neon', 'fire', 'galaxy', 'ocean', 'crown', 'halo', 'lightning', 'diamond', 'lava', 'aurora', 'void', 'wings', ...LEGENDARY_FRAMES];
const MEDIA_RE = /^\/media\/[a-f0-9]{40}\.(png|gif|webp|jpg)$/;
const frameHTML = (u, size) => {
  if (!u?.frame || size < 28) return '';
  if (u.frame === 'custom' || u.frame.startsWith('x:')) { // their own picture (Tide Pro) or a frame staff shared, sized and moved
    if (!MEDIA_RE.test(u.frameImg || '')) return '';
    const f = u.frameFit || {};
    return `<span class="av-frame f-custom" style="background-image:url('${u.frameImg}');--fs:${+f.s || 1.4};--fx:${+f.x || 0};--fy:${+f.y || 0}"></span>`;
  }
  return FRAMES.includes(u.frame) ? `<span class="av-frame f-${u.frame}${LEGENDARY_FRAMES.includes(u.frame) ? ' lg' : ''}${size <= 48 ? ' sm' : ''}"></span>` : ''; // (sm: lighter pictures for small avatars)
};
export function avatar(u, size = 32, { status = false, speak = false, cls = '', frame = true, still = false } = {}) {
  const st = u?.status || 'offline';
  const inner = `<img src="${esc(sized(avatarUrl(u), size))}" alt="" draggable="false"${still ? ' data-still' : ''}>`;
  return `<div class="avatar ${cls}" style="--s:${size}px" ${speak ? `data-speak="${esc(u.id)}"` : ''}>${inner}${frame ? frameHTML(u, size) : ''}${
    status ? `<span class="status s-${st}" title="${STATUS_LABEL[st] || ''}"></span>` : ''
  }</div>`;
}

export function statusDot(st) {
  return `<span class="status inline s-${st}"></span>`;
}

// Resize an image file to a data URL. GIFs under the limit keep their animation.
// `gifSquare`: keep a small GIF as it is (animated) even where a square picture is wanted (a profile picture:
// it is shown cropped to a circle anyway).
// Photos from phones: some galleries hand over a picture with no type ("") and many phones save HEIC (iPhones,
// newer Samsungs), which most browsers can't open. A picture is known by its type or its name, and a HEIC is turned
// into a JPEG here first (public/vendor/heic2any.min.js, MIT, loaded only when someone picks one).
const IMAGE_NAME = /\.(jpe?g|jfif|png|gif|webp|bmp|heic|heif|avif)$/i;
export const isImageFile = (f) => !!f && (f.type.startsWith('image/') || (!f.type && IMAGE_NAME.test(f.name || '')));
const isHeic = (f) => /^image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '');
let heicLib = null;
const loadHeic = () => (heicLib ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = '/vendor/heic2any.min.js';
  s.onload = () => (window.heic2any ? ok(window.heic2any) : no(new Error('heic2any')));
  s.onerror = () => { heicLib = null; no(new Error('heic2any')); };
  document.head.append(s);
}));
/** a picture the browser can open: HEIC becomes a JPEG; one with no type gets the type its name says */
export async function readableImage(file) {
  if (!isImageFile(file)) return file;
  const base = (file.name || 'photo').replace(/\.[^.]+$/, '');
  if (isHeic(file)) {
    toast(t('Preparing your photo…')); // (a few seconds on a phone)
    try {
      const out = await (await loadHeic())({ blob: file, toType: 'image/jpeg', quality: 0.9 });
      return new File([Array.isArray(out) ? out[0] : out], base + '.jpg', { type: 'image/jpeg' });
    } catch { return file; } // (not really a HEIC, or broken: the usual reading says so)
  }
  if (file.type) return file;
  const ext = (file.name.match(/\.([a-z]+)$/i)?.[1] || 'jpeg').toLowerCase();
  const type = { jpg: 'image/jpeg', jfif: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif' }[ext] || 'image/jpeg';
  return new File([file], file.name, { type });
}

export async function readImage(file, max = 1280, opts = {}) {
  file = await readableImage(file);
  return readImageNow(file, max, opts);
}
function readImageNow(file, max = 1280, { square = false, quality = 0.86, keepGifUnder = 2.5e6, gifSquare = false } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Not an image'));
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not read image'));
      img.onload = () => {
        if (file.type === 'image/gif' && file.size <= keepGifUnder && (!square || gifSquare)) {
          return resolve({ url: reader.result, w: img.width, h: img.height, name: file.name });
        }
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (square) {
          const m = Math.min(sw, sh);
          sx = (sw - m) / 2;
          sy = (sh - m) / 2;
          sw = sh = m;
        }
        const scale = Math.min(1, max / Math.max(sw, sh));
        const w = Math.round(sw * scale), hh = Math.round(sh * scale);
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = hh;
        cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, hh);
        // WebP is ~30% smaller than JPEG and keeps transparency; browsers that can't encode it
        // return a PNG instead, so fall back to JPEG (or PNG for small transparent images).
        let url = cv.toDataURL('image/webp', quality - 0.04);
        if (!url.startsWith('data:image/webp')) {
          const png = file.type === 'image/png' && w * hh < 600 * 600;
          url = cv.toDataURL(png ? 'image/png' : 'image/jpeg', quality);
        }
        resolve({ url, w, h: hh, name: file.name.replace(/\.\w+$/, '') + (url.startsWith('data:image/webp') ? '.webp' : url.startsWith('data:image/png') ? '.png' : '.jpg') });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Ask for a file. With `crop` ({ aspect, round, title }; {} = any shape) a single picked photo first goes through
 * the crop window (crop.js) and what comes back is the cut-out part; [] if the person cancels there.
 */
export function pickFile(accept = 'image/*', multiple = false, crop = null) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.multiple = multiple;
    inp.onchange = async () => {
      // (pictures from phones: HEIC becomes a JPEG, a picture with no type gets one; see readableImage)
      const files = await Promise.all([...inp.files].map((f) => (isImageFile(f) ? readableImage(f) : f)));
      if (!crop || files.length !== 1 || !files[0].type.startsWith('image/')) return resolve(files);
      const cut = await (await import('./crop.js')).cropImage(files[0], crop);
      resolve(cut ? [cut] : []);
    };
    inp.click();
  });
}

/**
 * A tap felt in the hand: the phone app plays a real haptic ('light' | 'medium' | 'heavy' | 'select' | 'success' |
 * 'warning' | 'error'). Elsewhere (and in app builds from before haptics) only a short vibration, if `ms` is given.
 */
export function haptic(kind = 'light', ms = 0) {
  if (window.accordMobile?.haptics) return void window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'haptic', kind }));
  if (ms) navigator.vibrate?.(ms);
}

export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard');
  } catch {
    toast('Could not copy', 'error');
  }
}

// ---------------------------------------------------------------- prefs

const PREF_KEY = 'accord.prefs';
export const prefs = Object.assign(
  {
    muted: false, deafened: false, inputId: '', outputId: '', videoId: '',
    noiseSuppression: true, echoCancellation: true, autoGain: true,
    overlay: true, overlayPos: 'top-left', overlayCalls: true,
    sounds: true, soundVolume: 80, hideIp: true, notifications: true, volumes: {}, inputSensitivity: 12, callHeight: 380,
  },
  (() => {
    try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; }
  })()
);
// (the sound panel's slider wrote 0 to 1 here for a while, which made the app's own sounds silent)
if (prefs.soundVolume > 0 && prefs.soundVolume <= 1) prefs.soundVolume = 80;
export function savePrefs() {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch {}
}

export function lsGet(k, def) {
  try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; }
}
export function lsSet(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
}

// ---------------------------------------------------------------- toast

// What needs a tier or a boost level opens the page to get it, instead of a small warning. (By the words: the server's errors,
// here and in the phone app's lib/gate.js, so a new client works with any server.) Not in the phone app's hidden page.
const NEEDS_TIER = [
  'Custom frames come with Tide Pro.', 'This frame comes with Tide Plus and Tide Pro.', 'This frame comes with Tide Basic, Tide Plus and Tide Pro.', 'This frame comes with Tide Pro.',
  'Profile slots 6-10 come with Tide.', 'The Bot Builder is for Tide Pro supporters.', 'Your tier does not include this.', 'Boosts come with Tide Basic, Tide Plus and Tide Pro, or can be bought on their own.',
  'Server profiles are for Tide Plus and Tide Pro supporters (or everyone in a boost level 3 server).', "A server's sounds work in its own voice channels. With Tide Pro they work anywhere.",
];
const NEEDS_BOOST = [
  'The server pet comes with boost level 1.', 'Server clips come with boost level 1.', 'Role icons come with boost level 2.', 'A custom invite link comes with boost level 2.',
  'Stage channels come with boost level 2.', 'Voice channel limits come with boost level 2.', 'OmTidl rooms come with boost level 2, for the members of that server.',
];
const OWN_LIMIT = /^(You can have up to \d+ (stickers|sounds)\.|En fazla \d+ (çıkartman|sesin) olabilir\.)$/;
const isOneOf = (list, msg) => list.some((x) => x === msg || t(x) === msg);
function openWhatItNeeds(msg) {
  if (window.ReactNativeWebView) return false;
  const me = import('./state.js').then((m) => m.S);
  const closeAll = async () => { const ui = await import('./ui.js'); while (ui.closeTop()); };
  if (isOneOf(NEEDS_BOOST, msg)) {
    me.then(async (S) => {
      const sid = S.view.guild === '@me' ? null : S.view.guild;
      if (!sid) return showToast(msg, 'error');
      await closeAll();
      (await import('./serversettings.js')).openServerSettings(sid, 'boost');
    });
    return true;
  }
  if (!isOneOf(NEEDS_TIER, msg) && !OWN_LIMIT.test(msg)) return false;
  me.then(async (S) => {
    if (OWN_LIMIT.test(msg) && S.me?.sub?.tier >= 3) return showToast(msg, 'error'); // (nothing higher to buy)
    await closeAll();
    (await import('./app.js')).openSubTab();
  });
  return true;
}

export function toast(msg, type = 'info') {
  if (type !== 'error' || !openWhatItNeeds(msg)) showToast(msg, type);
}
function showToast(msg, type) {
  let wrap = $('#toasts');
  if (!wrap) {
    wrap = h('<div id="toasts"></div>');
    document.body.append(wrap);
  }
  const el = h(`<div class="toast ${type}">${esc(t(msg))}</div>`);
  wrap.append(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3600);
}

export { sfx, loopSfx } from './sfx.js';
