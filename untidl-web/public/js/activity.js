// "Currently playing": the desktop app notices a running game and shows it on your profile.
// Privacy: the list of running programs stays on this computer. It's matched here against known games
// (the built-in list below + the ones you added yourself) and only the matched game's NAME goes to the server.
// Turn it off in Settings -> Game Activity.
import { S } from './state.js';
import { req, socket } from './net.js';
import { esc, prefs, savePrefs } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

const native = window.accordNative;
export const canDetect = !!native?.gameDetect;

// program name (lowercase) -> game
const KNOWN = {
  'valorant-win64-shipping.exe': 'VALORANT', 'league of legends.exe': 'League of Legends', 'cs2.exe': 'Counter-Strike 2',
  'robloxplayerbeta.exe': 'Roblox', 'minecraft.windows.exe': 'Minecraft', 'fortniteclient-win64-shipping.exe': 'Fortnite',
  'gta5.exe': 'Grand Theft Auto V', 'gta5_enhanced.exe': 'Grand Theft Auto V', 'rocketleague.exe': 'Rocket League',
  'r5apex.exe': 'Apex Legends', 'r5apex_dx12.exe': 'Apex Legends', 'overwatch.exe': 'Overwatch 2', 'dota2.exe': 'Dota 2',
  'eldenring.exe': 'Elden Ring', 'rainbowsix.exe': "Tom Clancy's Rainbow Six Siege", 'tslgame.exe': 'PUBG: Battlegrounds',
  'among us.exe': 'Among Us', 'eurotrucks2.exe': 'Euro Truck Simulator 2', 'terraria.exe': 'Terraria', 'stardew valley.exe': 'Stardew Valley',
  'geometrydash.exe': 'Geometry Dash', 'brawlhalla.exe': 'Brawlhalla', 'fallguys_client_game.exe': 'Fall Guys',
  'marvel-win64-shipping.exe': 'Marvel Rivals', 'genshinimpact.exe': 'Genshin Impact', 'starrail.exe': 'Honkai: Star Rail',
  'zenlesszonezero.exe': 'Zenless Zone Zero', 'deadbydaylight-win64-shipping.exe': 'Dead by Daylight', 'rustclient.exe': 'Rust',
  'destiny2.exe': 'Destiny 2', 'cod.exe': 'Call of Duty', 'lethal company.exe': 'Lethal Company', 'phasmophobia.exe': 'Phasmophobia',
  'rdr2.exe': 'Red Dead Redemption 2', 'cyberpunk2077.exe': 'Cyberpunk 2077', 'witcher3.exe': 'The Witcher 3: Wild Hunt',
  'hollow knight.exe': 'Hollow Knight', 'hollow knight silksong.exe': 'Hollow Knight: Silksong', 'subnautica.exe': 'Subnautica',
  'osu!.exe': 'osu!', 'zula.exe': 'Zula', 'efootball.exe': 'eFootball', 'fc25.exe': 'EA Sports FC 25', 'fc26.exe': 'EA Sports FC 26',
  'hoi4.exe': 'Hearts of Iron IV', 'eu4.exe': 'Europa Universalis IV', 'ck3.exe': 'Crusader Kings III', 'stellaris.exe': 'Stellaris',
  'factorio.exe': 'Factorio', 'palworld-win64-shipping.exe': 'Palworld', 'helldivers2.exe': 'Helldivers 2',
  'bg3.exe': "Baldur's Gate 3", 'bg3_dx11.exe': "Baldur's Gate 3", 'peak.exe': 'PEAK', 'repo.exe': 'R.E.P.O.',
  'content warning.exe': 'Content Warning', 'rainbowsix_dx11.exe': "Tom Clancy's Rainbow Six Siege", 'fifa23.exe': 'FIFA 23',
  'thefinals.exe': 'THE FINALS', 'discovery.exe': 'THE FINALS', 'warframe.x64.exe': 'Warframe', 'pathofexile.exe': 'Path of Exile',
  'rimworldwin64.exe': 'RimWorld', 'valheim.exe': 'Valheim', 'forzahorizon5.exe': 'Forza Horizon 5', 'sekiro.exe': 'Sekiro: Shadows Die Twice',
};

/** Games you added yourself: { 'program.exe': 'Game name' } */
export const customGames = () => prefs.customGames || {};
export function addCustomGame(exe, name) {
  (prefs.customGames ||= {})[String(exe).toLowerCase()] = String(name).trim().slice(0, 40);
  savePrefs();
  check();
}
export function removeCustomGame(exe) {
  delete (prefs.customGames || {})[exe];
  savePrefs();
  check();
}
export const detectOn = () => prefs.gameActivity !== false; // on unless turned off

let current = null; // the game we last told the server about
let lastSocket = null;
export const detectedGame = () => current;

async function check() {
  if (!canDetect || !S.me || !socket?.connected) return;
  let game = null;
  if (detectOn() && S.me.status !== 'invisible') {
    const running = new Set(await native.runningApps().catch(() => []));
    const custom = customGames();
    const exe = Object.keys(custom).find((e) => running.has(e)) || Object.keys(KNOWN).find((e) => running.has(e));
    game = exe ? custom[exe] || KNOWN[exe] : null;
  }
  // a new connection (first load, reconnect) doesn't know what we're playing yet
  if (game === current && socket.id === lastSocket) return;
  current = game;
  lastSocket = socket.id;
  req('activity:set', { name: game });
}
if (canDetect) setInterval(check, 15000);
export const checkActivityNow = check;

// ---------------------------------------------------------------- showing it
export function onActivity({ userId, activity }) {
  if (userId === S.me?.id) S.me.activity = activity;
  if (S.users[userId]) S.users[userId].activity = activity;
}

/** Time played as a running clock: 0:42, 19:29, 1:05:12 */
function clock(since) {
  const sec = Math.max(0, Math.floor((Date.now() - since) / 1000));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
  const two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(x)}` : `${m}:${two(x)}`;
}

/** The card on profiles: "Playing" on top, the game's picture, its name, and how long (counting live). */
export function activityCardHTML(u) {
  const a = u?.activity;
  if (!a) return '';
  const art = a.icon ? `<img class="act-art" src="${esc(a.icon)}" alt="">` : `<span class="act-art none">${icon('gamepad', 26)}</span>`;
  return `<div class="pf-card act-card">
    <div class="act-head">${t('Playing')}</div>
    <div class="act-row">${art}
      <div class="act-text"><b data-nt>${esc(a.name)}</b><span class="act-time">${icon('gamepad', 14)}<span data-since="${a.since}">${clock(a.since)}</span></span></div>
    </div>
  </div>`;
}
/** One line for lists (members, DMs): "Playing VALORANT" */
export function activityLine(u) {
  const a = u?.activity;
  return a ? `${icon('gamepad', 12)} ${t('Playing {game}', { game: `<span data-nt>${esc(a.name)}</span>` })}` : '';
}
// the clock on open cards ticks every second
setInterval(() => {
  for (const el of document.querySelectorAll('.act-card [data-since]')) el.textContent = clock(+el.dataset.since);
}, 1000);
