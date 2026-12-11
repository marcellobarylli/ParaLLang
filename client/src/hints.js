// 2026-12-10 (the owner): hints shown while something loads (a walk to the next site, a character getting ready to
// talk, the road being found). Each loading screen shows one. The first two of a page's life are fixed: the game
// guide, then the critical. After them one is drawn at random from the whole pool, never the one shown just before.

export const GUIDE_HINT = 'You can ask about any game mechanic in the menu, under Game guide. It is the game’s own assistant.';
export const CRITICAL_HINT = 'Say something in the language you are learning and you prime a critical (✦ Critical primed). Then ask a question in that language: it hits twice. A blow that gets through loses the primed critical.';

export const HINTS = Object.freeze([
  GUIDE_HINT,
  CRITICAL_HINT,
  'Your answer strikes only when it asks a question. Without one it can block a blow, but it never lands one.',
  'Tap a word under a character’s line to see what it means. Translate sentence shows the whole line in English.',
  'Under a correction, Put it in the reply box copies the corrected sentence into your answer, ready to send.',
  'The words you meet go into your Spellbook. Open it from the menu to review the ones that are due.',
  'The mini games draw their words from your Spellbook, so the words you meet come back while you wait.',
  'Every mini game can be played on its own from the menu, under Minigames.',
  'In Word Slash, speed decides it: the right answer within a second strikes; within two seconds the blades only clash.',
  'In Word Pop 3D, circle your thumb while you hold a shuriken. A spun shuriken curves in flight.',
  'You can change classes whenever you like, in the menu under Class.', // 2026-12-11 (the owner)
  'The Monk fights nobody: your answers fill your hearts, your questions fill theirs. The meeting ends when both are full.',
  'As the Monk, breathe with the ring while you wait. A perfect breath fills half a heart.',
  'With no hearts left you are beaten, and the conversation starts again from the top.',
  'Once a conversation is over, Keep chatting lets you go on talking. Nothing is counted, and the character may tell you a secret.',
  'The 🔊 beside a line reads it again in the character’s voice.',
  'You can speak your answer: tap the microphone in the reply box.',
  'On a keyboard, Shift+Enter starts a new line in your answer and Enter sends it.',
]);

let shown = 0;
let last = null;

/** The next hint to show. `random` is for the tests. */
export function nextHint(random = Math.random) {
  const index = shown;
  shown += 1;
  let hint;
  if (index === 0) hint = GUIDE_HINT;
  else if (index === 1) hint = CRITICAL_HINT;
  else {
    const pool = HINTS.filter((entry) => entry !== last);
    hint = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  }
  last = hint;
  return hint;
}

/** Starts the count again (for the tests). */
export function resetHints() {
  shown = 0;
  last = null;
}
