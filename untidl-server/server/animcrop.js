// Cropping a moving picture (a GIF from the GIF picker or one you upload) for a profile picture or banner,
// keeping it moving: ffmpeg cuts out the part chosen in the app's crop window and saves it as an animated WebP
// (smaller than a GIF, with full colour).
//   crop = { x, y, w, h }  the chosen part, as fractions (0..1) of the picture's width and height
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

let FFMPEG = process.env.FFMPEG || null;
if (!FFMPEG) { try { FFMPEG = require('ffmpeg-static'); } catch { FFMPEG = 'ffmpeg'; } }

/** a crop as sent by the app, made safe ({x,y,w,h} inside the picture), or null */
function cleanCrop(c) {
  if (!c || typeof c !== 'object') return null;
  const n = (v) => Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 10000) / 10000;
  const x = n(c.x), y = n(c.y), w = Math.min(n(c.w), 1 - x), h = Math.min(n(c.h), 1 - y);
  return w >= 0.02 && h >= 0.02 ? { x, y, w, h } : null;
}

function run(args, ms) {
  return new Promise((ok, no) => {
    const p = spawn(FFMPEG, args, { windowsHide: true });
    let err = '';
    p.stderr.on('data', (b) => { if (err.length < 4000) err += b; });
    const timer = setTimeout(() => p.kill('SIGKILL'), ms);
    p.on('error', (e) => { clearTimeout(timer); no(e); });
    p.on('close', (code) => { clearTimeout(timer); code === 0 ? ok() : no(new Error('ffmpeg: ' + err.trim().split('\n').pop())); });
  });
}

/** cut `crop` out of `buf` (gif/webp/png/jpeg) and make it outW × outH; resolves with an animated WebP (≤ maxBytes) */
async function cropAnim(buf, crop, outW, outH, maxBytes) {
  const id = crypto.randomBytes(8).toString('hex');
  const inFile = path.join(os.tmpdir(), `untidl-crop-${id}.in`), outFile = path.join(os.tmpdir(), `untidl-crop-${id}.webp`);
  fs.writeFileSync(inFile, buf);
  try {
    const vf = `crop=trunc(iw*${crop.w}):trunc(ih*${crop.h}):trunc(iw*${crop.x}):trunc(ih*${crop.y}),scale=${outW}:${outH}:flags=lanczos`;
    for (const q of [80, 60, 40]) { // (smaller each time while it is too big)
      await run(['-hide_banner', '-loglevel', 'error', '-y', '-t', '20', '-i', inFile, '-vf', vf, '-an', '-c:v', 'libwebp_anim', '-loop', '0', '-quality', String(q), '-compression_level', '4', outFile], 45000);
      const out = fs.readFileSync(outFile);
      if (out.length <= maxBytes) return out;
    }
    throw new Error('too big');
  } finally {
    for (const f of [inFile, outFile]) fs.rm(f, { force: true }, () => {});
  }
}

module.exports = { cleanCrop, cropAnim };
