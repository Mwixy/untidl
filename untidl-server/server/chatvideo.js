// Videos in chats (DMs, groups and server channels).
//
// The video goes up as the body of a plain request (POST /api/chat/video, like a story's video) and comes back as a
// videoId; message:send { video: videoId } then puts a message in the chat at once, with video: { processing: true }.
// It is converted in the clips' queue (server/clips.js storyVideo: one MP4, H.264 + AAC, at most 720p, and a still
// picture), and the message is updated when that is done:
//   m.video = { key, url: '/clips/<key>.mp4', poster: '/clips/<key>.jpg', duration, w, h }
//   m.video = { key, failed: 'the reason' }            (it could not be converted)
// The same rules as photos: the channel's "Attach Files" permission, the person may write there. Keys start with
// 'cv', and an hourly sweep removes chat videos no message points to any more (deleted messages, channels).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_BYTES = 50 * 1048576; // (the tunnel takes up to 100 MB in one request: half of it, so a slow phone still makes it)
const MAX_SECONDS = 180;        // (longer videos keep their first 3 minutes)
const DAILY_BYTES = 400 * 1048576;

module.exports = function chatvideo({ D, store, clips, safety, findMessage, updateMessage }) {
  const DIR = path.dirname(clips.tmpDir);
  const uploads = new Map(); // id -> { uid, file, size, at }
  const today = new Map();   // uid -> { day, bytes }
  const rm = (f) => fs.promises.unlink(f).catch(() => {});
  setInterval(() => { for (const [id, u] of uploads) if (Date.now() - u.at > 30 * 60e3) { uploads.delete(id); rm(u.file); } }, 60e3).unref();

  function routes(app) {
    app.post('/api/chat/video', (req, res) => {
      const say = (code, error) => { if (!res.headersSent) res.status(code).json({ error }); };
      const uid = D.tokens[String(req.headers.authorization || '').replace(/^Bearer /, '')];
      const u = uid && D.users[uid];
      if (!u || u.deleted || u.deactivated || u.underage || safety.bannedInfo(u)) return say(401, 'Not logged in.');
      try { safety.checkNotMuted(uid); } catch (e) { return say(403, e.expose ? e.message : 'Something went wrong.'); }
      const tooBig = `Videos can be up to ${Math.round(MAX_BYTES / 1048576)} MB.`;
      const len = Number(req.headers['content-length']);
      if (len > MAX_BYTES) return say(413, tooBig);
      if ([...uploads.values()].filter((x) => x.uid === uid).length >= 3) return say(429, 'Wait a moment and try again.');
      const day = new Date().toDateString();
      let q = today.get(uid);
      if (!q || q.day !== day) today.set(uid, (q = { day, bytes: 0 }));
      if (q.bytes + (len || 0) > DAILY_BYTES) return say(429, 'You have reached your daily upload limit. Try again tomorrow.');
      const id = crypto.randomBytes(12).toString('hex');
      const file = path.join(clips.tmpDir, 'chatv-' + id);
      const out = fs.createWriteStream(file);
      let size = 0, dead = false;
      const abort = (code, msg) => { if (dead) return; dead = true; req.unpipe(out); out.destroy(); rm(file); say(code, msg); req.resume(); };
      req.on('data', (chunk) => { size += chunk.length; if (size > MAX_BYTES) abort(413, tooBig); });
      req.on('aborted', () => abort(400, 'Upload cancelled.'));
      out.on('error', () => abort(500, 'Something went wrong.'));
      out.on('finish', () => {
        if (dead) return;
        if (size < 1000) return abort(400, 'That file is not a video we can read.');
        q.bytes += size;
        uploads.set(id, { uid, file, size, at: Date.now() });
        res.json({ videoId: id });
      });
      req.pipe(out);
    });
  }

  /** message:send with a video: the upload, taken (it can be used once), or an error */
  function take(uid, videoId) {
    const up = uploads.get(String(videoId || ''));
    if (!up || up.uid !== uid) { const e = new Error('That upload is gone. Choose the video again.'); e.expose = true; throw e; }
    uploads.delete(String(videoId));
    return { key: 'cv' + crypto.randomBytes(15).toString('hex'), file: up.file };
  }

  /** the message is in the chat (video.processing): convert, then show it (or say why not) */
  function convert(c, messageId, job) {
    clips.storyVideo(job.file, job.key, MAX_SECONDS).then((r) => {
      rm(job.file);
      const m = findMessage(c.id, messageId);
      if (!m) return clips.removeStoryVideo(job.key); // (deleted meanwhile)
      m.video = r.ok
        ? { key: job.key, url: `/clips/${job.key}.mp4`, poster: `/clips/${job.key}.jpg`, duration: r.duration, ...(r.w ? { w: r.w, h: r.h } : {}) }
        : { key: job.key, failed: r.reason || "We couldn't convert that video." };
      updateMessage(c, m);
    });
  }

  // every hour: chat videos (cv…) that no message points to any more go
  async function sweep() {
    try {
      const used = new Set();
      await store.scan((text) => { for (const [, k] of text.matchAll(/"key":"(cv[a-f0-9]{30})"/g)) used.add(k); });
      for (const f of await fs.promises.readdir(DIR)) {
        const k = /^(cv[a-f0-9]{30})\.(mp4|jpg)$/.exec(f)?.[1];
        if (!k || used.has(k)) continue;
        const st = await fs.promises.stat(path.join(DIR, f)).catch(() => null);
        if (st && Date.now() - st.mtimeMs > 2 * 3600e3) await rm(path.join(DIR, f));
      }
    } catch (e) { console.error('[chatvideo] sweep', e.message); }
  }
  setTimeout(sweep, 10 * 60e3).unref();
  setInterval(sweep, 3600e3).unref();

  return { routes, take, convert, MAX_BYTES, MAX_SECONDS };
};
