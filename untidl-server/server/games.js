// Games: searching a game database for the profile's Game Collection, and "currently playing".
//
//   games:search   { q }      -> [{ name, icon }]     suggestions from IGDB (name + cover)
//   activity:set   { name }   -> what the desktop app noticed you're playing (null = stopped)
//   /gameart/<id>.jpg         -> the cover picture, fetched from IGDB by us and kept on disk, so the game
//                                database never sees our users (like GIFs).
//
// IGDB belongs to Twitch: accord.config.json -> { "igdb": { "clientId": "...", "clientSecret": "..." } }
// (a Twitch developer application). Without keys, search returns nothing and everything else still works.
const fs = require('fs');
const path = require('path');

let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'accord.config.json'), 'utf8')).igdb || {}; } catch {}
const CLIENT_ID = process.env.IGDB_CLIENT_ID || cfg.clientId || '';
const CLIENT_SECRET = process.env.IGDB_CLIENT_SECRET || cfg.clientSecret || '';
const enabled = () => !!(CLIENT_ID && CLIENT_SECRET) && !/PASTE/.test(CLIENT_ID + CLIENT_SECRET);
const ART = path.join(process.env.ACCORD_DATA || path.join(__dirname, '..', 'data'), 'gameart');
const ART_RE = /^[a-z0-9]{3,20}$/;
const ICON_RE = /^\/gameart\/[a-z0-9]{3,20}\.jpg$/;

// the connection to Twitch/IGDB can be cut now and then: try a few times
async function retry(fn, n = 4) {
  let err;
  for (let i = 0; i < n; i++) { try { return await fn(); } catch (e) { err = e; } }
  throw err;
}

let token = null; // { value, until }
async function getToken() {
  if (token && Date.now() < token.until) return token.value;
  const r = await retry(() => fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: 'client_credentials' }),
    signal: AbortSignal.timeout(8000),
  }));
  const j = await r.json();
  if (!j.access_token) throw new Error('IGDB login failed: ' + (j.message || r.status));
  token = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in || 3600) - 300) * 1000 };
  return token.value;
}

const searchCache = new Map(); // query -> { at, list }
async function igdbSearch(q) {
  const key = q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.list;
  // Two questions to the database: games whose name CONTAINS what was typed (so "valo" finds VALORANT while
  // you're still typing; best-known first), and its own word search for everything else.
  const safe = q.replace(/["\*;]/g, ' ').trim();
  const ask = async (body) => {
    const r = await retry(async () => fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: { 'Client-ID': CLIENT_ID, Authorization: 'Bearer ' + (await getToken()), Accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(8000),
    }));
    if (r.status === 401) token = null;
    const j = await r.json();
    if (!Array.isArray(j)) throw new Error('IGDB search failed: ' + r.status);
    return j;
  };
  const [contains, words] = await Promise.all([
    ask(`fields name,cover.image_id,total_rating_count; where name ~ *"${safe}"* & version_parent = null & total_rating_count != null; sort total_rating_count desc; limit 8;`),
    ask(`search "${safe}"; fields name,cover.image_id; where version_parent = null; limit 8;`).catch(() => []),
  ]);
  const seen = new Set();
  const ql = safe.toLowerCase();
  const rank = (g) => { const n = String(g.name || '').toLowerCase(); return n === ql ? 0 : n.startsWith(ql) ? 1 : 2; };
  const list = [...contains, ...words].map((g, i) => [g, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([g]) => g).filter((g) => g.name && !seen.has(g.name.toLowerCase()) && seen.add(g.name.toLowerCase())).slice(0, 8).map((g) => ({
    name: String(g.name).slice(0, 40),
    icon: g.cover?.image_id && ART_RE.test(g.cover.image_id) ? `/gameart/${g.cover.image_id}.jpg` : null,
  }));
  if (searchCache.size > 2000) searchCache.clear();
  searchCache.set(key, { at: Date.now(), list });
  return list;
}

const FAVORITES = ['Valorant', 'Roblox', 'Minecraft', 'Fortnite', 'League of Legends', 'Counter-Strike 2', 'Grand Theft Auto V', 'Among Us',
  'Brawl Stars', 'Rocket League', 'Apex Legends', 'PUBG: Battlegrounds', 'Genshin Impact', 'Clash Royale', 'Geometry Dash', 'Euro Truck Simulator 2',
  'Fall Guys', 'Overwatch 2', 'Marvel Rivals', 'Terraria', 'Stardew Valley', 'Red Dead Redemption 2', 'The Witcher 3: Wild Hunt', 'Elden Ring',
  'Hollow Knight', 'Subway Surfers', 'Phasmophobia', 'Lethal Company', 'Dead by Daylight', 'Call of Duty: Warzone', 'EA Sports FC 25', 'eFootball',
  'Rust', 'Palworld', 'Cyberpunk 2077', 'Forza Horizon 5', 'Gorilla Tag', 'Zula', 'Metin2', 'Mobile Legends: Bang Bang'];

/** Well-known games, shown in the picker before you type anything. */
let popularCache = null;
async function popular() {
  if (popularCache && Date.now() - popularCache.at < 24 * 3600e3) return popularCache.list;
  const ask = async (body) => {
    const r = await retry(async () => fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: { 'Client-ID': CLIENT_ID, Authorization: 'Bearer ' + (await getToken()), Accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(8000),
    }));
    const j = await r.json();
    if (!Array.isArray(j)) throw new Error('IGDB popular failed: ' + r.status);
    return j.filter((g) => g.name && ART_RE.test(g.cover?.image_id || ''));
  };
  const toItem = (g) => ({ name: String(g.name).slice(0, 40), icon: `/gameart/${g.cover.image_id}.jpg` });
  const picked = await ask(`fields name,cover.image_id,total_rating_count; where name = (${FAVORITES.map((n) => `"${n}"`).join(',')}) & version_parent = null & cover != null; limit 200;`).catch(() => []);
  const best = new Map(); // one entry per name: the best-known one
  for (const g of picked) { const k = g.name.toLowerCase(); if (!best.has(k) || (g.total_rating_count || 0) > (best.get(k).total_rating_count || 0)) best.set(k, g); }
  let list = FAVORITES.map((n) => best.get(n.toLowerCase())).filter(Boolean).map(toItem);
  if (list.length < 10) list = (await ask('fields name,cover.image_id; where total_rating_count > 400 & version_parent = null & cover != null; sort total_rating_count desc; limit 40;')).map(toItem);
  popularCache = { at: Date.now(), list };
  return list;
}

module.exports = function games({ D, store, fail, str, toUsers, related }) {
  fs.mkdirSync(ART, { recursive: true });
  const searches = new Map(); // uid -> [timestamps]   (at most 40 searches a minute per person)
  const activity = new Map(); // uid -> { name, icon, since, socketId }
  const ended = new Map(); // uid -> { name, since, icon, at }   what they were playing a moment ago
  // A reload or a short reconnect isn't a new game session: the same game within 3 minutes keeps its start time.
  const RESUME_MS = 3 * 60 * 1000;
  const stop = (uid) => { const a = activity.get(uid); if (a) ended.set(uid, { name: a.name, since: a.since, icon: a.icon, at: Date.now() }); activity.delete(uid); };

  const publicActivity = (uid) => {
    const a = activity.get(uid);
    return a ? { name: a.name, icon: a.icon || null, since: a.since } : null;
  };
  const tell = (uid) => toUsers([uid, ...related(uid)], 'activity', { userId: uid, activity: publicActivity(uid) });

  function attach(socket, on, uid) {
    on('games:search', async (d) => {
      const q = str(d.q, 40);
      if (!enabled()) return { games: [] };
      if (q.length < 2) { // nothing typed yet: well-known games to pick from
        try { return { games: await popular() }; } catch (e) { console.warn('[games]', e.message); return { games: [] }; }
      }
      const recent = (searches.get(uid) || []).filter((t) => Date.now() - t < 60000);
      if (recent.length >= 40) return { games: [] };
      searches.set(uid, [...recent, Date.now()]);
      try {
        return { games: await igdbSearch(q) };
      } catch (e) {
        console.warn('[games]', e.message);
        return { games: [] };
      }
    });

    // The desktop app tells us which game it sees running (only the game's name, never the list of programs).
    on('activity:set', async (d) => {
      const name = str(d.name, 40);
      const cur = activity.get(uid);
      if (!name) {
        if (cur && cur.socketId === socket.id) { stop(uid); tell(uid); }
        return;
      }
      if (cur && cur.name === name) { cur.socketId = socket.id; return; } // same game: keep the start time
      // picture: from their own Game Collection if they have this game there, else the database's cover
      const own = (D.users[uid]?.games || []).find((g) => g.name.toLowerCase() === name.toLowerCase());
      const before = ended.get(uid);
      const resumed = before && before.name === name && Date.now() - before.at < RESUME_MS ? before : null;
      ended.delete(uid);
      const entry = { name, icon: own?.icon || resumed?.icon || null, since: resumed ? resumed.since : Date.now(), socketId: socket.id };
      activity.set(uid, entry);
      tell(uid);
      if (!entry.icon && enabled()) {
        try {
          const hit = (await igdbSearch(name)).find((g) => g.icon && g.name.toLowerCase() === name.toLowerCase()) || null;
          if (hit && activity.get(uid) === entry) { entry.icon = hit.icon; tell(uid); }
        } catch {}
      }
    });
    socket.on('disconnect', () => {
      if (activity.get(uid)?.socketId === socket.id) { stop(uid); tell(uid); }
    });
  }

  function routes(app) {
    // cover pictures: downloaded once from IGDB, then served from our disk
    app.get('/gameart/:file', async (req, res) => {
      const m = /^([a-z0-9]{3,20})\.jpg$/.exec(req.params.file);
      if (!m) return res.status(404).end();
      const file = path.join(ART, m[1] + '.jpg');
      res.set('Cache-Control', 'public, max-age=2592000, immutable');
      if (fs.existsSync(file)) return res.type('jpg').sendFile(file);
      try {
        const r = await retry(() => fetch(`https://images.igdb.com/igdb/image/upload/t_cover_big/${m[1]}.jpg`, { signal: AbortSignal.timeout(8000) }));
        if (!r.ok) return res.status(404).end();
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 100 || buf.length > 400 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(404).end(); // must be a JPEG
        fs.writeFileSync(file, buf);
        res.type('jpg').send(buf);
      } catch {
        res.status(502).end();
      }
    });
  }

  // Game collections made before the game database existed have small square icons people uploaded (or none),
  // which look blurry as covers. Whenever the database knows a game with exactly that name, use its cover.
  // Once, shortly after the server first starts with this feature, every old icon is replaced. After that only
  // games without any picture get one (when someone saves their collection), so a picture you upload on purpose stays.
  async function upgradeCovers(users = Object.values(D.users), replaceUploaded = false) {
    if (!enabled()) return 0;
    let changed = 0;
    const known = new Map(); // lowercase name -> { name, icon } | null   (ask the database once per name)
    for (const u of users) {
      for (const g of u?.games || []) {
        if (!g?.name || ICON_RE.test(g.icon || '') || (g.icon && !replaceUploaded)) continue;
        const key = g.name.trim().toLowerCase();
        if (!known.has(key)) {
          try {
            known.set(key, (await igdbSearch(g.name.trim())).find((x) => x.icon && x.name.toLowerCase() === key) || null);
          } catch { known.set(key, null); }
          await new Promise((r) => setTimeout(r, 300)); // stay well under the database's speed limit
        }
        const hit = known.get(key);
        if (hit) { g.icon = hit.icon; g.name = hit.name; changed++; }
      }
    }
    if (changed) { store.save(); console.log(`[games] ${changed} game icons upgraded to covers`); }
    return changed;
  }
  setTimeout(async () => {
    if ((D.settings ||= {}).coversUpgraded || !enabled()) return;
    try { await upgradeCovers(Object.values(D.users), true); D.settings.coversUpgraded = true; store.save(); } catch (e) { console.warn('[games]', e.message); }
  }, 8000).unref();

  return { attach, routes, enabled, upgradeCovers, activityOf: publicActivity, isIcon: (v) => typeof v === 'string' && ICON_RE.test(v) };
};
