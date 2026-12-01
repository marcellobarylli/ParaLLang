// Round 257: the players the server has seen, and the public demo's spending.
//
// A player is counted by a keyed hash of their IP address (HMAC-SHA256 with PARALLANG_STATS_SALT, cut to 16 hex
// characters); the address itself is never stored or logged. Per hash: the first and last day seen, the accesses used
// (owner, friend, demo), the conversations finished (spoken with the model, or played as Word Pop) and the furthest
// step on the road.
//
// The demo: a visitor without the friend code has DEMO.conversations conversations with the model per game (learner)
// and per hashed address a day, and all demo visitors together DEMO.dailyCap a day. A conversation is spent when its
// greeting is written; starting the same conversation over does not spend again (`key`).
//
// The ledger is one JSON file next to the saves, written at most every `writeMs` and at shutdown. With the GitHub
// saves configured it is also kept on the saves branch and read back at start, since Render's free disk is lost
// whenever the server sleeps.
import { createHmac, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const DEMO = Object.freeze({ conversations: 3, perAddressDay: 3, dailyCap: 100, turns: 12 });
const KEPT_DAYS = 3;
const KEPT_LEARNERS = 5000;

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const positive = (value, fallback) => (Number.isInteger(Number(value)) && Number(value) >= 0 && String(value).trim() !== '' ? Number(value) : fallback);

/** The demo's limits from the environment (DEMO_CONVERSATIONS, DEMO_DAILY_CAP, DEMO_TURNS), else the defaults. */
export function demoLimits(env = process.env) {
  const conversations = positive(env.DEMO_CONVERSATIONS, DEMO.conversations);
  return { conversations, perAddressDay: conversations, dailyCap: positive(env.DEMO_DAILY_CAP, DEMO.dailyCap), turns: positive(env.DEMO_TURNS, DEMO.turns) };
}

/**
 * The address a request came from. Behind Cloudflare (the hosted server on Render) it is CF-Connecting-IP, which
 * Cloudflare sets itself; anywhere else the socket's own address (a header there could be anything the client sent).
 */
export function clientAddress(req, { cloudflare = false } = {}) {
  const forwarded = cloudflare ? String(req.get?.('CF-Connecting-IP') ?? '').trim() : '';
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

const emptyData = () => ({ version: 1, players: {}, demo: { days: {}, learners: {} } });

export class PlayerLedger {
  constructor({ file = null, key = null, remote = null, remotePath = 'stats/players.json', limits = DEMO, clock = () => Date.now(), writeMs = 10_000, logger = console } = {}) {
    // Without a key of the owner's, a random one: the counts then do not join across restarts (said at start).
    this.key = key || randomBytes(32).toString('hex');
    Object.assign(this, { file, remote, remotePath, limits: { ...DEMO, ...limits }, clock, writeMs, logger });
    this.data = emptyData();
    this.timer = null;
    this.dirty = false;
    this.readFile();
  }

  readFile() {
    if (!this.file) return;
    try { this.merge(JSON.parse(readFileSync(this.file, 'utf8'))); } catch { /* none yet, or unreadable: start empty */ }
  }

  /** The copy on GitHub, read once at start and merged in (the larger of each count wins). */
  async load() {
    if (!this.remote) return;
    try { this.merge(await this.remote.read(this.remotePath)); } catch (error) { this.logger.error?.(`Player counts not read from GitHub: ${error.message}`); }
  }

  merge(other) {
    if (!other || typeof other !== 'object' || other.version !== 1) return;
    for (const [hash, theirs] of Object.entries(other.players ?? {})) {
      const ours = this.data.players[hash];
      this.data.players[hash] = !ours ? theirs : {
        first: [ours.first, theirs.first].sort()[0], last: [ours.last, theirs.last].sort().at(-1),
        access: [...new Set([...(ours.access ?? []), ...(theirs.access ?? [])])],
        spoken: Math.max(ours.spoken ?? 0, theirs.spoken ?? 0), popped: Math.max(ours.popped ?? 0, theirs.popped ?? 0), step: Math.max(ours.step ?? 0, theirs.step ?? 0),
      };
    }
    for (const [day, theirs] of Object.entries(other.demo?.days ?? {})) {
      const ours = this.data.demo.days[day] ?? { total: 0, addresses: {} };
      const addresses = { ...ours.addresses };
      for (const [hash, n] of Object.entries(theirs.addresses ?? {})) addresses[hash] = Math.max(addresses[hash] ?? 0, n);
      this.data.demo.days[day] = { total: Math.max(ours.total, theirs.total ?? 0), addresses };
    }
    for (const [learnerId, theirs] of Object.entries(other.demo?.learners ?? {})) {
      const ours = this.data.demo.learners[learnerId];
      const turns = { ...(theirs.turns ?? {}) };
      for (const [key, n] of Object.entries(ours?.turns ?? {})) turns[key] = Math.max(turns[key] ?? 0, n);
      this.data.demo.learners[learnerId] = { keys: [...new Set([...(ours?.keys ?? []), ...(theirs.keys ?? [])])], turns };
    }
  }

  hash(address) { return createHmac('sha256', this.key).update(String(address)).digest('hex').slice(0, 16); }

  player(hash) {
    const today = dayOf(this.clock());
    const record = this.data.players[hash] ??= { first: today, last: today, access: [], spoken: 0, popped: 0, step: 0 };
    return record;
  }

  /** A request from this address with this access: the hash it is counted under. */
  seen(address, access) {
    const hash = this.hash(address);
    const record = this.player(hash);
    const today = dayOf(this.clock());
    const changed = record.last !== today || !record.access.includes(access);
    record.last = today;
    if (!record.access.includes(access)) record.access.push(access);
    if (changed) this.touch();
    return hash;
  }

  /** A conversation finished: spoken with the model, or played as Word Pop; `step` is the road's count after it. */
  finished(hash, { pop = false, step = null } = {}) {
    if (!hash) return;
    const record = this.player(hash);
    if (pop) record.popped += 1; else record.spoken += 1;
    if (Number.isInteger(step)) record.step = Math.max(record.step, step);
    this.touch();
  }

  day() {
    const today = dayOf(this.clock());
    return (this.data.demo.days[today] ??= { total: 0, addresses: {} });
  }

  /** What is left of a demo game's conversations; `saved` is the keys its save holds (an older copy may hold fewer). */
  demoLeft(learnerId, saved = []) {
    const keys = new Set([...(this.data.demo.learners[learnerId]?.keys ?? []), ...saved]);
    return { left: Math.max(0, this.limits.conversations - keys.size), limit: this.limits.conversations, keys: [...keys] };
  }

  /**
   * May this demo game open a conversation with the model now? A conversation already spent (`key`) may always be
   * opened again. Otherwise the game, the address and the day must each have one left; when they do it is spent.
   */
  demoSpend(learnerId, hash, key, saved = []) {
    const { keys } = this.demoLeft(learnerId, saved);
    if (keys.includes(key)) return { granted: true, keys };
    const day = this.day();
    if (keys.length >= this.limits.conversations) return { granted: false, why: 'game', keys };
    if (hash && (day.addresses[hash] ?? 0) >= this.limits.perAddressDay) return { granted: false, why: 'address', keys };
    if (day.total >= this.limits.dailyCap) return { granted: false, why: 'day', keys };
    day.total += 1;
    if (hash) day.addresses[hash] = (day.addresses[hash] ?? 0) + 1;
    const learners = this.data.demo.learners;
    learners[learnerId] = { ...learners[learnerId], keys: [...keys, key] };
    const ids = Object.keys(learners);
    if (ids.length > KEPT_LEARNERS) for (const id of ids.slice(0, ids.length - KEPT_LEARNERS)) delete learners[id];
    this.touch();
    return { granted: true, keys: [...keys, key] };
  }

  /** One more model turn in this demo conversation, if it has one left (false when it has had DEMO.turns). */
  demoTurn(learnerId, key) {
    const record = this.data.demo.learners[learnerId] ??= { keys: [] };
    const turns = record.turns ??= {};
    if ((turns[key] ?? 0) >= this.limits.turns) return false;
    turns[key] = (turns[key] ?? 0) + 1;
    this.touch();
    return true;
  }

  /** The owner's view (GET /api/stats). */
  stats() {
    const players = Object.values(this.data.players);
    const count = (test) => players.filter(test).length;
    const byFirstDay = {};
    for (const record of players) byFirstDay[record.first] = (byFirstDay[record.first] ?? 0) + 1;
    const finished = (record) => (record.spoken ?? 0) + (record.popped ?? 0);
    const today = this.data.demo.days[dayOf(this.clock())] ?? { total: 0, addresses: {} };
    return {
      uniquePlayers: players.length,
      byAccess: { owner: count((r) => r.access.includes('owner')), friend: count((r) => r.access.includes('friend')), demo: count((r) => r.access.includes('demo')) },
      byFirstDay: Object.fromEntries(Object.entries(byFirstDay).sort()),
      byConversationsFinished: { none: count((r) => finished(r) === 0), '1-2': count((r) => finished(r) >= 1 && finished(r) <= 2), '3-5': count((r) => finished(r) >= 3 && finished(r) <= 5), '6+': count((r) => finished(r) >= 6) },
      furthestStep: players.reduce((most, r) => Math.max(most, r.step ?? 0), 0),
      demoToday: { conversations: today.total, cap: this.limits.dailyCap, addresses: Object.keys(today.addresses).length },
      demoLimits: { ...this.limits },
      kept: this.remote ? 'disk and GitHub' : this.file ? 'disk only (lost when the server restarts)' : 'memory only',
    };
  }

  touch() {
    this.dirty = true;
    if (this.timer || !(this.file || this.remote)) return;
    this.timer = setTimeout(() => { this.timer = null; this.flush().catch(() => {}); }, this.writeMs);
    this.timer.unref?.();
  }

  prune() {
    const days = Object.keys(this.data.demo.days).sort();
    for (const day of days.slice(0, Math.max(0, days.length - KEPT_DAYS))) delete this.data.demo.days[day];
  }

  async flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.dirty) return;
    this.dirty = false;
    this.prune();
    const text = `${JSON.stringify(this.data)}\n`;
    if (this.file) {
      try {
        mkdirSync(dirname(this.file), { recursive: true });
        writeFileSync(`${this.file}.tmp`, text);
        renameSync(`${this.file}.tmp`, this.file);
      } catch (error) { this.logger.error?.(`Player counts not written: ${error.message}`); }
    }
    if (this.remote) {
      try { await this.remote.write(this.remotePath, this.data, 'Player counts [skip ci]'); }
      catch (error) { this.dirty = true; this.logger.error?.(`Player counts not written to GitHub: ${error.message}`); }
    }
  }
}
