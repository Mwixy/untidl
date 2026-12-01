// Invites (Home → Davet Et): everyone has an invite link, untidl.com/r/<CODE>. Someone who makes an account
// through it (or types the code when signing up) counts as their invite. Invites are spent on Dalga (server/dalga.js):
//   5 invites → 1 Dalga      20 invites → 5 Dalga
// whenever the person likes. A leaderboard shows who invited the most.
//
//   users[id].refCode     = 'EGE'      their code: their username (untidl.com/r/ege). Accounts that looked before this
//                                      had a random one (like 'K7QX2M'): it keeps working. The founder can set a custom one.
//   users[id].refCustom   = true       the code was set by the founder (it is not replaced by the username)
//   users[id].referredBy  = userId     who invited them (set when the account is made)
//   users[id].refSpent    = n          invites already spent
//   users[id].refLog      = [{ at, dalga, cost }]   what they took (from before Dalga: tier instead of dalga)
//   D.refCodes[CODE]      = userId     (codes are not case-sensitive: kept in capitals)
//
// An invite only counts while the invited account is live: not deleted, not banned, and not a dev test account.
// Sign-up already needs a real email (throwaway inboxes are refused) or an ambassador code.
const crypto = require('crypto');

const REWARDS = { 1: 5, 5: 20 }; // Dalga → invites it costs
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CUSTOM = /^[A-Za-z0-9_-]{3,20}$/;

module.exports = function refs({ D, store, fail, str, pub, safety, findByName, giveDalga, changed }) {
  D.refCodes ||= {};

  const counts = () => {
    const n = new Map();
    for (const u of Object.values(D.users)) {
      if (!u.referredBy || u.deleted || u.dev || safety.bannedInfo(u)) continue;
      n.set(u.referredBy, (n.get(u.referredBy) || 0) + 1);
    }
    return n;
  };
  const countOf = (uid) => counts().get(uid) || 0;
  const balanceOf = (uid) => Math.max(0, countOf(uid) - (D.users[uid]?.refSpent || 0));

  function codeOf(uid) {
    const u = D.users[uid];
    // their username is their code, when nobody else has that code (old codes stay in D.refCodes, so old links work)
    const name = u.username.toUpperCase();
    if (!u.refCustom && !u.deleted) {
      if (!D.refCodes[name] && !D.ambassadorCodes?.[name]) D.refCodes[name] = uid;
      if (D.refCodes[name] === uid) {
        if (u.refCode !== name) { u.refCode = name; store.save(); }
        return name;
      }
    }
    if (u.refCode && D.refCodes[u.refCode] === uid) return u.refCode;
    let code;
    do code = Array.from(crypto.randomBytes(6), (b) => ABC[b % ABC.length]).join('');
    while (D.refCodes[code] || D.ambassadorCodes?.[code]);
    D.refCodes[code] = uid;
    u.refCode = code;
    store.save();
    return code;
  }
  /** the person a code belongs to (null: no such code, or the account is gone) */
  function owner(code) {
    const id = D.refCodes[String(code || '').trim().toUpperCase()];
    const u = id && D.users[id];
    return u && !u.deleted && !u.deactivated && !safety.bannedInfo(u) ? id : null;
  }
  /** sign-up: the code someone typed (or came with). '' is fine; a wrong one is an error on that field */
  function check(code) {
    const c = String(code || '').trim();
    if (!c) return null;
    const id = owner(c);
    if (!id) { const e = new Error('That invite code is not valid.'); e.expose = true; e.field = 'ref'; throw e; }
    return id;
  }
  /** a new account was made with this invite */
  function joined(newId, refBy) {
    if (!refBy || refBy === newId || !D.users[refBy]) return;
    D.users[newId].referredBy = refBy;
    store.save();
    changed(refBy);
  }

  /** how a code is written in a link: a username in small letters (untidl.com/r/ege), any other code as it is */
  const shown = (uid, code) => (code === D.users[uid].username.toUpperCase() ? D.users[uid].username : code);

  function leaderboard(limit = 20) {
    return [...counts()].filter(([id]) => D.users[id] && !D.users[id].deleted && !safety.bannedInfo(D.users[id]))
      .sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id, n]) => ({ user: pub(id), count: n }));
  }

  function info(uid) {
    const all = counts();
    const mine = all.get(uid) || 0;
    const rank = mine ? [...all.values()].filter((n) => n > mine).length + 1 : null;
    const u = D.users[uid];
    return {
      code: shown(uid, codeOf(uid)), count: mine, balance: Math.max(0, mine - (u.refSpent || 0)), spent: u.refSpent || 0,
      rewards: REWARDS, log: (u.refLog || []).slice(-20).reverse(), rank, leaderboard: leaderboard(), founder: safety.isFounder(uid),
    };
  }

  function attach(socket, on, uid) {
    on('ref:info', () => info(uid));
    // spend invites on Dalga
    on('ref:redeem', (d) => {
      const dalga = Number(d.dalga);
      const cost = REWARDS[dalga];
      if (!cost) fail('Choose a reward.');
      if (balanceOf(uid) < cost) fail(`You need ${cost} invites for that.`);
      const u = D.users[uid];
      u.refSpent = (u.refSpent || 0) + cost;
      (u.refLog ||= []).push({ at: Date.now(), dalga, cost });
      if (u.refLog.length > 100) u.refLog.splice(0, u.refLog.length - 100);
      giveDalga(uid, dalga, 'invites');
      store.save();
      return info(uid);
    });
    // the founder gives someone a custom code (their old one stops working)
    on('ref:custom', (d) => {
      if (!safety.isFounder(uid)) fail("You don't have permission to do that.");
      const target = findByName(String(d.username || '').replace(/^@/, ''));
      if (!target || target.deleted) fail('User not found.');
      const code = str(d.code, 20);
      if (!CUSTOM.test(code)) fail('A code is 3-20 letters, numbers, - or _.');
      const key = code.toUpperCase();
      if ((D.refCodes[key] && D.refCodes[key] !== target.id) || D.ambassadorCodes?.[key]) fail('That code is already taken.');
      D.refCodes[key] = target.id; // (their earlier links keep working too)
      target.refCode = key;
      target.refCustom = true;
      store.save();
      safety.log(uid, 'ref_code', 'user', target.id, '', key);
      return { code: shown(target.id, key), user: pub(target.id) };
    });
  }

  return { attach, check, joined, owner, countOf };
};
