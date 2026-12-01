// Competitions: staff-run art contests on Home → Competitions. People upload photos of their work; the judges
// (accounts named by staff) and staff pick 1st / 2nd / 3rd and announce the winners, who are told at once.
//   phases: draft → upcoming → active (entries open) → judging (after the end) → ended (winners announced)
//
// D.contests[id] = { id, title, description, image, prizes: [1st, 2nd, 3rd], judges: [uid], startsAt, endsAt,
//   publicEntries (everyone can see every entry; otherwise only your own, until the winners are announced),
//   perUser (entries per person), rules, published, createdBy, createdAt,
//   entries: { id: { id, uid, image, title, at } }, places: [entryId | null, × 3], announcedAt }
const DAY = 86400e3;

module.exports = function contests(ctx) {
  const { D, store, io, fail, str, safety, imageData, releaseMedia, findByName } = ctx;
  D.contests ||= {};

  const phase = (c, now = Date.now()) => (!c.published ? 'draft' : now < c.startsAt ? 'upcoming' : now < c.endsAt ? 'active' : c.announcedAt ? 'ended' : 'judging');
  const manager = (uid) => safety.can(uid, 'contests');
  const judges = (c, uid) => c.judges.includes(uid) || manager(uid);
  const brief = (id) => {
    const u = D.users[id];
    return u && !u.deleted ? { id: u.id, username: u.username, displayName: u.displayName || null, avatar: u.avatar || null, avatarColor: u.avatarColor } : null;
  };
  const changed = () => io.emit('contests');

  /** the entries this person may see: all of them for judges, staff and public contests; otherwise their own (and the winners once announced) */
  function visible(c, uid) {
    const all = Object.values(c.entries).filter((e) => D.users[e.uid] && !D.users[e.uid].deleted).sort((a, b) => a.at - b.at);
    if (judges(c, uid) || c.publicEntries) return all;
    return all.filter((e) => e.uid === uid || (c.announcedAt && c.places.includes(e.id)));
  }
  function out(c, uid) {
    const ph = phase(c);
    const judge = judges(c, uid);
    const places = judge || c.announcedAt; // (the picks stay hidden until they are announced)
    const mine = Object.values(c.entries).filter((e) => e.uid === uid).length;
    return {
      id: c.id, title: c.title, description: c.description, image: c.image || null, prizes: c.prizes, rules: c.rules,
      startsAt: c.startsAt, endsAt: c.endsAt, publicEntries: c.publicEntries, perUser: c.perUser, phase: ph, announcedAt: c.announcedAt || null,
      judges: c.judges.map(brief).filter(Boolean), entryCount: Object.keys(c.entries).length, mine,
      entries: visible(c, uid).map((e) => ({ id: e.id, image: e.image, title: e.title, at: e.at, user: brief(e.uid), mine: e.uid === uid, place: places ? c.places.indexOf(e.id) + 1 : 0 })),
      canJudge: judge, isJudge: c.judges.includes(uid), manager: manager(uid),
      ...(manager(uid) ? { published: !!c.published } : {}),
    };
  }
  const get = (id, uid) => {
    const c = D.contests[id];
    if (!c || (!c.published && !manager(uid))) fail('Competition not found.');
    return c;
  };

  function clean(d, old = {}, uid) {
    const time = (v, def) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : def);
    const prizes = Array.isArray(d.prizes) ? d.prizes : old.prizes || [];
    const names = Array.isArray(d.judges) ? d.judges : null;
    let judgeIds = old.judges || [];
    if (names) {
      judgeIds = [];
      for (const n of names.slice(0, 10)) {
        const name = str(n, 40).replace(/^@/, '').toLowerCase();
        if (!name) continue;
        const u = findByName(name);
        if (!u || u.deleted) fail(`There is no account called @${name}.`);
        if (!judgeIds.includes(u.id)) judgeIds.push(u.id);
      }
    }
    const c = {
      title: str(d.title ?? old.title, 80),
      description: str(d.description ?? old.description, 1500),
      prizes: [0, 1, 2].map((i) => str(prizes[i] ?? '', 120)),
      judges: judgeIds,
      startsAt: time(d.startsAt ?? old.startsAt, Date.now()),
      endsAt: time(d.endsAt ?? old.endsAt, Date.now() + 7 * DAY),
      publicEntries: 'publicEntries' in d ? !!d.publicEntries : old.publicEntries ?? true,
      perUser: Math.max(1, Math.min(5, Math.round(Number(d.perUser ?? old.perUser)) || 1)),
      rules: str(d.rules ?? old.rules, 5000),
      image: 'image' in d ? imageData(d.image, 4 * 1024 * 1024, uid) : old.image || null,
    };
    if (!c.title) fail('Please give the competition a title.');
    if (!c.prizes[0]) fail('Please write the prize for 1st place.');
    if (c.endsAt <= c.startsAt) fail('The end time must be after the start time.');
    return c;
  }

  function attach(socket, on, uid) {
    on('contests:list', () => ({
      contests: Object.values(D.contests).filter((c) => c.published || manager(uid)).sort((a, b) => b.startsAt - a.startsAt).map((c) => out(c, uid)),
      manager: manager(uid),
    }));

    // ---- taking part
    on('contests:enter', (d) => {
      const c = get(d.id, uid), u = D.users[uid];
      if (phase(c) !== 'active') fail('This competition is not taking entries right now.');
      if (judges(c, uid)) fail('Judges and the staff who run competitions cannot enter them.');
      if (!u.email && !u.ambassadorCode) fail('Add an email address in Settings to enter competitions.');
      safety.checkNotMuted(uid);
      if (Object.values(c.entries).filter((e) => e.uid === uid).length >= c.perUser) fail(c.perUser === 1 ? 'You have already entered. Remove your entry to send a different one.' : `You can send up to ${c.perUser} entries.`);
      const image = imageData(d.image, 5 * 1024 * 1024, uid);
      if (!image) fail('Choose a photo of your work.');
      const e = { id: store.id(), uid, image, title: str(d.title, 80), at: Date.now() };
      c.entries[e.id] = e;
      store.save();
      changed();
      return { contest: out(c, uid) };
    });
    on('contests:withdraw', (d) => {
      const c = get(d.id, uid);
      const e = c.entries[d.entryId];
      if (!e || e.uid !== uid) fail('Entry not found.');
      if (phase(c) !== 'active') fail('Entries can only be removed while the competition is open.');
      delete c.entries[e.id];
      c.places = c.places.map((p) => (p === e.id ? null : p));
      store.save();
      releaseMedia(e.image);
      changed();
      return { contest: out(c, uid) };
    });

    // ---- judging (the judges and staff)
    on('contests:place', (d) => {
      const c = get(d.id, uid);
      if (!judges(c, uid)) fail("You don't have permission to do that.");
      if (c.announcedAt) fail('The winners have already been announced.');
      const place = Math.round(Number(d.place)) || 0;
      if (place < 0 || place > 3) fail('Choose 1st, 2nd or 3rd place.');
      if (d.entryId && !c.entries[d.entryId]) fail('Entry not found.');
      c.places = c.places.map((p) => (p === d.entryId ? null : p)); // (an entry has one place at most)
      if (place) c.places[place - 1] = d.entryId;
      store.save();
      changed();
      return { contest: out(c, uid) };
    });
    on('contests:announce', (d) => {
      const c = get(d.id, uid);
      if (!judges(c, uid)) fail("You don't have permission to do that.");
      if (phase(c) !== 'judging') fail(c.announcedAt ? 'The winners have already been announced.' : 'Winners can be announced after the competition ends.');
      if (!c.places[0]) fail('Pick the 1st place first.');
      c.announcedAt = Date.now();
      store.save();
      c.places.forEach((entryId, i) => {
        const e = entryId && c.entries[entryId];
        if (e) safety.notify(e.uid, 'contest_won', '', { contestId: c.id, title: c.title, place: i + 1, prize: c.prizes[i] || '' });
      });
      safety.log(uid, 'contest_announce', 'contest', c.id, '', c.title);
      changed();
      return { contest: out(c, uid) };
    });

    // ---- running them (staff with the "contests" permission)
    const staff = (ev, fn) => on(ev, (d) => {
      if (!manager(uid)) fail("You don't have permission to do that.");
      return fn(d);
    });
    staff('contests:save', (d) => {
      const old = d.id ? D.contests[d.id] : null;
      if (d.id && !old) fail('Competition not found.');
      const oldImage = old?.image;
      const fields = clean(d, old || {}, uid);
      const c = old ? Object.assign(old, fields) : { id: store.id(), ...fields, published: false, createdBy: uid, createdAt: Date.now(), entries: {}, places: [null, null, null], announcedAt: null };
      D.contests[c.id] = c;
      store.save();
      if (oldImage && oldImage !== c.image) releaseMedia(oldImage);
      if (d.publish) c.published = true;
      store.save();
      safety.log(uid, old ? 'contest_edit' : 'contest_create', 'contest', c.id, '', c.title);
      changed();
      return { contest: out(c, uid) };
    });
    staff('contests:publish', (d) => {
      const c = get(d.id, uid);
      c.published = d.published !== false;
      store.save();
      safety.log(uid, c.published ? 'contest_publish' : 'contest_unpublish', 'contest', c.id, '', c.title);
      changed();
      return { contest: out(c, uid) };
    });
    staff('contests:end', (d) => { // (end it now: entries close and judging starts)
      const c = get(d.id, uid);
      c.endsAt = Math.min(c.endsAt, Date.now());
      if (c.startsAt > c.endsAt) c.startsAt = c.endsAt - 1;
      store.save();
      changed();
      return { contest: out(c, uid) };
    });
    staff('contests:remove-entry', (d) => {
      const c = get(d.id, uid);
      const e = c.entries[d.entryId];
      if (!e) fail('Entry not found.');
      delete c.entries[e.id];
      c.places = c.places.map((p) => (p === e.id ? null : p));
      store.save();
      releaseMedia(e.image);
      safety.log(uid, 'contest_remove_entry', 'user', e.uid, str(d.reason, 300), c.title);
      changed();
      return { contest: out(c, uid) };
    });
    staff('contests:delete', (d) => {
      const c = get(d.id, uid);
      delete D.contests[c.id];
      store.save();
      releaseMedia(c.image, ...Object.values(c.entries).map((e) => e.image));
      safety.log(uid, 'contest_delete', 'contest', c.id, '', c.title);
      changed();
    });
  }

  /** an account is deleted or banned: its entries go too */
  function forget(uid) {
    const files = [];
    for (const c of Object.values(D.contests)) {
      for (const e of Object.values(c.entries)) {
        if (e.uid !== uid) continue;
        files.push(e.image);
        delete c.entries[e.id];
        c.places = c.places.map((p) => (p === e.id ? null : p));
      }
      c.judges = c.judges.filter((j) => j !== uid);
    }
    if (files.length) { store.save(); releaseMedia(...files); }
  }

  return { attach, forget };
};
