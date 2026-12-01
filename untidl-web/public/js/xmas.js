// Christmas mode: turned on for everyone by the founder (Admin Panel → Overview; server: D.settings.christmas, the
// "season" event and the ready payload). While on: the logo is the one with the Santa hat everywhere (icons.js 'logo',
// the tab's icon), and the sounds are bells (sfx.js XSYNTH: a Jingle Bells ringtone, chimes). Remembered on this device
// so the very first screen (connecting…) already has it.
const KEY = 'accord.xmas';
const ME = 'accord.xmasMe'; // (the founder's "only for me" preview: on here whatever everyone else has)
let everyone = false, mine = false;
try { everyone = localStorage.getItem(KEY) === '1'; mine = localStorage.getItem(ME) === '1'; } catch { /* private window */ }
const said = document.querySelector('meta[name="accord-xmas"]')?.content; // (the server, when it sent this page)
if (said === '1' || said === '0') everyone = said === '1';
let on = everyone || mine;
if (on) document.documentElement.classList.add('xmas');

export const isXmas = () => on;
export const isXmasForMe = () => mine;

function favicon() {
  for (const l of document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')) {
    if (!l.dataset.plain) l.dataset.plain = l.getAttribute('href');
    l.setAttribute('href', on ? '/img/xmas-logo-clear-180.png' : l.dataset.plain);
    if (on) l.setAttribute('type', 'image/png'); else if (/\.svg$/.test(l.dataset.plain)) l.setAttribute('type', 'image/svg+xml');
  }
}

/** turn it on or off here (from the server); the logos already drawn change too */
export function setXmas(v) {
  everyone = !!v;
  try { localStorage.setItem(KEY, everyone ? '1' : '0'); } catch { /* private window */ }
  apply(everyone || mine);
}
/** only on this device (the founder's preview); everyone else's stays as the main switch says */
export function setXmasForMe(v) {
  mine = !!v;
  try { localStorage.setItem(ME, mine ? '1' : '0'); } catch { /* private window */ }
  apply(everyone || mine);
}
function apply(v) {
  if (v === on) { favicon(); return; }
  on = v;
  document.documentElement.classList.toggle('xmas', on);
  favicon();
  import('./icons.js').then(({ icon }) => {
    for (const el of document.querySelectorAll('[data-logo]')) {
      const size = +el.getAttribute('width') || 24;
      const tmp = document.createElement('div');
      tmp.innerHTML = icon('logo', size, el.dataset.cls || '');
      el.replaceWith(tmp.firstElementChild);
    }
  });
}
if (on) favicon();
