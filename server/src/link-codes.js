// Device link codes (2026-12-02, the owner, no round): a run played on a second device. The device that holds the run
// asks for a short code; another device types it and from then on plays the same learner, so both play the same run
// on the server. A code is good for ten minutes and one use, and a run has one live code at a time (a new one
// replaces the old). Codes are kept in memory only: a restart of the server loses them, and the player makes another.
//
// The code stands for the learner id, which is the key to the run, so wrong guesses are limited per address (by the
// same keyed hash the player ledger uses when there is one; the address itself is not kept).
import { randomInt } from 'node:crypto';

// No 0/O, 1/I/L: a code read off one screen and typed on another.
export const LINK_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LINK_LENGTH = 6;
export const LINK_TTL_MS = 10 * 60_000;
export const LINK_GUESSES = Object.freeze({ allowed: 10, windowMs: 10 * 60_000 });

/** A code as typed (any case, with spaces or dashes) in its stored form, or null when it cannot be one. */
export function normalizeLinkCode(value) {
  const code = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === LINK_LENGTH && [...code].every((char) => LINK_ALPHABET.includes(char)) ? code : null;
}

/** The code as shown: two halves of three. */
export const formatLinkCode = (code) => `${code.slice(0, 3)}-${code.slice(3)}`;

// The game's own settings this browser keeps for the slot (level, share of the language, place last entered, and the
// player's class since 2026-12-06), sent
// along so the other device plays the game as it was set. Small strings only.
function slotSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const kept = {};
  for (const key of ['level', 'share', 'placeId', 'heroClass']) {
    if (typeof value[key] === 'string' && value[key].length <= 200) kept[key] = value[key];
  }
  return kept;
}

export class LinkCodes {
  constructor({ clock = () => Date.now(), ttlMs = LINK_TTL_MS, guesses = LINK_GUESSES, random = (n) => randomInt(n) } = {}) {
    Object.assign(this, { clock, ttlMs, guesses, random });
    this.codes = new Map(); // code -> { learnerId, language, slot, expiresAt }
    this.misses = new Map(); // address key -> [times of wrong guesses]
  }

  sweep(now = this.clock()) {
    for (const [code, entry] of this.codes) if (entry.expiresAt <= now) this.codes.delete(code);
    for (const [who, times] of this.misses) {
      const recent = times.filter((time) => now - time < this.guesses.windowMs);
      if (recent.length) this.misses.set(who, recent); else this.misses.delete(who);
    }
  }

  /** A new code for the learner's run in `language`; the run's earlier code, if any, stops working. */
  // 2026-12-07: `source` is the player's own language when it is not English (a German game names it).
  create({ learnerId, language, source = null, slot = null }) {
    const now = this.clock();
    this.sweep(now);
    for (const [code, entry] of this.codes) if (entry.learnerId === learnerId && entry.language === language && entry.source === source) this.codes.delete(code);
    let code;
    do { code = Array.from({ length: LINK_LENGTH }, () => LINK_ALPHABET[this.random(LINK_ALPHABET.length)]).join(''); } while (this.codes.has(code));
    const expiresAt = now + this.ttlMs;
    this.codes.set(code, { learnerId, language, source, slot: slotSettings(slot), expiresAt });
    return { code: formatLinkCode(code), expiresAt: new Date(expiresAt).toISOString() };
  }

  /** Whether `who` has used up its wrong guesses for now. */
  blocked(who) {
    this.sweep();
    return (this.misses.get(who)?.length ?? 0) >= this.guesses.allowed;
  }

  /** The run a code stands for, used up by this call; null (and a wrong guess counted for `who`) when there is none. */
  redeem(value, who = 'unknown') {
    const now = this.clock();
    this.sweep(now);
    const code = normalizeLinkCode(value);
    const entry = code ? this.codes.get(code) : null;
    if (!entry) {
      this.misses.set(who, [...(this.misses.get(who) ?? []), now]);
      return null;
    }
    this.codes.delete(code);
    return { learnerId: entry.learnerId, language: entry.language, ...(entry.source ? { source: entry.source } : {}), slot: { ...entry.slot } };
  }
}
