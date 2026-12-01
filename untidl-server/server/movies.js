// Films and series: searching a film database for the profile's collection (the twin of games.js).
//
//   movies:search  { q, lang }  -> [{ name, icon, type: 'movie' | 'tv', year }]
//   /movieart/<id>.jpg          -> the poster, fetched from the database by us and kept on disk, so it never
//                                  sees our users (like game covers and GIFs)
//
// The database is TMDB: accord.config.json -> { "tmdb": { "apiKey": "..." } }. Without a key, search returns
// nothing and everything else still works. Adult titles are never asked for.
// (TMDB's hosts do not resolve on some Turkish connections; discord.js already has a fetch that looks the
// address up over HTTPS and retries, so that is used here too.)
const fs = require('fs');
const path = require('path');
const { dfetch } = require('./discord');

let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'accord.config.json'), 'utf8')).tmdb || {}; } catch {}
const KEY = process.env.TMDB_API_KEY || cfg.apiKey || '';
const API = process.env.TMDB_API || 'https://api.themoviedb.org/3';
const IMG = process.env.TMDB_IMG || 'https://image.tmdb.org/t/p/w342';
const enabled = () => !!KEY && !/PASTE/.test(KEY);
const ART = path.join(process.env.ACCORD_DATA || path.join(__dirname, '..', 'data'), 'movieart');
const ID_RE = /^[A-Za-z0-9]{6,40}$/;
const ICON_RE = /^\/movieart\/[A-Za-z0-9]{6,40}\.jpg$/;

const cache = new Map(); // "lang|query" -> { at, list }
const toItem = (x) => {
  const name = String(x.title || x.name || '').trim().slice(0, 60);
  const id = String(x.poster_path || '').replace(/^\//, '').replace(/\.jpg$/, '');
  const year = String(x.release_date || x.first_air_date || '').slice(0, 4);
  return name && (x.media_type === 'movie' || x.media_type === 'tv') ? { name, icon: ID_RE.test(id) ? `/movieart/${id}.jpg` : null, type: x.media_type, year: /^\d{4}$/.test(year) ? year : '' } : null;
};
async function ask(pathAndQuery, lang) {
  const key = lang + '|' + pathAndQuery;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.list;
  const sep = pathAndQuery.includes('?') ? '&' : '?';
  const r = await dfetch(`${API}${pathAndQuery}${sep}include_adult=false&language=${lang === 'en' ? 'en-US' : 'tr-TR'}&api_key=${encodeURIComponent(KEY)}`, { timeout: 8000 });
  const j = r.json();
  if (!r.ok || !Array.isArray(j?.results)) throw new Error('TMDB answered ' + r.status);
  const seen = new Set();
  const list = j.results.filter((x) => !x.adult).map(toItem).filter((x) => x && !seen.has(x.type + x.name.toLowerCase()) && seen.add(x.type + x.name.toLowerCase())).slice(0, 12);
  if (cache.size > 2000) cache.clear();
  cache.set(key, { at: Date.now(), list });
  return list;
}

module.exports = function movies({ str }) {
  fs.mkdirSync(ART, { recursive: true });
  const searches = new Map(); // uid -> [timestamps]   (at most 40 searches a minute per person)

  function attach(socket, on, uid) {
    on('movies:search', async (d) => {
      if (!enabled()) return { movies: [] };
      const q = str(d.q, 60);
      const lang = d.lang === 'en' ? 'en' : 'tr';
      try {
        if (q.length < 2) return { movies: await ask('/trending/all/week', lang) }; // nothing typed yet: what is popular this week
        const recent = (searches.get(uid) || []).filter((t) => Date.now() - t < 60000);
        if (recent.length >= 40) return { movies: [] };
        searches.set(uid, [...recent, Date.now()]);
        return { movies: await ask('/search/multi?query=' + encodeURIComponent(q), lang) };
      } catch (e) {
        console.warn('[movies]', e.message);
        return { movies: [] };
      }
    });
  }

  function routes(app) {
    // posters: downloaded once, then served from our disk
    app.get('/movieart/:file', async (req, res) => {
      const m = /^([A-Za-z0-9]{6,40})\.jpg$/.exec(req.params.file);
      if (!m) return res.status(404).end();
      const file = path.join(ART, m[1] + '.jpg');
      res.set('Cache-Control', 'public, max-age=2592000, immutable');
      if (fs.existsSync(file)) return res.type('jpg').sendFile(file);
      try {
        const r = await dfetch(`${IMG}/${m[1]}.jpg`, { timeout: 8000 });
        const buf = r.buffer();
        if (!r.ok || buf.length < 100 || buf.length > 600 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(404).end(); // must be a JPEG
        fs.writeFileSync(file, buf);
        res.type('jpg').send(buf);
      } catch {
        res.status(502).end();
      }
    });
  }

  /** a collection as sent by the app, made safe to save: up to 20, posters only from our own /movieart */
  const clean = (list) => (Array.isArray(list) ? list : []).slice(0, 20)
    .map((x) => ({ name: str(x?.name, 60), icon: typeof x?.icon === 'string' && ICON_RE.test(x.icon) ? x.icon : null, type: x?.type === 'tv' ? 'tv' : 'movie', ...(/^\d{4}$/.test(x?.year || '') ? { year: x.year } : {}) }))
    .filter((x) => x.name);

  return { attach, routes, enabled, clean };
};
