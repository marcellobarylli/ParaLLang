// The cards that explain a waiting game the first time it is played in a game: the breathing (round 214, the owner's
// lines of round 218) and Word Pop, "Word Hockey" (rounds 238 and 241). Each is shown once per save slot. Their text
// was a guidebook entry until the guidebook was removed (the owner, 2026-12-06); the slot now remembers what was told.
export const INTROS_KEY = 'parallang.introsTold';

export const INTROS = Object.freeze({
  breath_wait: Object.freeze({
    id: 'the_breath',
    title: 'A breath while you wait',
    segments: [{ text: 'The world is fast. Sometimes it is good to be slow. Nobody here answers at once, and the wait is for breathing. A light swells: hold the panel, anywhere, and breathe in with it. Feel your belly expand. Where the ring glows, let go of the tap as you let go of the breath, and breathe out as the light sinks. Hold the tap once more with the following in-breath, where the ring glows next.' }],
  }),
  pop_wait: Object.freeze({
    id: 'word_hockey',
    title: 'Word Hockey',
    segments: [{ text: 'Play this while the reply is loading. Shoot the word using its matching translation. Hold to pick up, release to throw. Try bank shots and adding spin for extra points. Once the reply is ready, the next pop shows it.' }],
  }),
});

/** The events whose card this slot has shown. */
export function introsToldIn(storage) {
  try {
    const value = JSON.parse(storage?.getItem?.(INTROS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((event) => Object.hasOwn(INTROS, event)) : [];
  } catch { return []; }
}

/** The card for `event` if the game has not shown it yet, else null. */
export const introAhead = (state, event) => (state.introsTold?.includes(event) ? null : INTROS[event] ?? null);
