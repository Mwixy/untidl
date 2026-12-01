// OmTidl (the rail icon under Clips): a voice call with a random stranger, like OmeTV but voice only. "Start" puts you in the
// queue; when someone else is waiting you are both put in a private call (channel type "om") and the app joins it
// like any call. "Next" ends it and finds someone new (for both); "Stop" ends it. Nobody learns who the other is:
// the app only shows "Stranger" — unless both press "Add friend", then they become friends and see each other.
// A small text chat goes with the call (not kept anywhere; no links, usernames or phone numbers, so nobody is lured
// somewhere else). "Report" ends the call; reports from two different people within a day keep someone out of
// OmTidl for a while (and moderators see every report in Admin Panel → Live Reports).
// Who may use it: accounts at least D.settings.omMinDays days old (default 3) with an email, not banned or muted.
//   users[id].omBan = time until which they can't use OmTidl      D.liveReports (kind 'omtidl')
// OmTidl was discontinued due to low usage: no new searches (the code stays; false brings it back, with public/js app.js
// OM_GONE and omtidl.js OM_GONE)
const OM_OFF = true;

module.exports = function omtidl({ D, store, io, fail, str, pub, safety, toUsers, voice, leaveVoice, blockedEither, befriend, liveReport, roomOk = () => false }) {
  // (calls left over from before a restart are gone)
  for (const [id, c] of Object.entries(D.channels)) if (c?.type === 'om') delete D.channels[id];

  const queue = []; // [{ uid, at, country, only }]   (only: just people from the same country)
  const matches = new Map(); // channelId -> { a, b, at, friend: Set }
  const matchOf = new Map(); // uid -> channelId
  // someone you just talked to: anyone else waiting comes first; if they're the only one, you can meet again after a
  // short pause (a skip is not a block: with few people online it would leave you alone)
  const recent = new Map(); // uid -> Map(partnerId -> time)
  const AGAIN_MS = 20e3;
  const BLOCKED_TEXT = /(https?:|www\.|\.(com|net|org|gg|me|io|tr|xyz|app|link)\b|discord|instagram|insta\b|snap(chat)?|telegram|whatsapp|tiktok|@[a-z0-9_.]{3,}|\b\d[\d\s-]{8,}\d\b)/i;

  const minDays = () => D.settings.omMinDays ?? 3;
  function may(uid) {
    const u = D.users[uid];
    if (!u || u.bot) return 'You cannot use OmTidl.';
    if (safety.bannedInfo(u)) return 'You cannot use OmTidl.';
    if (safety.mutedInfo(u)) return 'You are muted and cannot do that right now.';
    if (u.omBan > Date.now()) return 'You cannot use OmTidl for a while because people reported you.';
    if (safety.isStaff(uid)) return null;
    if (!u.email) return 'Add an email address to your account to use OmTidl.';
    if (u.createdAt + minDays() * 86400e3 > Date.now()) return 'New accounts can use OmTidl after {days} days.';
    return null;
  }
  const online = () => queue.length + matches.size * 2;
  const tellCount = () => { for (const q of queue) toUsers([q.uid], 'om:count', { online: online() }); };
  const stranger = (country) => ({ username: 'yabanci', displayName: 'Stranger', country: country || null });

  const lastMet = (a, b) => Math.max(recent.get(a)?.get(b) || 0, recent.get(b)?.get(a) || 0);
  function tryMatch(me) {
    const sameOk = (x, y) => !x.only || !x.country || x.country === y.country;
    // (room: a boosted server's own OmTidl, level 2: only its members meet there; null = everyone)
    const ok = (q) => q.uid !== me.uid && !blockedEither(q.uid, me.uid) && sameOk(me, q) && sameOk(q, me) && (q.room || null) === (me.room || null);
    // someone new first; then someone you met before, if it was a while ago (or nobody else is around for 20 s)
    let i = queue.findIndex((q) => ok(q) && !lastMet(me.uid, q.uid));
    if (i < 0) i = queue.findIndex((q) => ok(q) && Date.now() - lastMet(me.uid, q.uid) > AGAIN_MS);
    if (i < 0) return false;
    const other = queue.splice(i, 1)[0];
    const id = 'om' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    D.channels[id] = { id, type: 'om', recipients: [me.uid, other.uid], createdAt: Date.now() };
    matches.set(id, { a: me.uid, b: other.uid, at: Date.now(), friend: new Set(), country: { [me.uid]: me.country, [other.uid]: other.country } });
    matchOf.set(me.uid, id);
    matchOf.set(other.uid, id);
    toUsers([me.uid], 'om:match', { channelId: id, partnerId: other.uid, partner: stranger(other.country) });
    toUsers([other.uid], 'om:match', { channelId: id, partnerId: me.uid, partner: stranger(me.country) });
    tellCount();
    return true;
  }
  /** end a call: both leave it; `again`: who goes back in the queue by themselves (the other one, on "Next") */
  function end(channelId, by, reason) {
    const m = matches.get(channelId);
    if (!m) return;
    matches.delete(channelId);
    for (const u of [m.a, m.b]) {
      matchOf.delete(u);
      const r = recent.get(u) || new Map();
      r.set(u === m.a ? m.b : m.a, Date.now());
      for (const [k, at] of r) if (Date.now() - at > 30 * 60e3) r.delete(k);
      recent.set(u, r);
      if (voice.get(u)?.channelId === channelId) leaveVoice(u);
      if (u !== by) toUsers([u], 'om:ended', { reason });
    }
    delete D.channels[channelId];
    tellCount();
  }
  const leaveQueue = (uid) => { const i = queue.findIndex((q) => q.uid === uid); if (i >= 0) queue.splice(i, 1); };
  // (people left waiting only because they just met: matched as soon as the pause is over)
  setInterval(() => {
    for (const q of [...queue]) if (queue.includes(q)) { queue.splice(queue.indexOf(q), 1); if (!tryMatch(q)) queue.push(q); }
  }, 5000).unref();

  function attach(socket, on, uid) {
    const country = String(socket.handshake.headers['cf-ipcountry'] || '').toUpperCase().slice(0, 2) || null;
    on('om:start', (d) => {
      if (OM_OFF) fail('OmTidl has been discontinued due to low usage.');
      const no = may(uid);
      if (no) fail(no.replace('{days}', minDays()));
      const cur = matchOf.get(uid);
      if (cur) end(cur, uid, 'next');
      leaveQueue(uid);
      const room = d?.serverId ? String(d.serverId) : null;
      if (room && !roomOk(uid, room)) fail('OmTidl rooms come with boost level 2, for the members of that server.');
      const me = { uid, at: Date.now(), country, only: !!d?.only, socketId: socket.id, room };
      if (!tryMatch(me)) queue.push(me);
      tellCount();
      return { online: online() };
    });
    on('om:stop', () => {
      leaveQueue(uid);
      const cur = matchOf.get(uid);
      if (cur) end(cur, uid, 'left');
      tellCount();
    });
    on('om:text', (d) => {
      const cur = matchOf.get(uid), m = cur && matches.get(cur);
      if (!m) fail('You are not in a call.');
      safety.checkNotMuted(uid);
      const now = Date.now();
      const sent = (socket.data.omTexts ||= []).filter((x) => now - x < 10000);
      if (sent.length >= 6) fail('Slow down a little.');
      const text = str(d.text, 300).replace(/\s+/g, ' ');
      if (!text) return;
      if (BLOCKED_TEXT.test(text)) fail("Links, usernames and phone numbers can't be shared in OmTidl.");
      socket.data.omTexts = [...sent, now];
      toUsers([uid === m.a ? m.b : m.a], 'om:text', { text });
    });
    on('om:friend', () => {
      const cur = matchOf.get(uid), m = cur && matches.get(cur);
      if (!m) fail('You are not in a call.');
      const other = uid === m.a ? m.b : m.a;
      m.friend.add(uid);
      if (!m.friend.has(other)) { toUsers([other], 'om:friend-asked', {}); return { waiting: true }; }
      befriend(uid, other);
      toUsers([uid], 'om:revealed', { user: pub(other) });
      toUsers([other], 'om:revealed', { user: pub(uid) });
      return { friends: true };
    });
    on('om:report', (d) => {
      const cur = matchOf.get(uid), m = cur && matches.get(cur);
      if (!m) fail('You are not in a call.');
      const other = uid === m.a ? m.b : m.a;
      const reason = str(d.reason, 200);
      end(cur, uid, 'next');
      liveReport({ userId: other, by: uid, kind: 'omtidl', reason });
      // two different people within a day: out of OmTidl (1 day, then 7, then 30)
      const t = D.users[other];
      t.omReports = (t.omReports || []).filter((x) => Date.now() - x.at < 86400e3 && x.by !== uid);
      t.omReports.push({ by: uid, at: Date.now() });
      if (t.omReports.length >= 2) {
        const n = (t.omStrikes = (t.omStrikes || 0) + 1);
        t.omBan = Date.now() + [1, 7, 30][Math.min(n, 3) - 1] * 86400e3;
        t.omReports = [];
        leaveQueue(other);
        toUsers([other], 'om:banned', { until: t.omBan });
        safety.log(null, 'om_lock', 'user', other, reason, `OmTidl locked ${[1, 7, 30][Math.min(n, 3) - 1]} day(s) after reports`);
      }
      store.save();
      return { ok: true };
    });
    on('om:count', () => ({ online: online(), country }));
    socket.on('disconnect', () => {
      // (only if this was the connection that was in OmTidl)
      if (queue.some((q) => q.uid === uid && q.socketId === socket.id)) leaveQueue(uid);
      const cur = matchOf.get(uid);
      if (cur && !voice.get(uid)) setTimeout(() => { if (matchOf.get(uid) === cur && !voice.get(uid)) end(cur, uid, 'left'); }, 8000);
    });
  }
  /** someone in an OmTidl call left it (hung up, closed the app): the call is over for the other one too */
  function onLeaveVoice(uid, channelId) {
    if (matches.has(channelId)) end(channelId, uid, 'left');
  }
  return { attach, onLeaveVoice, isOm: (c) => c?.type === 'om' };
};
