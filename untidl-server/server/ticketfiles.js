// Screenshots and videos sent to support, in a ticket. They go up one by one as the body of a plain request (like a clip),
// wait here until the ticket or reply they belong to is sent, and then stay with it: t.messages[].files = [{ url, kind }].
// Only pictures and videos are taken, told apart by their first bytes rather than by what the sender says they are, and
// the names are long and random. One that never reached a ticket is removed after an hour.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const IMAGE_MAX = 15 * 1048576;
const VIDEO_MAX = 95 * 1048576; // (Cloudflare stops anything over 100 MB)
const DAY_MAX = 400 * 1048576;  // what one person can send in a day
const FILES_MAX = 4;            // on one message
const STALE = 3600e3;

/** what the first bytes of a file say it is: { kind, ext }, or null */
function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'image', ext: 'jpg' };
  if (b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n') return { kind: 'image', ext: 'png' };
  if (b.toString('latin1', 0, 4) === 'GIF8') return { kind: 'image', ext: 'gif' };
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return { kind: 'image', ext: 'webp' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: 'video', ext: 'webm' };
  // (mp4 and an iPhone's mov are the same family; HEIC and AVIF pictures are too, and browsers can't show those)
  if (b.toString('latin1', 4, 8) === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(b.toString('latin1', 8, 12))) return { kind: 'video', ext: 'mp4' };
  return null;
}

module.exports = function ticketFiles({ D, dataDir, banned }) {
  const DIR = path.join(dataDir, 'ticketfiles');
  fs.mkdirSync(DIR, { recursive: true });
  const pending = new Map(); // id -> { uid, url, kind } (uploaded, not in a ticket yet)
  const spent = new Map();   // uid -> { day, bytes }
  const rm = (f) => fs.rm(f, { force: true }, () => {});

  function reap() {
    const kept = new Set();
    for (const t of Object.values(D.tickets)) for (const m of t.messages) for (const f of m.files || []) kept.add(path.basename(f.url));
    for (const f of fs.readdirSync(DIR)) {
      const file = path.join(DIR, f);
      if (kept.has(f) || Date.now() - fs.statSync(file).mtimeMs < STALE) continue;
      rm(file);
      pending.delete(f.split('.')[0]);
    }
  }
  reap();
  setInterval(reap, STALE).unref();

  function routes(app, express) {
    app.use('/ticketfiles', express.static(DIR, {
      index: false, dotfiles: 'ignore', maxAge: '1d',
      setHeaders: (res) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cache-Control', 'private, max-age=86400'); },
    }));
    app.post('/api/tickets/upload', (req, res) => {
      const say = (code, error) => { if (!res.headersSent) res.status(code).json({ error }); };
      const uid = D.tokens[String(req.headers.authorization || '').replace(/^Bearer /, '')];
      const u = uid && D.users[uid];
      if (!u || u.deleted || u.deactivated || banned(u)) return say(401, 'Not logged in.');
      const day = Math.floor(Date.now() / 86400e3);
      const used = spent.get(uid)?.day === day ? spent.get(uid) : { day, bytes: 0 };
      if (used.bytes >= DAY_MAX) return say(429, 'You have sent a lot of files today. Try again tomorrow.');
      if (Number(req.headers['content-length']) > VIDEO_MAX) return say(413, 'Videos can be up to 95 MB.');
      const id = crypto.randomBytes(24).toString('hex');
      const tmp = path.join(DIR, `${id}.tmp`);
      const out = fs.createWriteStream(tmp);
      let size = 0, dead = false;
      const abort = (code, msg) => { if (dead) return; dead = true; req.unpipe(out); out.destroy(); rm(tmp); say(code, msg); req.resume(); };
      req.on('data', (chunk) => { size += chunk.length; if (size > VIDEO_MAX) abort(413, 'Videos can be up to 95 MB.'); });
      req.on('aborted', () => abort(400, 'Upload cancelled.'));
      out.on('error', () => abort(500, 'Something went wrong.'));
      out.on('finish', () => {
        if (dead) return;
        const head = Buffer.alloc(16);
        const fd = fs.openSync(tmp, 'r');
        fs.readSync(fd, head, 0, 16, 0);
        fs.closeSync(fd);
        const type = sniff(head);
        if (!type) return abort(400, 'Only pictures and videos can be sent.');
        if (type.kind === 'image' && size > IMAGE_MAX) return abort(413, 'Pictures can be up to 15 MB.');
        const name = `${id}.${type.ext}`;
        fs.renameSync(tmp, path.join(DIR, name));
        spent.set(uid, { day, bytes: used.bytes + size });
        const file = { uid, url: `/ticketfiles/${name}`, kind: type.kind };
        pending.set(id, file);
        res.json({ id, url: file.url, kind: file.kind });
      });
      req.pipe(out);
    });
  }

  /** the files this person uploaded for a message, ready to go in it */
  function take(uid, ids) {
    return [...new Set(Array.isArray(ids) ? ids.map(String) : [])].slice(0, FILES_MAX).flatMap((id) => {
      const p = pending.get(id);
      if (!p || p.uid !== uid) return [];
      pending.delete(id);
      return [{ url: p.url, kind: p.kind }];
    });
  }

  return { routes, take };
};
