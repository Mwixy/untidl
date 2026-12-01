// Study Mode for voice channels: a shared Pomodoro timer for everyone in the room.
// A channel with c.study = true gets a session when someone starts one; it ends when the room
// empties. Sessions live in memory (they are only meaningful while people are in the room).
//   session = { work, brk (minutes), phase: 'work'|'break', endsAt, round, autoMute, startedBy }

module.exports = function study(ctx) {
  const { D, fail, toUsers, audience, voice } = ctx;
  const sessions = new Map(); // channelId -> session
  const timers = new Map();

  const payload = (cid) => {
    const s = sessions.get(cid);
    return s ? { work: s.work, brk: s.brk, phase: s.phase, endsAt: s.endsAt, round: s.round, autoMute: s.autoMute, startedBy: s.startedBy } : null;
  };
  const emit = (cid) => toUsers(audience(D.channels[cid]), 'study', { channelId: cid, session: payload(cid) });

  function schedule(cid) {
    clearTimeout(timers.get(cid));
    const s = sessions.get(cid);
    if (!s) return;
    timers.set(cid, setTimeout(() => flip(cid), Math.max(0, s.endsAt - Date.now())));
  }
  function flip(cid) {
    const s = sessions.get(cid);
    if (!s) return;
    if (s.phase === 'work') { s.phase = 'break'; s.endsAt = Date.now() + s.brk * 60e3; }
    else { s.phase = 'work'; s.round++; s.endsAt = Date.now() + s.work * 60e3; }
    schedule(cid);
    emit(cid);
  }
  function end(cid) {
    clearTimeout(timers.get(cid));
    timers.delete(cid);
    if (sessions.delete(cid)) emit(cid);
  }
  const inRoom = (uid, cid) => voice.get(uid)?.channelId === cid;
  const minutes = (v, lo, hi, def) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || def));

  function attach(socket, on, uid) {
    const studyChannel = (cid) => {
      const c = D.channels[cid];
      if (!c || !c.study || c.type !== 'voice') fail('Channel not found.');
      if (!inRoom(uid, cid)) fail('Join the study room first.');
      return c;
    };
    on('study:start', (d) => {
      const c = studyChannel(d.channelId);
      const s = { work: minutes(d.work, 1, 180, 25), brk: minutes(d.brk, 1, 60, 5), phase: 'work', round: 1, autoMute: !!d.autoMute, startedBy: uid };
      s.endsAt = Date.now() + s.work * 60e3;
      sessions.set(c.id, s);
      schedule(c.id);
      emit(c.id);
    });
    on('study:update', (d) => {
      const c = studyChannel(d.channelId);
      const s = sessions.get(c.id);
      if (!s) fail('No study session is running.');
      if ('autoMute' in d) s.autoMute = !!d.autoMute;
      if ('work' in d || 'brk' in d) {
        s.work = minutes(d.work ?? s.work, 1, 180, 25);
        s.brk = minutes(d.brk ?? s.brk, 1, 60, 5);
        s.endsAt = Date.now() + (s.phase === 'work' ? s.work : s.brk) * 60e3; // restart the current phase
        schedule(c.id);
      }
      emit(c.id);
    });
    on('study:skip', (d) => {
      const c = studyChannel(d.channelId);
      if (!sessions.has(c.id)) fail('No study session is running.');
      flip(c.id);
    });
    on('study:stop', (d) => {
      const c = studyChannel(d.channelId);
      end(c.id);
    });
  }

  /** Sessions the user can see (for the ready payload). */
  const visible = (canSee) => Object.fromEntries([...sessions.keys()].filter(canSee).map((cid) => [cid, payload(cid)]));

  return { attach, end, visible };
};
