// Round 178: save slots. A slot is this browser's own record of one learner: the learner id, the copy of the save,
// the place last entered and the title's landscape. Slot 1 keeps the keys as they always were, so a save made before
// slots is slot 1; slots 2 and 3 suffix them. Round 180: the opening message's dismissal is per slot too,
// so a new game greets the player again; (`parallang.learnerId.2`). Settings and display are shared by all slots.
// The game reads the slot chosen (SLOT_KEY) when the page loads; switching slots stores the choice and reloads.
// Round 181: each slot also keeps its game's language (`parallang.language`, a code the server plays). A slot without
// one plays the server's default, which is what every game before round 181 was (Italian).

export const SLOT_KEY = 'parallang.slot';
export const SLOT_COUNT = 3;
// Round 216: the learner's own account of their level (display.js's LEVELS), each game's own.
export const LEVEL_KEY = 'parallang.level';
// 2026-12-06 (the owner): the player's class (display.js's CLASSES), each game's own.
export const CLASS_KEY = 'parallang.class';
export const LANGUAGE_KEY = 'parallang.language';
// Round 218: the slot's share of the language once a level is said (the slider and "Follow my level" move it in this
// slot only), and the mark of a game made on this slot's title and not yet set out on (a reload still asks the level).
export const SHARE_KEY = 'parallang.share';
export const NEW_GAME_KEY = 'parallang.newGame';
// The mark of a new game whose language the player has chosen (on the title or in Save slots): the title asks the
// language first and the level after it. LANGUAGE_KEY alone does not say it, since the server's default is stored too.
export const LANGUAGE_SAID_KEY = 'parallang.languageSaid';
// 2026-12-07 (the owner): the player's own language for the slot's game (`de`), when it is not English. A slot without
// one is played from English, as every game before it was.
export const SOURCE_KEY = 'parallang.source';
// The mark of a new game whose player has said their own language (the title asks it after the language to learn).
export const SOURCE_SAID_KEY = 'parallang.sourceSaid';
export const SLOTTED_KEYS = Object.freeze([SOURCE_SAID_KEY, 'parallang.learnerId', 'parallang.save', 'parallang.placeId', 'parallang.title', 'parallang.welcomed', 'parallang.introsTold', LEVEL_KEY, CLASS_KEY, LANGUAGE_KEY, SHARE_KEY, NEW_GAME_KEY, LANGUAGE_SAID_KEY, SOURCE_KEY]);

const read = (storage, key) => { try { return storage?.getItem?.(key) ?? null; } catch { return null; } };

/** The slot in use, 1 to SLOT_COUNT (1 when none was chosen or the stored value is not one). */
export function currentSlot(storage) {
  const value = Number(read(storage, SLOT_KEY));
  return Number.isInteger(value) && value >= 1 && value <= SLOT_COUNT ? value : 1;
}

/** A per-learner key as slot `slot` stores it. */
export const keyIn = (key, slot) => (slot === 1 || !SLOTTED_KEYS.includes(key) ? key : `${key}.${slot}`);

/** `storage` as the game in slot `slot` sees it: the per-learner keys are the slot's own, every other key is shared. */
export function slottedStorage(storage, slot = currentSlot(storage)) {
  if (!storage) return storage;
  return {
    getItem: (key) => storage.getItem(keyIn(key, slot)),
    setItem: (key, value) => storage.setItem(keyIn(key, slot), value),
    removeItem: (key) => storage.removeItem?.(keyIn(key, slot)),
  };
}

/** What each slot holds, for the menu: [{ slot, current, used, language, savedAt, conversations, words }]. */
export function slotSummaries(storage) {
  const current = currentSlot(storage);
  return Array.from({ length: SLOT_COUNT }, (_, index) => {
    const slot = index + 1;
    const used = Boolean(read(storage, keyIn('parallang.learnerId', slot)));
    let copy = null;
    try { copy = JSON.parse(read(storage, keyIn('parallang.save', slot)) ?? 'null'); } catch { copy = null; }
    const save = copy?.save ?? null;
    return {
      slot, current: slot === current, used, language: read(storage, keyIn(LANGUAGE_KEY, slot)) || copy?.language || null,
      savedAt: typeof copy?.exportedAt === 'string' ? copy.exportedAt : null,
      conversations: Number.isInteger(save?.road?.step) ? save.road.step : null,
      words: save?.spellbook ? Object.keys(save.spellbook.words ?? {}).length + Object.keys(save.spellbook.phrases ?? {}).length : null,
    };
  });
}

/** Chooses the slot the next page load plays. */
export function chooseSlot(storage, slot) {
  if (!Number.isInteger(slot) || slot < 1 || slot > SLOT_COUNT) return false;
  try { storage?.setItem?.(SLOT_KEY, String(slot)); return true; } catch { return false; }
}

/** The learner id a slot holds, or null. */
export const learnerOf = (storage, slot) => read(storage, keyIn('parallang.learnerId', slot)) || null;

/**
 * Empties a slot: its next load starts a new game. Round 179: the slot in use too (that is starting over), when
 * `current` is allowed.
 */
export function clearSlot(storage, slot, { current = false } = {}) {
  if (!Number.isInteger(slot) || slot < 1 || slot > SLOT_COUNT || (slot === currentSlot(storage) && !current)) return false;
  for (const key of SLOTTED_KEYS) { try { storage?.removeItem?.(keyIn(key, slot)); } catch { /* private mode */ } }
  return true;
}

/** Round 181: sets the language of slot `slot`'s game (an empty slot's next game, or the game it holds). */
// 2026-12-07: and the player's own language, when one is given (English or none: the key is removed). Given, it is
// said, and the title does not ask it again.
export function setSlotLanguage(storage, slot, code, source = undefined) {
  if (!Number.isInteger(slot) || slot < 1 || slot > SLOT_COUNT || typeof code !== 'string' || !code) return false;
  try {
    storage?.setItem?.(keyIn(LANGUAGE_KEY, slot), code);
    if (source && source !== 'en') storage?.setItem?.(keyIn(SOURCE_KEY, slot), source);
    else storage?.removeItem?.(keyIn(SOURCE_KEY, slot));
    if (source !== undefined) storage?.setItem?.(keyIn(SOURCE_SAID_KEY, slot), '1');
    else storage?.removeItem?.(keyIn(SOURCE_SAID_KEY, slot));
    storage?.setItem?.(keyIn(LANGUAGE_SAID_KEY, slot), '1'); // chosen: the title goes on to the level
    return true;
  } catch { return false; }
}
