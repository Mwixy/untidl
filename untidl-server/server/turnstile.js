// Cloudflare Turnstile ("are you human?" without puzzles or tracking) for sign-up, email-code login,
// the website support form, and password login after a few wrong attempts.
// Configure in accord.config.json:  { "turnstile": { "siteKey": "0x...", "secretKey": "0x..." } }
// (or TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY). Without keys the checks are skipped, so local testing works.
const { SITE_URL, SITE_HOST } = require('./site'); // (the configured domain: server/site.js)
const fs = require('fs');
const path = require('path');

let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'accord.config.json'), 'utf8')).turnstile || {}; } catch {}
const siteKey = process.env.TURNSTILE_SITE_KEY || cfg.siteKey || '';
const secretKey = process.env.TURNSTILE_SECRET_KEY || cfg.secretKey || '';
// Cloudflare's dummy test keys start with 1x/2x/3x; they don't report a real hostname or action
const testKeys = /^[123]x0000/.test(secretKey);
const HOSTS = new Set([SITE_HOST, `www.${SITE_HOST}`, 'localhost', '127.0.0.1', ...(cfg.hosts || [])]);

/** Asks Cloudflare whether the token is real, unused, for this action, and from our site. */
async function verify(token, action, ip) {
  if (!siteKey || !secretKey) return { ok: true, skipped: true };
  if (!token || typeof token !== 'string' || token.length > 2048) return { ok: false, reason: 'missing' };
  try {
    const body = new URLSearchParams({ secret: secretKey, response: token });
    if (ip) body.set('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const x = await r.json();
    if (!x.success) return { ok: false, reason: (x['error-codes'] || []).join(',') || 'failed' };
    if (!testKeys && x.action !== action) return { ok: false, reason: `wrong action ${x.action}` };
    if (!testKeys && !HOSTS.has(x.hostname)) return { ok: false, reason: `wrong hostname ${x.hostname}` };
    return { ok: true };
  } catch (e) {
    console.error('[turnstile] siteverify failed:', e.message);
    return { ok: false, reason: 'unreachable' };
  }
}

module.exports = { siteKey, enabled: () => !!(siteKey && secretKey), verify };
