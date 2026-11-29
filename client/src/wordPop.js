// Round 228: Word Pop, the default of "While you wait". A word of the Spellbook, in the language or in English, drifts
// left and right at the top of the field like the ball of a game of pong. Three boxes rest at the bottom, each with a
// translation; one is right. A box is dragged about the lower half and let go with the speed of the thumb, as in air
// hockey: it slides, slows and rebounds off the four walls. The right one pops the word when it meets it; a wrong one
// passes through it. A pop after a rebound off a wall is a bank shot, and its pop is grander. Then a new word comes.
// When the reply is ready the game goes on until the next pop, and ends with it.
//
// This file is the game alone: no canvas, no clock, no randomness of its own. The game is changed in place.
// Round 230: what the owner tunes in the developer's "Word Pop tuning" window (WordPopTuning.jsx), kept in this
// browser. `throwScale` multiplies the thumb's speed at the release (round 228 had 1: "way too high", the owner);
// `maxThrow` caps it; `friction` and `bounce` are the table's; the word's speed is `wordSpeed`, `wordQuicken` more per
// pop, at most `wordMax`.
export const TUNE = Object.freeze({
  throwScale: { value: 0.5, min: 0.1, max: 1.5, step: 0.05, label: 'Throw (× thumb)' },
  maxThrow: { value: 1400, min: 300, max: 3000, step: 50, label: 'Throw cap (px/s)' },
  friction: { value: 0.55, min: 0, max: 3, step: 0.05, label: 'Friction (/s)' },
  bounce: { value: 0.86, min: 0.3, max: 1, step: 0.02, label: 'Bounce (kept)' },
  wordSpeed: { value: 46, min: 0, max: 200, step: 2, label: 'Word speed (px/s)' },
  wordQuicken: { value: 7, min: 0, max: 30, step: 1, label: 'Word + per pop' },
  wordMax: { value: 112, min: 0, max: 300, step: 2, label: 'Word max (px/s)' },
});
export const TUNE_KEY = 'parallang.wordPopTune';
const decimals = (step) => (String(step).split('.')[1] ?? '').length;
/** Every value of the tuning, each within its range and on its step; the default for anything else. */
export function tuneOf(value) {
  return Object.fromEntries(Object.entries(TUNE).map(([key, spec]) => {
    const number = Number(value?.[key]);
    if (!Number.isFinite(number)) return [key, spec.value];
    const stepped = Math.round(Math.min(spec.max, Math.max(spec.min, number)) / spec.step) * spec.step;
    return [key, Number(stepped.toFixed(decimals(spec.step)))];
  }));
}
/** The tuning as one line, to report back. */
export const tuneLine = (tune) => Object.keys(TUNE).map((key) => `${key}=${tuneOf(tune)[key]}`).join(' ');
export function loadTune(storage) {
  try { return tuneOf(JSON.parse(storage?.getItem?.(TUNE_KEY) ?? 'null')); } catch { return tuneOf(null); }
}
export function saveTune(tune, storage) {
  const value = tuneOf(tune);
  try { storage?.setItem?.(TUNE_KEY, JSON.stringify(value)); } catch { /* private mode: this page only */ }
  return value;
}

export const WORD_POP = Object.freeze({
  font: 15, // pixels; the game's font is Courier New, whose letters are 0.6 of it wide
  fontMin: 10,
  pad: 10, // inside a box, either side
  promptY: 92, // the word's centre, below the status line
  restGap: 50, // a resting box's centre above the bottom
  // Round 230: the word's speed, the friction, the bounce and the throw are the tuning's (TUNE, `game.tune`).
  bankSpeed: 60, // a rebound counts toward a bank shot only above this speed (not a box sliding along a wall)
  rest: 7, // pixels a second: slower than this a box stops
  between: 0.55, // seconds from a pop to the next word,
  betweenBank: 0.85, // and from a bank shot
  enter: 0.32, // seconds a new box takes to come in
  maxStep: 0.05,
  subStep: 6, // pixels: a fast box is moved in steps no longer than this, so it cannot jump over the word
});

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const fold = (text) => String(text ?? '').trim().toLowerCase();

/** A box's size for its text: the font is shrunk (to `fontMin`) to keep it within `maxWidth`. */
export function boxFor(text, maxWidth) {
  const chars = Math.max(1, [...String(text)].length);
  const natural = chars * 0.6 * WORD_POP.font + 2 * WORD_POP.pad;
  const font = natural <= maxWidth ? WORD_POP.font : Math.max(WORD_POP.fontMin, (maxWidth - 2 * WORD_POP.pad) / (chars * 0.6));
  return { font, w: Math.min(Math.max(44, chars * 0.6 * font + 2 * WORD_POP.pad), Math.max(44, maxWidth)), h: Math.round(font * 1.5 + 14) };
}

/** The words a game can be made of: each with a form and a meaning, no two alike. */
export function usableWords(words) {
  const seen = new Set();
  return (words ?? []).filter((word) => {
    if (!word?.target || !word?.meaning) return false;
    const key = `${fold(word.target)}|${fold(word.meaning)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A new game, or null when there are not three words to make one of. */
export function newPop({ words, width = 320, height = 420, random = Math.random, tune = null } = {}) {
  const deck = usableWords(words);
  if (deck.length < 3) return null;
  const game = { tune: tuneOf(tune), width, height, deck, time: 0, popped: 0, banks: 0, round: 0, prompt: null, options: [], effects: [], particles: [], flash: 0, shake: 0, phase: 'play', wait: 0, done: false, last: null };
  return deal(game, random) ? game : null;
}

// Round 228 (the owner): the deck is newest first, and the recent words are drawn most. A word's weight falls by
// `recency` with each newer one, down to `recencyFloor`, so old words still come now and then.
export const RECENCY = Object.freeze({ step: 0.82, floor: 0.06 });
const weightOf = (word, deck) => Math.max(RECENCY.floor, RECENCY.step ** Math.max(0, deck.indexOf(word)));
/** The list in a random order that puts the newer words (earlier in the deck) first more often. */
export function byRecency(list, deck, random) {
  return list.map((word) => ({ word, key: Math.max(1e-9, random()) ** (1 / weightOf(word, deck)) })).sort((a, b) => b.key - a.key).map((each) => each.word);
}
const shuffle = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/** Where the three boxes rest: in a row along the bottom, or, too wide for one, two below and one above them. */
export function restingPlaces(widths, width, height) {
  const y = height - WORD_POP.restGap;
  const total = widths.reduce((sum, each) => sum + each, 0) + 2 * 12;
  if (total <= width - 16) {
    const gap = (width - total + 2 * 12) / 4;
    let x = gap;
    return widths.map((each) => { const place = { x: x + each / 2, y }; x += each + gap; return place; });
  }
  return [{ x: width * 0.27, y }, { x: width * 0.73, y }, { x: width * 0.5, y: y - 50 }];
}

/** The two wrong answers for `word` shown as `sense`, or null when the deck has not two that differ from it. */
function decoysFor(deck, word, sense, random) { // other cards of the same Spellbook, the recent ones most
  const shown = (each) => (sense === 'target' ? each.meaning : each.target);
  const own = new Set([fold(shown(word)), ...(sense === 'target' ? (word.meanings ?? []).map(fold) : [])]);
  // Wrong answers that share a word with the right one ("how is it going" beside "how are you") may be right too:
  // they are taken last.
  const words = (text) => new Set(fold(text).split(/[^\p{L}\p{N}]+/u).filter((part) => part.length > 2));
  const mine = words(shown(word));
  const near = (each) => [...words(shown(each))].some((part) => mine.has(part));
  const decoys = [];
  const ordered = byRecency(deck, deck, random);
  for (const each of [...ordered.filter((other) => !near(other)), ...ordered.filter(near)]) {
    if (decoys.length === 2) break;
    if (each === word || own.has(fold(shown(each))) || fold(each.target) === fold(word.target)) continue;
    if (decoys.some((other) => fold(shown(other)) === fold(shown(each)))) continue;
    decoys.push(each);
  }
  return decoys.length === 2 ? decoys : null;
}

/** A new word at the top and three boxes at the bottom, the right one among them in no set place. */
export function deal(game, random = Math.random) {
  const { deck, width, height } = game;
  const fresh = deck.filter((word) => word.id !== game.last);
  let word = null;
  let sense = null;
  let decoys = null;
  for (const candidate of [...byRecency(fresh, deck, random), ...deck.filter((each) => !fresh.includes(each))]) {
    const first = random() < 0.5 ? 'target' : 'meaning'; // what the word at the top shows; the boxes show the other
    for (const each of [first, first === 'target' ? 'meaning' : 'target']) {
      decoys = decoysFor(deck, candidate, each, random);
      if (decoys) { word = candidate; sense = each; break; }
    }
    if (word) break;
  }
  if (!word) return null;
  const shown = (each) => (sense === 'target' ? each.meaning : each.target);
  const top = boxFor(sense === 'target' ? word.target : word.meaning, width - 32);
  const speed = wordSpeedOf(game);
  game.prompt = { id: word.id, text: sense === 'target' ? word.target : word.meaning, sense, x: clamp(width * (0.3 + random() * 0.4), top.w / 2, width - top.w / 2), y: WORD_POP.promptY, w: top.w, h: top.h, font: top.font, vx: (random() < 0.5 ? -1 : 1) * speed, age: 0 };
  const chosen = shuffle([word, ...decoys], random);
  const sizes = chosen.map((each) => boxFor(shown(each), width * 0.44));
  const places = restingPlaces(sizes.map((each) => each.w), width, height);
  game.round += 1;
  game.options = chosen.map((each, index) => ({
    key: `${game.round}:${index}`, id: each.id, text: shown(each), right: each.id === word.id,
    x: places[index].x, y: places[index].y, w: sizes[index].w, h: sizes[index].h, font: sizes[index].font,
    vx: 0, vy: 0, held: false, bounces: 0, through: 0, inside: false, age: 0, trail: [],
  }));
  game.last = word.id;
  game.phase = 'play';
  return game;
}

/** The lowest a held box may go up to: the line across the middle (air hockey's own half). */
export const lineOf = (game) => Math.round(game.height * 0.5);

/** A box taken up by the thumb at (x, y): it stops, and its rebounds are counted afresh. */
export function hold(game, index) {
  const option = game.options[index];
  if (!option || game.phase !== 'play') return null;
  Object.assign(option, { held: true, vx: 0, vy: 0, bounces: 0, trail: [] });
  return option;
}

/** A held box moved to (x, y), kept in the field and below the line. */
export function moveHeld(game, index, x, y) {
  const option = game.options[index];
  if (!option?.held) return;
  option.x = clamp(x, option.w / 2, game.width - option.w / 2);
  option.y = clamp(y, lineOf(game) + option.h / 2, game.height - option.h / 2);
}

/** The word's speed now: the tuning's start, more per pop, at most its fastest. */
const wordSpeedOf = (game) => Math.min(game.tune.wordMax, game.tune.wordSpeed + game.popped * game.tune.wordQuicken);

/** A held box let go with the thumb's speed (pixels a second), times the tuning's `throwScale`, capped. */
export function release(game, index, vx = 0, vy = 0, { raw = false } = {}) {
  const option = game.options[index];
  if (!option?.held) return;
  const by = raw ? 1 : game.tune.throwScale;
  const x = (Number.isFinite(vx) ? vx : 0) * by;
  const y = (Number.isFinite(vy) ? vy : 0) * by;
  const speed = Math.hypot(x, y);
  const scale = !raw && speed > game.tune.maxThrow ? game.tune.maxThrow / speed : 1;
  Object.assign(option, { held: false, vx: x * scale, vy: y * scale, bounces: 0 });
}

/** The box (index) under (x, y), the nearest when two overlap; -1 for none. */
export function boxAt(game, x, y, slack = 10) {
  let best = -1;
  let bestDistance = Infinity;
  game.options.forEach((option, index) => {
    if (Math.abs(x - option.x) > option.w / 2 + slack || Math.abs(y - option.y) > option.h / 2 + slack) return;
    const distance = Math.hypot(x - option.x, y - option.y);
    if (distance < bestDistance) { best = index; bestDistance = distance; }
  });
  return best;
}

/** For a keyboard or a screen reader: the box thrown from where it rests straight at the word. */
export function aim(game, index) {
  const option = game.options[index];
  if (!option || game.phase !== 'play') return;
  hold(game, index);
  moveHeld(game, index, option.x, game.height - option.h / 2 - 4);
  const travel = Math.max(0.05, (option.y - game.prompt.y) / 1500);
  release(game, index, (game.prompt.x + game.prompt.vx * travel - option.x) / travel, -1500, { raw: true });
}

const overlaps = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

const POP_COLOURS = ['#f6dc8c', '#e4b847', '#ecece4'];
const BANK_COLOURS = ['#f6dc8c', '#9ad8e6', '#e6a3c4', '#b5e7bb', '#ecece4'];

function pop(game, option, random) {
  const { prompt } = game;
  const bank = option.bounces > 0;
  const x = (prompt.x + option.x) / 2;
  const y = (prompt.y + option.y) / 2;
  game.popped += 1;
  if (bank) game.banks += 1;
  game.effects.push({ kind: bank ? 'bank' : 'pop', x: prompt.x, y: prompt.y, w: prompt.w, h: prompt.h, font: prompt.font, text: prompt.text, answer: option.text, bounces: option.bounces, age: 0, life: bank ? 1.5 : 0.8 });
  const count = bank ? 40 : 24;
  const colours = bank ? BANK_COLOURS : POP_COLOURS;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.5;
    const speed = (bank ? 180 : 120) + random() * (bank ? 320 : 170);
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: 3 + random() * (bank ? 4 : 3), colour: colours[i % colours.length], shape: bank && i % 3 === 0 ? 'star' : 'square', spin: (random() - 0.5) * 12, turn: random() * Math.PI, age: 0, life: (bank ? 0.9 : 0.55) + random() * 0.35 });
  }
  if (bank) { // the word's own letters fly apart
    const letters = [...prompt.text];
    const step = (prompt.font * 0.6);
    letters.forEach((letter, i) => {
      if (letter === ' ') return;
      const lx = prompt.x - (letters.length * step) / 2 + (i + 0.5) * step;
      game.particles.push({ x: lx, y: prompt.y, vx: (lx - prompt.x) * 4 + (random() - 0.5) * 120, vy: -160 - random() * 220, size: prompt.font, colour: '#f6dc8c', shape: 'letter', letter, spin: (random() - 0.5) * 9, turn: 0, age: 0, life: 1.1 + random() * 0.3 });
    });
    game.flash = 1;
    game.shake = 0.22;
  }
  game.prompt = null;
  game.options = game.options.filter((each) => each !== option);
  for (const each of game.options) Object.assign(each, { held: false, leaving: true, age: 0 });
  game.phase = 'between';
  game.wait = bank ? WORD_POP.betweenBank : WORD_POP.between;
}

function slide(game, option, dt) {
  const { width, height } = game;
  const steps = Math.max(1, Math.ceil((Math.hypot(option.vx, option.vy) * dt) / WORD_POP.subStep));
  const h = dt / steps;
  for (let s = 0; s < steps; s += 1) {
    option.x += option.vx * h;
    option.y += option.vy * h;
    const speed = Math.hypot(option.vx, option.vy);
    const wall = (hit) => { if (hit && speed > WORD_POP.bankSpeed) option.bounces += 1; };
    if (option.x - option.w / 2 < 0) { option.x = option.w / 2; wall(option.vx < 0); option.vx = Math.abs(option.vx) * game.tune.bounce; }
    if (option.x + option.w / 2 > width) { option.x = width - option.w / 2; wall(option.vx > 0); option.vx = -Math.abs(option.vx) * game.tune.bounce; }
    if (option.y - option.h / 2 < 0) { option.y = option.h / 2; wall(option.vy < 0); option.vy = Math.abs(option.vy) * game.tune.bounce; }
    if (option.y + option.h / 2 > height) { option.y = height - option.h / 2; wall(option.vy > 0); option.vy = -Math.abs(option.vy) * game.tune.bounce; }
    if (game.prompt && overlaps(option, game.prompt)) {
      if (option.right) return true;
      if (!option.inside) option.through += 1; // a wrong one passes through it
      option.inside = true;
    } else option.inside = false;
  }
  return false;
}

/**
 * The game `dt` seconds on. `ready` is whether the reply has come: from then on the next pop ends the game. Returns
 * the game; `done` is set once and for all, when the last pop has played out.
 */
export function stepPop(game, { dt = 0, ready = false, random = Math.random, width = game.width, height = game.height, tune = null } = {}) {
  if (game.done) return game;
  if (tune) game.tune = tuneOf(tune); // round 230: the tuning applies at once
  const step = clamp(dt, 0, WORD_POP.maxStep);
  game.time += step;
  if (width !== game.width || height !== game.height) resize(game, width, height);
  game.flash = Math.max(0, game.flash - step * 2.2);
  game.shake = Math.max(0, game.shake - step);
  for (const effect of game.effects) effect.age += step;
  game.effects = game.effects.filter((effect) => effect.age < effect.life);
  for (const p of game.particles) {
    const drag = Math.exp(-(p.shape === 'letter' ? 1.6 : 3.2) * step);
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.vx *= drag;
    p.vy = p.vy * drag + (p.shape === 'letter' ? 520 : 90) * step;
    p.turn += p.spin * step;
    p.age += step;
  }
  game.particles = game.particles.filter((p) => p.age < p.life);
  for (const option of game.options) option.age += step;
  game.options = game.options.filter((option) => !option.leaving || option.age < 0.3);
  if (game.phase === 'between') {
    game.wait -= step;
    if (game.wait <= 0) {
      if (ready) game.phase = 'ending';
      else if (!deal(game, random)) game.phase = 'ending';
    }
    return game;
  }
  if (game.phase === 'ending') {
    game.done = game.effects.length === 0 && game.particles.length === 0;
    return game;
  }
  const { prompt } = game;
  prompt.age += step;
  prompt.vx = (prompt.vx < 0 ? -1 : 1) * wordSpeedOf(game);
  prompt.x += prompt.vx * step;
  if (prompt.x - prompt.w / 2 < 0) { prompt.x = prompt.w / 2; prompt.vx = Math.abs(prompt.vx); }
  if (prompt.x + prompt.w / 2 > game.width) { prompt.x = game.width - prompt.w / 2; prompt.vx = -Math.abs(prompt.vx); }
  const decay = Math.exp(-game.tune.friction * step);
  for (const option of [...game.options]) {
    if (option.held || option.leaving) continue;
    if (option.vx === 0 && option.vy === 0) continue;
    if (slide(game, option, step)) { pop(game, option, random); return game; }
    option.vx *= decay;
    option.vy *= decay;
    const speed = Math.hypot(option.vx, option.vy);
    option.trail = speed > 260 ? [{ x: option.x, y: option.y }, ...option.trail].slice(0, 6) : option.trail.slice(0, Math.max(0, option.trail.length - 1));
    if (speed < WORD_POP.rest) { option.vx = 0; option.vy = 0; }
  }
  return game;
}

/** A field of another size (the panel was moved): everything is kept inside it. */
export function resize(game, width, height) {
  const sx = width / (game.width || width);
  const sy = height / (game.height || height);
  game.width = width;
  game.height = height;
  for (const option of game.options) {
    option.x = clamp(option.x * sx, option.w / 2, Math.max(option.w / 2, width - option.w / 2));
    option.y = clamp(option.y * sy, option.h / 2, Math.max(option.h / 2, height - option.h / 2));
  }
  if (game.prompt) game.prompt.x = clamp(game.prompt.x * sx, game.prompt.w / 2, Math.max(game.prompt.w / 2, width - game.prompt.w / 2));
}

/** The words of the client's own Spellbook that show their meanings, newest first (a fallback when the server has none to give). */
export function spellbookWords(spellbook) {
  return (spellbook?.cards ?? []).filter((card) => card.meanings?.length && !card.due)
    .sort((a, b) => String(b.discoveredAt ?? '').localeCompare(String(a.discoveredAt ?? '')))
    .map((card) => ({ id: card.vocabularyId, target: card.target, meaning: card.meanings[0], meanings: [...card.meanings] }));
}
