// Music: searching Deezer for the profile's "Songs I Love" (the twin of movies.js and games.js).
//
//   music:search  { q }          -> [{ name, artist, icon, id }]   (nothing typed: the Deezer chart)
//   /musicart/<md5>.jpg          -> the album cover, fetched from Deezer by us and kept on disk, so Deezer never
//                                   sees our users (like film posters, game covers and GIFs)
//   /musicpreview/<trackId>.mp3  -> the song's 30-second preview, fetched by us when someone presses play (Deezer's
//                                   preview links only work for a while, so they are asked for fresh each time)
//
// Deezer's public API needs no key. Song information and previews come from Deezer; the profile says so.
const fs = require('fs');
const path = require('path');
const { dfetch } = require('./discord');

const API = process.env.DEEZER_API || 'https://api.deezer.com';
const COVERS = 'https://e-cdns-images.dzcdn.net/images/cover';
const ART = path.join(process.env.ACCORD_DATA || path.join(__dirname, '..', 'data'), 'musicart');
const MD5_RE = /^[a-f0-9]{32}$/;
const ICON_RE = /^\/musicart\/[a-f0-9]{32}\.jpg$/;

const cache = new Map(); // query -> { at, list }
const toItem = (x) => {
  const name = String(x?.title_short || x?.title || '').trim().slice(0, 80);
  const artist = String(x?.artist?.name || '').trim().slice(0, 60);
  const md5 = String(x?.md5_image || x?.album?.md5_image || '');
  const id = Number(x?.id);
  return name && Number.isSafeInteger(id) && id > 0 ? { name, artist, icon: MD5_RE.test(md5) ? `/musicart/${md5}.jpg` : null, id } : null;
};
async function ask(pathAndQuery) {
  const hit = cache.get(pathAndQuery);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.list;
  const r = await dfetch(API + pathAndQuery, { timeout: 8000 });
  const j = r.json();
  if (!r.ok || !Array.isArray(j?.data)) throw new Error('Deezer answered ' + r.status);
  const seen = new Set();
  const list = j.data.map(toItem).filter((x) => x && !seen.has(x.name.toLowerCase() + '|' + x.artist.toLowerCase()) && seen.add(x.name.toLowerCase() + '|' + x.artist.toLowerCase())).slice(0, 12);
  if (cache.size > 2000) cache.clear();
  cache.set(pathAndQuery, { at: Date.now(), list });
  return list;
}

module.exports = function music({ str }) {
  fs.mkdirSync(ART, { recursive: true });
  const searches = new Map(); // uid -> [timestamps]   (at most 40 searches a minute per person)
  const previews = new Map(); // trackId -> { at, buf }  (the last few played, for an hour)

  function attach(socket, on, uid) {
    on('music:search', async (d) => {
      const q = str(d.q, 60);
      try {
        if (q.length < 2) return { music: await ask('/chart/0/tracks?limit=20') }; // nothing typed yet: what is popular
        const recent = (searches.get(uid) || []).filter((t) => Date.now() - t < 60000);
        if (recent.length >= 40) return { music: [] };
        searches.set(uid, [...recent, Date.now()]);
        return { music: await ask('/search?limit=20&q=' + encodeURIComponent(q)) };
      } catch (e) {
        console.warn('[music]', e.message);
        return { music: [] };
      }
    });
  }

  function routes(app) {
    // album covers: downloaded once, then served from our disk
    app.get('/musicart/:file', async (req, res) => {
      const m = /^([a-f0-9]{32})\.jpg$/.exec(req.params.file);
      if (!m) return res.status(404).end();
      const file = path.join(ART, m[1] + '.jpg');
      res.set('Cache-Control', 'public, max-age=2592000, immutable');
      if (fs.existsSync(file)) return res.type('jpg').sendFile(file);
      try {
        const r = await dfetch(`${COVERS}/${m[1]}/250x250-000000-80-0-0.jpg`, { timeout: 8000 });
        const buf = r.buffer();
        if (!r.ok || buf.length < 100 || buf.length > 600 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(404).end(); // must be a JPEG
        fs.writeFileSync(file, buf);
        res.type('jpg').send(buf);
      } catch {
        res.status(502).end();
      }
    });
    // the 30-second preview: a fresh link from Deezer, then the file itself through us
    app.get('/musicpreview/:file', async (req, res) => {
      const m = /^(\d{1,15})\.mp3$/.exec(req.params.file);
      if (!m) return res.status(404).end();
      const send = (buf) => res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=3600' }).send(buf);
      const hit = previews.get(m[1]);
      if (hit && Date.now() - hit.at < 3600e3) return send(hit.buf);
      try {
        const t = await dfetch(`${API}/track/${m[1]}`, { timeout: 8000 });
        const url = t.ok ? t.json()?.preview : '';
        if (!url || !/^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//.test(url)) return res.status(404).end();
        const r = await dfetch(url, { timeout: 10000 });
        const buf = r.buffer();
        if (!r.ok || buf.length < 1000 || buf.length > 3 * 1024 * 1024) return res.status(404).end();
        if (previews.size > 40) previews.delete(previews.keys().next().value);
        previews.set(m[1], { at: Date.now(), buf });
        send(buf);
      } catch {
        res.status(502).end();
      }
    });
  }

  /** a list as sent by the app, made safe to save: up to 20, covers only from our own /musicart */
  const clean = (list) => (Array.isArray(list) ? list : []).slice(0, 20)
    .map((x) => ({ name: str(x?.name, 80), artist: str(x?.artist, 60), icon: typeof x?.icon === 'string' && ICON_RE.test(x.icon) ? x.icon : null, ...(Number.isSafeInteger(Number(x?.id)) && Number(x.id) > 0 ? { id: Number(x.id) } : {}) }))
    .filter((x) => x.name);

  return { attach, routes, clean };
};
