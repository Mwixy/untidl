// JSON-file persistence, split so a save only rewrites what changed:
//   data/core.json               users, tokens, relationships, channels, servers, invites, settings
//   data/messages/<channel>.json one file per channel's message history
// Everything lives in memory and is flushed to disk (debounced). Call save() after changing core
// data and save(channelId) after changing a message inside a channel's list.
const fs = require('fs');
const path = require('path');

const DIR = process.env.ACCORD_DATA || path.join(__dirname, '..', 'data');
const CORE = path.join(DIR, 'core.json');
const MSG_DIR = path.join(DIR, 'messages');
const LEGACY = path.join(DIR, 'db.json'); // single-file format used before the split

const data = {
  users: {},         // id -> user (with password hash)
  tokens: {},        // token -> userId
  sessions: {},      // token -> { ua, country, region, city, createdAt, lastSeen }
  relationships: {}, // userId -> { otherId: 'friend' | 'incoming' | 'outgoing' | 'blocked' }
  channels: {},      // id -> channel (dm, group, text, voice)
  servers: {},       // id -> server
  messages: {},      // channelId -> [message]   (stored per channel, see above)
  invites: {},       // code -> { serverId, createdBy }
  settings: {},      // app-wide settings (ticket counter, ...)
  tickets: {},       // id -> report / support ticket (see safety.js)
  modlog: [],        // staff actions
  awards: {},        // staff-run award events (see awards.js)
  activity: {},      // userId -> { day: { m, f } } message counts per day, for award rules
  ambassadorCodes: {}, // CODE -> { code, note, maxUses, uses, createdBy, createdAt } sign up without email
  announcements: [],  // staff announcements (see announce.js)
};

let coreDirty = false;
let timer = null;
const dirtyChannels = new Set();

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
function writeJson(file, value) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, file);
}
/**
 * The data as JSON, a bit at a time, with the server free to do other things in between: turning all of core.json into
 * text in one go took 600-950 ms, during which nobody got an answer. Each big list goes entry by entry, and `out` gets
 * what is ready about every 10 ms. What changes meanwhile may or may not be in this round; it marks core as changed, so
 * the next write has it.
 */
async function pieces(out, withMessages = false) {
  let buf = [], t = performance.now();
  const breath = async () => {
    if (performance.now() - t < 10) return;
    const text = buf.join('');
    buf = [];
    await out(text);
    await new Promise((r) => setImmediate(r));
    t = performance.now();
  };
  const { messages, ...core } = data;
  let first = true;
  buf.push('{');
  for (const key of Object.keys(core)) {
    const value = core[key];
    if (value === undefined) continue;
    buf.push(`${first ? '' : ','}${JSON.stringify(key)}:`);
    first = false;
    const list = Array.isArray(value);
    if (!value || typeof value !== 'object' || Object.keys(value).length < 50) { buf.push(JSON.stringify(value)); continue; }
    buf.push(list ? '[' : '{');
    let one = true;
    for (const k of Object.keys(value)) {
      const text = JSON.stringify(value[k]);
      if (text === undefined && !list) continue;
      buf.push(`${one ? '' : ','}${list ? '' : `${JSON.stringify(k)}:`}${text ?? 'null'}`);
      one = false;
      await breath();
    }
    buf.push(list ? ']' : '}');
    await breath();
  }
  buf.push('}');
  if (withMessages) for (const cid of Object.keys(data.messages)) { buf.push(JSON.stringify(data.messages[cid])); await breath(); }
  if (buf.length) await out(buf.join(''));
}
/** the whole of the data as text, a bit at a time (looking something up in it without holding the server up) */
const scan = (out) => pieces(out, true);

const channelFile = (cid) => path.join(MSG_DIR, String(cid).replace(/[^\w-]/g, '') + '.json');

function load() {
  if (fs.existsSync(CORE)) {
    Object.assign(data, readJson(CORE));
    data.messages = {};
    if (fs.existsSync(MSG_DIR)) {
      for (const f of fs.readdirSync(MSG_DIR)) {
        if (!f.endsWith('.json')) continue;
        try { data.messages[f.slice(0, -5)] = readJson(path.join(MSG_DIR, f)); } catch (e) { console.error('[store] bad message file', f, e.message); }
      }
    }
    for (const [cid, list] of Object.entries(data.messages)) {
      const c = data.channels?.[cid], last = list[list.length - 1];
      if (c && last?.id && (!c.lastMessageId || last.id > c.lastMessageId)) c.lastMessageId = last.id;
    }
  } else if (fs.existsSync(LEGACY)) {
    // one-time migration from the old single db.json
    Object.assign(data, readJson(LEGACY));
    coreDirty = true;
    const n = Object.keys(data.messages || {}).length;
    for (const cid of Object.keys(data.messages || {})) dirtyChannels.add(cid);
    flush();
    fs.renameSync(LEGACY, LEGACY + '.migrated');
    console.log(`[store] migrated db.json -> core.json + ${n} channel files`);
  }
}
try {
  load();
} catch (e) {
  // never start with empty data: the next save would overwrite what is on disk
  console.error('[store] failed to load data, not starting:', e);
  process.exit(1);
}

// Assigning or deleting a whole channel's list (new channel, bulk delete, channel removed)
// marks that channel's file dirty automatically.
data.messages = new Proxy(data.messages, {
  set(t, k, v) { t[k] = v; dirtyChannels.add(k); schedule(); return true; },
  deleteProperty(t, k) { delete t[k]; dirtyChannels.add(k); schedule(); return true; },
});

// Changes come in all the time (every clip watched, every login): the writes are spread out, everything changed
// meanwhile goes in the same write, and core.json is written a bit at a time (pieces). (An update or a normal stop
// writes everything at once: flush.)
// Changes that happen all the time and matter little if the last few seconds were lost in a crash (clip views,
// "last seen", read marks, message counters) are "light" (touch()): they go to disk with the next write, or within
// 30 seconds. Other changes are written within 5 seconds.
const GAP = 5000;
const LIGHT_GAP = 30000;
let lastFlush = 0, dueAt = 0;
const stats = { n: 0, ms: 0, max: 0 };
function schedule(light = false) {
  const at = Math.max(Date.now() + 400, lastFlush + (light ? LIGHT_GAP : GAP));
  if (timer && dueAt <= at) return;
  clearTimeout(timer);
  dueAt = at;
  timer = setTimeout(flushGently, at - Date.now());
}
/** a light change to core data (see above) */
function touch() {
  if (frozen) return;
  coreDirty = true;
  schedule(true);
}
/** Mark data as changed. Pass the channel id when a message in that channel changed. */
// (which code asks for core saves, counted to see what keeps the data file busy: see writeStats)
const callers = new Map();
function save(channelId) {
  if (frozen) return; // (handed over to the new server: it owns the files now)
  if (channelId != null) dirtyChannels.add(String(channelId));
  else {
    coreDirty = true;
    const at = (new Error().stack.split('\n')[2] || '').replace(/^\s*at\s*/, '').replace(/\(?[^\s(]*[\\/]server[\\/]/, '').replace(/\)$/, '');
    callers.set(at, (callers.get(at) || 0) + 1);
  }
  schedule();
}
// the write in progress, if any: a flush() meanwhile makes it stale, so it can't replace what flush() wrote
let writing = 0, round = 0;
async function writeCoreGently() {
  const mine = ++round;
  const tmp = CORE + '.gentle.tmp';
  writing = mine;
  try {
    const fh = await fs.promises.open(tmp, 'w');
    try { await pieces((text) => fh.write(text)); } finally { await fh.close(); }
    if (round === mine) await fs.promises.rename(tmp, CORE);
    else await fs.promises.rm(tmp, { force: true });
  } catch (e) {
    console.error('[store] writing core.json failed', e.message);
    coreDirty = true;
    schedule();
  } finally {
    if (writing === mine) writing = 0;
  }
}
/** what the timer does: messages as ever, core.json without holding the server up */
function flushGently() {
  timer = null;
  if (writing) return schedule(); // (one at a time)
  lastFlush = Date.now();
  const t0 = performance.now();
  writeChannels();
  note(performance.now() - t0);
  if (coreDirty) { coreDirty = false; writeCoreGently(); }
}
const note = (ms) => { stats.n++; stats.ms += ms; stats.max = Math.max(stats.max, ms); };
/** everything on disk now (an update, a stop, a backup) */
function flush() {
  if (frozen) return;
  clearTimeout(timer);
  timer = null;
  lastFlush = Date.now();
  const t0 = performance.now();
  if (coreDirty || writing) {
    round++; // (a write under way would be older than this one)
    writing = 0;
    coreDirty = false;
    const { messages, ...core } = data;
    writeJson(CORE, core);
  }
  writeChannels();
  note(performance.now() - t0);
}
function writeChannels() {
  fs.mkdirSync(MSG_DIR, { recursive: true });
  for (const cid of dirtyChannels) {
    const list = data.messages[cid];
    const file = channelFile(cid);
    if (list && list.length) writeJson(file, list);
    else fs.rmSync(file, { force: true });
  }
  dirtyChannels.clear();
}
/** how many writes since last asked, and how long they took (for the server log's "[slow]" line) */
function writeStats() {
  const r = { ...stats, callers: [...callers].sort((x, y) => y[1] - x[1]).slice(0, 6) };
  callers.clear();
  stats.n = 0; stats.ms = 0; stats.max = 0;
  return r;
}

// Sortable, fixed-length numeric string ids.
let seq = 0;
let last = 0;
function id() {
  const now = Date.now();
  if (now !== last) { last = now; seq = 0; }
  seq++;
  return String(now * 1000 + (seq % 1000));
}

// A restart without a gap (scripts/run.js): the old server writes everything down, then stops writing for good
// (frozen), and the new one starts from those files. thaw(): the new one failed to start, the old one goes on.
let frozen = false;
function freeze() { flush(); frozen = true; clearTimeout(timer); timer = null; }
function thaw() { frozen = false; }

const onExits = [];
/** run just before the server stops on a signal (who is in voice is written down, so calls carry on after) */
const onExit = (fn) => onExits.push(fn);
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (frozen) process.exit(0); // (handed over: nothing of ours may be written now)
    for (const fn of onExits) { try { fn(); } catch (e) { console.error('[exit]', e.message); } }
    try { flush(); } finally { process.exit(0); }
  });
}

module.exports = { data, save, touch, flush, scan, id, DIR, writeStats, onExit, freeze, thaw, isFrozen: () => frozen };
