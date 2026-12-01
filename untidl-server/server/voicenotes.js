// Voice messages in chats (DMs, groups and server channels).
//
// Recorded in the app (the website, or the phone app through its web layer), listened to first, then sent:
//   POST /api/chat/voice (the recording as the body) → converted at once to AAC (.m4a, mono) and kept in data/voice →
//   { voiceId, duration, preview } (preview: a link to listen to it before sending) → message:send { voice: { id, once,
//   wave } } puts the message in the chat:
//     m.voice = { key, duration, wave?: [0..9 …], once?: true, heard?: { userId: when } }
//     m.voice = { expired: true, duration, once? }    (after 7 days: the file is gone)
// Listening asks for a short-lived link (voice:url); a "listen once" message gives each person one link, ever (the
// sender can always hear their own), and its file is removed when everyone it was sent to has listened.
// How many a person may send in 7 days depends on their tier (perks.voiceWeek), so the disk doesn't fill.
//   D.voiceNotes[key] = { channelId, messageId, at, once }   (what the hourly sweep looks at)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const MAX_SECONDS = 180;
const MAX_BYTES = 10 * 1048576;
const KEEP = 7 * 86400e3;
const WEEK = 7 * 86400e3;
const LINK = 15 * 60e3; // (a listening link works this long)

module.exports = function voicenotes({ D, store, safety, perks, canAccess, findMessage, updateMessage, dataDir, ffmpeg }) {
  const DIR = path.join(dataDir, 'voice');
  fs.mkdirSync(DIR, { recursive: true });
  D.voiceNotes ||= {};
  const SECRET = crypto.randomBytes(32);
  const sign = (file, exp) => crypto.createHmac('sha256', SECRET).update(file + ':' + exp).digest('hex').slice(0, 32);
  const linkOf = (key) => { const exp = Date.now() + LINK; return `/vm/${key}.m4a?e=${exp}&s=${sign(key + '.m4a', exp)}`; };
  const fileOf = (key) => path.join(DIR, key + '.m4a');
  const rm = (f) => fs.promises.unlink(f).catch(() => {});
  const uploads = new Map(); // id -> { uid, key, duration, at }
  setInterval(() => { for (const [id, u] of uploads) if (Date.now() - u.at > 30 * 60e3) { uploads.delete(id); rm(fileOf(u.key)); } }, 60e3).unref();

  /** how many they may still send this week */
  function left(uid) {
    const u = D.users[uid];
    const since = Date.now() - WEEK;
    u.voiceSent = (u.voiceSent || []).filter((t) => t > since);
    return { left: Math.max(0, (perks(uid).voiceWeek || 0) - u.voiceSent.length), limit: perks(uid).voiceWeek || 0 };
  }
  const run = (args) => new Promise((resolve) => {
    const p = spawn(ffmpeg, args, { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err = (err + d).slice(-8000); });
    p.on('error', (e) => resolve({ code: -1, err: String(e) }));
    p.on('close', (code) => resolve({ code, err }));
  });

  function routes(app) {
    app.post('/api/chat/voice', (req, res) => {
      const say = (code, error, extra) => { if (!res.headersSent) res.status(code).json({ error, ...extra }); };
      const uid = D.tokens[String(req.headers.authorization || '').replace(/^Bearer /, '')];
      const u = uid && D.users[uid];
      if (!u || u.deleted || u.deactivated || u.underage || safety.bannedInfo(u)) return say(401, 'Not logged in.');
      try { safety.checkNotMuted(uid); } catch (e) { return say(403, e.expose ? e.message : 'Something went wrong.'); }
      const q = left(uid);
      if (!q.left) return say(429, 'You have used all your voice messages for this week.', { limit: q.limit });
      if (Number(req.headers['content-length']) > MAX_BYTES) return say(413, 'That recording is too long.');
      if ([...uploads.values()].filter((x) => x.uid === uid).length >= 5) return say(429, 'Wait a moment and try again.');
      const key = 'vn' + crypto.randomBytes(15).toString('hex');
      const tmp = path.join(DIR, key + '.up');
      const out = fs.createWriteStream(tmp);
      let size = 0, dead = false;
      const abort = (code, msg) => { if (dead) return; dead = true; req.unpipe(out); out.destroy(); rm(tmp); say(code, msg); req.resume(); };
      req.on('data', (chunk) => { size += chunk.length; if (size > MAX_BYTES) abort(413, 'That recording is too long.'); });
      req.on('aborted', () => abort(400, 'Upload cancelled.'));
      out.on('error', () => abort(500, 'Something went wrong.'));
      out.on('finish', async () => {
        if (dead) return;
        if (size < 300) return abort(400, 'That recording is empty.');
        // AAC in an .m4a, mono: plays on every phone and browser; nothing the recorder wrote into the file is kept.
        // 96 kbps at 48 kHz (ffmpeg's AAC sounded bad at 48 kbps: about 0.7 MB a minute now)
        const r = await run(['-hide_banner', '-y', '-i', tmp, '-vn', '-map_metadata', '-1', '-ac', '1', '-ar', '48000', '-c:a', 'aac', '-b:a', '96k', '-t', String(MAX_SECONDS), '-movflags', '+faststart', '-f', 'mp4', fileOf(key)]);
        rm(tmp);
        if (r.code !== 0) { console.error('[voice] convert failed', r.err.slice(-300)); rm(fileOf(key)); return say(400, "We couldn't read that recording."); }
        const info = (await run(['-hide_banner', '-i', fileOf(key)])).err.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
        const duration = info ? Math.round((+info[1] * 3600 + +info[2] * 60 + +info[3]) * 10) / 10 : 0;
        if (duration < 0.5) { rm(fileOf(key)); return say(400, 'That recording is too short.'); }
        const id = crypto.randomBytes(12).toString('hex');
        uploads.set(id, { uid, key, duration, at: Date.now() });
        res.json({ voiceId: id, duration, preview: linkOf(key), left: q.left - 1, limit: q.limit });
      });
      req.pipe(out);
    });

    // listening: only with a link given by voice:url (or the upload, to listen before sending), while it works
    app.get('/vm/:file', (req, res) => {
      const file = String(req.params.file);
      const exp = Number(req.query.e);
      if (!/^vn[a-f0-9]{30}\.m4a$/.test(file) || !(exp > Date.now()) || req.query.s !== sign(file, exp)) return res.status(404).end();
      res.set('Cache-Control', 'private, no-store');
      res.sendFile(path.join(DIR, file), { headers: { 'Content-Type': 'audio/mp4' } }, (err) => { if (err && !res.headersSent) res.status(404).end(); });
    });
  }

  /** message:send with a voice message: the recording (it can be used once), counted against the week, or an error */
  function take(uid, v) {
    const up = uploads.get(String(v?.id || ''));
    if (!up || up.uid !== uid) { const e = new Error('That recording is gone. Record it again.'); e.expose = true; throw e; }
    const q = left(uid);
    if (!q.left) { const e = new Error('You have used all your voice messages for this week.'); e.expose = true; throw e; }
    uploads.delete(String(v.id));
    D.users[uid].voiceSent.push(Date.now());
    const wave = Array.isArray(v.wave) ? v.wave.slice(0, 48).map((x) => Math.max(0, Math.min(9, Math.round(Number(x) || 0)))) : null;
    return { key: up.key, duration: up.duration, ...(wave?.length ? { wave } : {}), ...(v.once ? { once: true, heard: {} } : {}) };
  }
  /** the message is in the chat: remembered for the 7-day sweep */
  function sent(c, m) {
    D.voiceNotes[m.voice.key] = { channelId: c.id, messageId: m.id, at: Date.now(), ...(m.voice.once ? { once: true } : {}) };
    store.save();
  }

  function attach(socket, on, uid) {
    on('voice:url', (d) => {
      const c = D.channels[d.channelId];
      if (!c || !canAccess(uid, c)) throw Object.assign(new Error('Channel not found.'), { expose: true });
      const m = findMessage(c.id, d.id);
      const v = m?.voice;
      if (!v) throw Object.assign(new Error('Message not found.'), { expose: true });
      if (v.expired || !v.key || !fs.existsSync(fileOf(v.key))) throw Object.assign(new Error('This voice message has expired.'), { expose: true });
      if (v.once && m.authorId !== uid) {
        if (v.heard?.[uid]) throw Object.assign(new Error('You already listened to this voice message.'), { expose: true });
        (v.heard ||= {})[uid] = Date.now();
        updateMessage(c, m);
        // everyone it was for has listened: the file goes (after a while, so the last one can finish listening)
        const others = (c.recipients || []).filter((r) => r !== m.authorId);
        if (others.length && others.every((r) => v.heard[r])) setTimeout(() => gone(c, m.id), LINK);
      }
      return { url: linkOf(v.key) };
    });
    on('voice:left', () => left(uid));
  }

  /** the file is removed and the message says so (expired, or a once message everyone heard) */
  function gone(c, messageId) {
    const m = findMessage(c.id, messageId);
    const v = m?.voice;
    if (!v?.key) return;
    rm(fileOf(v.key));
    delete D.voiceNotes[v.key];
    m.voice = { expired: true, duration: v.duration, ...(v.once ? { once: true, heard: v.heard } : {}) };
    updateMessage(c, m);
  }
  // every hour: voice messages older than 7 days go; files nothing points to (recordings never sent) go too
  async function sweep() {
    try {
      for (const [key, x] of Object.entries(D.voiceNotes)) {
        if (Date.now() - x.at < KEEP) continue;
        const c = D.channels[x.channelId];
        if (c) gone(c, x.messageId);
        rm(fileOf(key));
        delete D.voiceNotes[key];
      }
      store.save();
      const waiting = new Set([...uploads.values()].map((u) => u.key));
      for (const f of await fs.promises.readdir(DIR)) {
        const key = f.replace(/\.(m4a|up)$/, '');
        if (D.voiceNotes[key] || waiting.has(key)) continue;
        const st = await fs.promises.stat(path.join(DIR, f)).catch(() => null);
        if (st && Date.now() - st.mtimeMs > 3600e3) await rm(path.join(DIR, f));
      }
    } catch (e) { console.error('[voice] sweep', e.message); }
  }
  setTimeout(sweep, 5 * 60e3).unref();
  setInterval(sweep, 3600e3).unref();

  return { routes, attach, take, sent, left, MAX_SECONDS };
};
