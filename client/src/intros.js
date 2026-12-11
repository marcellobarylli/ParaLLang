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
  // 2026-12-10 (the owner): the class games get a card too, shown just before the first one is played.
  slash_wait: Object.freeze({
    id: 'word_slash',
    title: 'Word Slash',
    segments: [{ text: 'Translate the word above your opponent by tapping the correct answer at the bottom. Be fast to strike. Too slow or wrong, and you get hit.' }],
  }),
  throw_wait: Object.freeze({
    id: 'word_pop_3d',
    title: 'Word Pop 3D',
    segments: [{ text: 'A word appears above your opponent. Flick the shuriken with its translation at them. Circle your thumb to curve it. Miss, and you get hit.' }],
  }),
  // 2026-12-11 (the owner): the Monk's breathing, told as briefly as the other classes' games.
  monk_wait: Object.freeze({
    id: 'monk_breath',
    title: 'Breathing',
    segments: [{ text: 'Hold the screen to breathe in, let go to breathe out, each as the ring glows. A perfect breath fills half a heart.' }],
  }),
});

// 2026-12-10 (the owner): the rules that stood in small grey type under the objectives, shown once as a card at the
// first conversation (how to answer) and the first duel (how a blow is blocked and struck). Their text names the
// language, the character and the class's weapon, so it is built when shown (rulesCard).
export const RULES_EVENTS = Object.freeze(['answer_rules', 'duel_rules', 'harmony_rules']);

/**
 * The rules card still to show for this conversation, or null: `answer` and `duel` say which parts are due. Returns
 * { title, events, sections: [{ heading, lines }] }, `events` being what to mark told once it is read.
 */
// 2026-12-11 (the owner): `monk`, the Monk's meeting in harmony, told by its own event (harmony_rules) in place of the
// duel's.
export function rulesCard({ answer = false, duel = false, ninja = false, monk = false, languageName = 'the language', name = 'them' }) {
  if (!answer && !duel) return null;
  const sections = [];
  if (answer) {
    sections.push({ heading: 'Answering', lines: [
      'The Objective box says what your answer should do.',
      `Try to answer as much as possible in ${languageName}. You can say the rest in English.`,
    ] });
  }
  if (duel && monk) {
    sections.push({ heading: 'The meeting', lines: [
      'Nobody loses a heart. Both sides\' hearts fill with a golden glow.',
      `Your hearts: each thing the Objective asks, done in ${languageName} or in English, fills one.`,
      `Critical: what you say in ${languageName} primes a critical (✦ Critical primed).`,
      `Their hearts: ask ${name} a question to fill one. Asked in ${languageName} with a critical primed, it fills two.`,
      'A perfect breath while you wait fills half a heart. The meeting is complete when both sides are full.',
    ] });
  } else if (duel) {
    sections.push({ heading: 'The duel', lines: [
      `${ninja ? 'Dodge' : 'Block'}: do everything the Objective asks, in ${languageName} or in English. Each thing not done costs you a heart.`,
      `Critical: what you say in ${languageName} primes a critical (✦ Critical primed).`,
      `${ninja ? 'Throw' : 'Strike'}: ask ${name} a question to ${ninja ? 'throw a shuriken' : 'strike'}. Asked in ${languageName} with a critical primed, it hits twice.`,
      'While you wait for the reply, the mini game takes at most half a heart from each side.',
    ] });
  }
  return {
    title: answer && duel ? 'How a conversation works' : answer ? 'How to answer' : monk ? 'How the meeting works' : 'How the duel works',
    events: [...(answer ? ['answer_rules'] : []), ...(duel ? [monk ? 'harmony_rules' : 'duel_rules'] : [])],
    sections,
  };
}

/** The events whose card this slot has shown. */
export function introsToldIn(storage) {
  try {
    const value = JSON.parse(storage?.getItem?.(INTROS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((event) => Object.hasOwn(INTROS, event) || RULES_EVENTS.includes(event)) : [];
  } catch { return []; }
}

/** Whether the game has shown the card for `event`. */
export const introTold = (state, event) => state.introsTold?.includes(event) === true;

/** The card for `event` if the game has not shown it yet, else null. */
export const introAhead = (state, event) => (state.introsTold?.includes(event) ? null : INTROS[event] ?? null);
