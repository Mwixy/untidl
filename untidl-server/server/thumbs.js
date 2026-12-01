// Small copies of pictures, for where they are shown small. A 2 MB GIF profile picture shown as a 32 px avatar
// made phones decode every frame of the full-size GIF, for every avatar on screen, all the time; the app now asks
// for a copy the size it shows (still moving):
//   /media/s/<size>/<file>   size 64, 96, 160, 256 (square: profile pictures) or b600 (600 × 200: banners)
// (Thumbnails already made keep their old settings until data/thumbs is emptied.)
// Made with ffmpeg the first time it is asked for, then kept in data/thumbs (can be deleted any time: they are
// made again). Moving pictures come out as animated WebP at most 20 frames a second. If a copy can't be made, the
// original is sent instead.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

let FFMPEG = process.env.FFMPEG || null;
if (!FFMPEG) { try { FFMPEG = require('ffmpeg-static'); } catch { FFMPEG = 'ffmpeg'; } }

const SIZES = { 64: [64, 64], 96: [96, 96], 160: [160, 160], 256: [256, 256], b600: [600, 200] };
const FILE_RE = /^([a-f0-9]{40})\.(png|jpg|gif|webp)$/;
const SMALL = 60 * 1024; // (a still picture smaller than this is sent as it is: a copy would not save anything)

module.exports = function thumbs({ app, MEDIA, dataDir }) {
  const DIR = path.join(dataDir, 'thumbs');
  fs.mkdirSync(DIR, { recursive: true });
  const failed = new Set(); // (pictures ffmpeg can't read, e.g. animated WebP: the original is sent)
  const making = new Map(); // out file -> Promise
  const queue = [];
  let running = 0;

  function run(args) {
    return new Promise((ok, no) => {
      const p = spawn(FFMPEG, args, { windowsHide: true });
      const timer = setTimeout(() => p.kill('SIGKILL'), 60000);
      p.on('error', (e) => { clearTimeout(timer); no(e); });
      p.on('close', (code) => { clearTimeout(timer); code === 0 ? ok() : no(new Error('ffmpeg exit ' + code)); });
    });
  }
  // at most two ffmpeg at a time (a page full of new avatars must not swamp the PC)
  function next() {
    while (running < 2 && queue.length) {
      const job = queue.shift();
      running++;
      job().finally(() => { running--; next(); });
    }
  }
  function make(src, out, [w, h], moving, cut = '') {
    if (making.has(out)) return making.get(out);
    const tmp = out + '.tmp.webp';
    const p = new Promise((resolve, reject) => {
      queue.push(async () => {
        try {
          // (small ones, for chat and lists: 15 frames a second and the first 12 seconds; that is plenty at that size)
          const tiny = w <= 96;
          const vf = `${cut ? cut + ',' : ''}${moving ? `fps=${tiny ? 15 : 20},` : ''}scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`;
          await run(['-hide_banner', '-loglevel', 'error', '-y', '-t', tiny ? '12' : '30', '-i', src, '-vf', vf, '-an', '-c:v', moving ? 'libwebp_anim' : 'libwebp', ...(moving ? ['-loop', '0'] : []), '-quality', '78', tmp]);
          fs.renameSync(tmp, out);
          resolve(out);
        } catch (e) {
          fs.rm(tmp, { force: true }, () => {});
          reject(e);
        }
      });
      next();
    }).finally(() => making.delete(out));
    making.set(out, p);
    return p;
  }

  /**
   * Make the small copies of a picture now, from the picture it was cut out of (`crop`: fractions, server/animcrop.js).
   * For cropped GIFs: the result is an animated WebP, which ffmpeg can't read back later.
   */
  function fromSource(buf, crop, file, kind) {
    const m = FILE_RE.exec(file);
    if (!m) return;
    const src = path.join(DIR, `src-${m[1]}.tmp`);
    fs.writeFileSync(src, buf);
    const sizes = kind === 'banner' ? ['b600'] : ['64', '96', '160', '256'];
    const cut = `crop=trunc(iw*${crop.w}):trunc(ih*${crop.h}):trunc(iw*${crop.x}):trunc(ih*${crop.y})`;
    Promise.allSettled(sizes.map((k) => {
      const out = path.join(DIR, `${k}-${m[1]}.webp`);
      if (fs.existsSync(out)) return null;
      return make(src, out, SIZES[k], true, cut);
    })).then(() => fs.rm(src, { force: true }, () => {}));
  }

  app.get('/media/s/:size/:file', async (req, res) => {
    const m = FILE_RE.exec(req.params.file);
    const size = SIZES[req.params.size];
    if (!m || !size) return res.status(404).end();
    const src = path.join(MEDIA, req.params.file);
    if (!fs.existsSync(src)) return res.status(404).end();
    const original = () => res.set('Cache-Control', 'public, max-age=86400').sendFile(src);
    const ext = m[2];
    const moving = ext === 'gif' || ext === 'webp';
    const out = path.join(DIR, `${req.params.size}-${m[1]}.webp`);
    const send = () => res.set('Cache-Control', 'public, max-age=31536000, immutable').type('webp').sendFile(out);
    if (fs.existsSync(out)) return send(); // (made already: also the ones made from a GIF when it was cropped)
    if (failed.has(req.params.file) || (!moving && fs.statSync(src).size < SMALL)) return original();
    try {
      await make(src, out, size, moving);
      send();
    } catch {
      failed.add(req.params.file);
      original();
    }
  });

  // copies of pictures that were deleted go too (once a day)
  const tidy = () => {
    try {
      for (const f of fs.readdirSync(DIR)) {
        const m = /^[a-z0-9]+-([a-f0-9]{40})\.webp$/.exec(f);
        if (!m) { if (f.endsWith('.tmp.webp')) fs.rmSync(path.join(DIR, f), { force: true }); continue; }
        if (!['png', 'jpg', 'gif', 'webp'].some((x) => fs.existsSync(path.join(MEDIA, `${m[1]}.${x}`)))) fs.rmSync(path.join(DIR, f), { force: true });
      }
    } catch (e) { console.warn('[thumbs]', e.message); }
  };
  setTimeout(tidy, 60000).unref();
  setInterval(tidy, 86400e3).unref();
  return { fromSource };
};
