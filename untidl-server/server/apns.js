// VoIP pushes straight to Apple (APNs), for iPhone calls that ring like phone calls (CallKit,
// mobile/modules/untidl-call/ios). Expo's push service can't send this kind, so the server signs them itself with an
// Apple push key. accord.config.json:
//   { "apns": { "keyId": "ABC123DEFG", "teamId": "XYZ987TEAM", "key": "-----BEGIN PRIVATE KEY-----\n…", "bundleId": "com.untidl.app" } }
//   key: the .p8 file's text, or the path of the .p8 file on the server. Apple Developer → Certificates, IDs &
//   Profiles → Keys → + → "Apple Push Notifications service (APNs)". keyId is shown with the key, teamId at the top
//   right of the developer site. "sandbox": true only for development builds (not TestFlight / App Store).
// Without it, iPhones get calls as normal notifications, as before (server/push.js).
const http2 = require('http2');
const crypto = require('crypto');
const fs = require('fs');

module.exports = function apns(cfg = {}) {
  let key = null;
  try {
    const k = String(cfg.key || '').trim();
    key = k.includes('BEGIN') ? k.replace(/\\n/g, '\n') : k ? fs.readFileSync(k, 'utf8') : null;
  } catch (e) { console.warn('[apns] the push key could not be read:', e.message); }
  const on = !!(cfg.keyId && cfg.teamId && key);
  const topic = (cfg.bundleId || 'com.untidl.app') + '.voip';
  const host = cfg.sandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  console.log(`[apns] iPhone calls through CallKit: ${on ? 'on' : 'off (no apns.keyId / teamId / key: calls are normal notifications)'}`);

  // the signed token Apple wants (good for up to an hour; made again every 40 minutes)
  let jwt = null, jwtAt = 0;
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  function bearer() {
    if (jwt && Date.now() - jwtAt < 40 * 60e3) return jwt;
    const head = b64({ alg: 'ES256', kid: cfg.keyId });
    const body = b64({ iss: cfg.teamId, iat: Math.floor(Date.now() / 1000) });
    const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    jwt = `${head}.${body}.${sig}`;
    jwtAt = Date.now();
    return jwt;
  }

  // one connection to Apple, kept open (Apple asks for that), made again when it drops
  let client = null;
  function conn() {
    if (client && !client.closed && !client.destroyed) return client;
    client = http2.connect(host);
    client.on('error', () => { client = null; });
    client.on('goaway', () => { client = null; });
    client.unref();
    return client;
  }

  /** sends one VoIP push; resolves { ok, status, reason } (reason "BadDeviceToken" / "Unregistered": forget the token) */
  function voip(deviceToken, payload) {
    if (!on) return Promise.resolve({ ok: false, status: 0, reason: 'off' });
    return new Promise((resolve) => {
      let done = false;
      const end = (r) => { if (!done) { done = true; resolve(r); } };
      try {
        const req = conn().request({
          ':method': 'POST', ':path': `/3/device/${deviceToken}`,
          authorization: `bearer ${bearer()}`, 'apns-topic': topic, 'apns-push-type': 'voip',
          'apns-priority': '10', 'apns-expiration': '0', 'content-type': 'application/json',
        });
        let status = 0, data = '';
        req.setTimeout(10000, () => { req.close(); end({ ok: false, status: 0, reason: 'timeout' }); });
        req.on('response', (h) => { status = h[':status']; });
        req.on('data', (c) => { data += c; });
        req.on('end', () => {
          let reason = '';
          try { reason = JSON.parse(data || '{}').reason || ''; } catch { /* (empty on success) */ }
          end({ ok: status === 200, status, reason });
        });
        req.on('error', (e) => end({ ok: false, status: 0, reason: e.message }));
        req.end(JSON.stringify({ aps: {}, ...payload }));
      } catch (e) { end({ ok: false, status: 0, reason: e.message }); }
    });
  }

  return { on, voip };
};
