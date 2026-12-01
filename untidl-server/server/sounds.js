// The sound panel: short sounds people play for everyone in their voice channel or call. Your own (5, more with a
// supporter tier), usable in any call, and those of your servers (1, more with boost levels), usable in that server's
// voice channels; with Tide Pro, in any call.
//   users[id].sounds / s.sounds = [{ id, name, emoji, url, dur, by, at, plays }]
// A file goes up as the body of a plain request, and ffmpeg makes it an evenly loud mp3 (so nobody's sound is painfully
// loud, and what is stored is never what was sent). The app's cropper says which part (X-Sound-Start, X-Sound-Length,
// at most 15 seconds); without those a file over 15 seconds is refused. A sound isn't mixed into anyone's
// voice: everyone in the call is told to play it, so several can sound at once. Files nothing uses go after an hour.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const MAX_SECONDS = 15;
const UPLOAD_MAX = 30 * 1048576; // (a whole song: the part to keep is cut here)
const PER_DAY = 40;      // uploads by one person
const PLAYS = 6;         // sounds one person can play…
const PLAYS_MS = 6000;   // …in this time
const STALE = 3600e3;

module.exports = function sounds({ D, store, io, fail, str, dataDir, config = {}, perks, boostPerks, banned, serverPerm, servers, voice, rels, R, safety }) {
  const DIR = path.join(dataDir, 'sounds');
  fs.mkdirSync(DIR, { recursive: true });
  let FFMPEG = process.env.FFMPEG || config.ffmpeg || null;
  if (!FFMPEG) { try { FFMPEG = require('ffmpeg-static'); } catch { FFMPEG = 'ffmpeg'; } }
  const rm = (f) => fs.rm(f, { force: true }, () => {});
  const fileOf = (x) => path.join(DIR, path.basename(x.url));
  const uploads = new Map(); // uid -> { day, n }
  const plays = new Map();   // uid -> times
  let working = 0;

  function reap() {
    const kept = new Set();
    for (const o of [...Object.values(D.users), ...Object.values(D.servers)]) for (const x of o.sounds || []) kept.add(path.basename(x.url));
    for (const f of fs.readdirSync(DIR)) {
      const file = path.join(DIR, f);
      if (!kept.has(f) && Date.now() - fs.statSync(file).mtimeMs > STALE) rm(file);
    }
  }
  reap();
  setInterval(reap, STALE).unref();

  /** what ffmpeg says, and whether it worked */
  const tool = (args) => new Promise((resolve) => {
    const p = spawn(FFMPEG, args, { windowsHide: true });
    let out = '';
    const stop = setTimeout(() => p.kill('SIGKILL'), 45e3);
    p.stderr.on('data', (d) => { if (out.length < 20000) out += d; });
    p.on('error', () => { clearTimeout(stop); resolve({ ok: false, out }); });
    p.on('close', (code) => { clearTimeout(stop); resolve({ ok: code === 0, out }); });
  });
  const secondsIn = (text) => {
    const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
    return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null;
  };
  const room = (uid, s) => {
    const list = s ? (s.sounds ||= []) : (D.users[uid].sounds ||= []);
    const most = s ? boostPerks(s).sounds : perks(uid).sounds;
    if (list.length >= most) fail(s ? `A server can have up to ${most} sounds.` : `You can have up to ${most} sounds.`);
    return list;
  };

  function routes(app, express) {
    app.use('/soundfiles', express.static(DIR, { index: false, dotfiles: 'ignore', maxAge: '30d' }));
    app.post('/api/sounds/upload', (req, res) => {
      const say = (code, error) => { if (!res.headersSent) res.status(code).json({ error }); };
      const uid = D.tokens[String(req.headers.authorization || '').replace(/^Bearer /, '')];
      const u = uid && D.users[uid];
      if (!u || u.deleted || u.deactivated || banned(u)) return say(401, 'Not logged in.');
      let srv = null, name = '', emoji = '';
      const start = Math.max(0, Number(req.headers['x-sound-start']) || 0);
      const length = Math.min(MAX_SECONDS, Number(req.headers['x-sound-length']) || 0);
      try {
        safety.checkNotMuted(uid);
        const sid = String(req.headers['x-sound-server'] || '');
        srv = sid ? serverPerm(uid, sid, 'manageServer') : null;
        room(uid, srv);
        name = str(decodeURIComponent(String(req.headers['x-sound-name'] || '')), 32);
        emoji = /\p{Extended_Pictographic}[\u{FE0F}\u{200D}\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}]*/u.exec(decodeURIComponent(String(req.headers['x-sound-emoji'] || '')))?.[0] || '';
      } catch (e) { return say(403, e.expose ? e.message : 'Something went wrong.'); }
      const day = Math.floor(Date.now() / 86400e3);
      const used = uploads.get(uid)?.day === day ? uploads.get(uid) : { day, n: 0 };
      if (used.n >= PER_DAY) return say(429, 'You have added a lot of sounds today. Try again tomorrow.');
      if (working >= 3) return say(503, 'The server is busy. Try again in a moment.');
      if (Number(req.headers['content-length']) > UPLOAD_MAX) return say(413, 'Sound files can be up to 30 MB.');
      const id = crypto.randomBytes(16).toString('hex');
      const tmp = path.join(DIR, `${id}.tmp`), out = path.join(DIR, `${id}.mp3`);
      const w = fs.createWriteStream(tmp);
      let size = 0, dead = false;
      working++;
      const end = () => { working--; rm(tmp); };
      const abort = (code, msg) => { if (dead) return; dead = true; req.unpipe(w); w.destroy(); end(); say(code, msg); req.resume(); };
      req.on('data', (chunk) => { size += chunk.length; if (size > UPLOAD_MAX) abort(413, 'Sound files can be up to 30 MB.'); });
      req.on('aborted', () => abort(400, 'Upload cancelled.'));
      w.on('error', () => abort(500, 'Something went wrong.'));
      w.on('finish', async () => {
        if (dead) return;
        try {
          const r = await tool(['-hide_banner', ...(start ? ['-ss', start.toFixed(2)] : []), '-i', tmp, '-vn', '-sn', '-map_metadata', '-1', '-t', String(length || MAX_SECONDS + 1), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '2', '-b:a', '128k', '-f', 'mp3', '-y', out]);
          const whole = secondsIn(r.out); // (of the file sent)
          const dur = length ? Math.min(length, (whole || length) - start) : whole;
          if (!r.ok || !fs.existsSync(out) || !dur || dur < 0.1 || fs.statSync(out).size < 500) { rm(out); return say(400, 'That file is not a sound we can read.'); }
          if (dur > MAX_SECONDS + 0.5) { rm(out); return say(400, `Sounds can be up to ${MAX_SECONDS} seconds.`); }
          const list = room(uid, srv); // (again: others may have been added during the wait)
          const sound = { id, name: name || 'sound', ...(emoji ? { emoji } : {}), url: `/soundfiles/${id}.mp3`, dur: Math.round(dur * 10) / 10, by: uid, at: Date.now() };
          list.push(sound);
          uploads.set(uid, { day, n: used.n + 1 });
          store.save();
          res.json({ sound });
        } catch (e) { rm(out); say(400, e.expose ? e.message : 'Something went wrong.'); } finally { end(); }
      });
      req.pipe(w);
    });
  }

  function attach(socket, on, uid) {
    const brief = (x) => ({ id: x.id, name: x.name, emoji: x.emoji || '', url: x.url, dur: x.dur, plays: x.plays || 0 });
    on('sounds:list', () => ({
      mine: (D.users[uid].sounds || []).map(brief), max: perks(uid).sounds, seconds: MAX_SECONDS, anywhere: perks(uid).key === 'gold',
      servers: servers(uid).map((s) => ({ id: s.id, name: s.name, icon: s.icon || null, sounds: (s.sounds || []).map(brief), max: boostPerks(s).sounds, manage: R.has(s, uid, 'manageServer') })),
    }));
    on('sound:delete', (d) => {
      const srv = d.serverId ? serverPerm(uid, String(d.serverId), 'manageServer') : null;
      const owner = srv || D.users[uid];
      const x = (owner.sounds || []).find((v) => v.id === d.id);
      if (!x) fail('That sound is gone.');
      owner.sounds = owner.sounds.filter((v) => v !== x);
      rm(fileOf(x));
      store.save();
    });
    // played for everyone in the same channel or call (not for those who blocked you); only the device in the call hears it
    on('sound:play', (d) => {
      const v = voice.get(uid);
      const c = v && D.channels[v.channelId];
      if (!c) fail('Join a voice channel or a call to play sounds.');
      if (c.type === 'om') fail("Sounds can't be played here.");
      safety.checkNotMuted(uid);
      const here = c.serverId && D.servers[c.serverId];
      if (here?.voiceMutes?.[uid] || (here && !R.hasIn(here, uid, c, 'useSounds'))) fail("You can't play sounds here.");
      if (c.stage && !(c.speakers || []).includes(uid) && !R.has(here, uid, 'muteMembers')) fail("You can't play sounds here.");
      const from = d.serverId ? servers(uid).find((s) => s.id === d.serverId) : D.users[uid];
      const x = from?.sounds?.find((y) => y.id === d.id);
      if (!x) fail('That sound is gone.');
      if (d.serverId && d.serverId !== c.serverId && perks(uid).key !== 'gold') fail("A server's sounds work in its own voice channels. With Tide Pro they work anywhere.");
      const now = Date.now();
      const recent = (plays.get(uid) || []).filter((t) => now - t < PLAYS_MS);
      if (recent.length >= PLAYS) fail('Slow down a little.');
      recent.push(now);
      plays.set(uid, recent);
      x.plays = (x.plays || 0) + 1;
      store.save();
      for (const [id, o] of voice) if (o.channelId === v.channelId && rels(id)[uid] !== 'blocked') io.to(o.socketId).emit('sound:play', { url: x.url, name: x.name, by: uid, dur: x.dur });
    });
  }

  return { routes, attach };
};
