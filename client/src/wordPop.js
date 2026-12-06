// Round 228: Word Pop, the default of "While you wait". A word of the Spellbook, in the language or in English, drifts
// left and right at the top of the field like the ball of a game of pong. Three boxes rest at the bottom, each with a
// translation; one is right. A box is dragged about the lower half and let go with the speed of the thumb, as in air
// hockey: it slides, slows and rebounds off the four walls. The right one pops the word when it meets it; a wrong one
// passes through it. A pop after exactly one rebound off a wall is a bank shot, and its pop is grander (round 231: two
// or more rebounds pop as a direct hit does). Then a new word comes.
// Round 237 (the owner): a box circled quickly while held leaves with spin in proportion, and its path curves; a pop
// on a path that curved is a curveball. A block in the middle of the field drifts slowly from side to side and the
// boxes rebound off it (a rebound off it counts as off a wall). Two rebounds are a double bank, rewarded too, three
// or more are not; a curveball adds to either (DOUBLE BANK CURVEBALL!). The boxes and the block have a greatest width
// (`limitsOf`) so that beside the block there is always room for any box: nothing can be jammed. A long text wraps.
// When the reply is ready the game goes on until the next pop, and ends with it.
//
// This file is the game alone: no canvas, no clock, no randomness of its own. The game is changed in place.
export const WORD_POP = Object.freeze({
  font: 15, // pixels; the game's font is Courier New, whose letters are 0.6 of it wide
  fontMin: 10,
  pad: 10, // inside a box, either side
  promptY: 92, // the word's centre, below the status line
  restGap: 50, // a resting box's centre above the bottom
  promptSpeed: [46, 112], // pixels a second: at the start and at the fastest; each pop adds `promptQuicken`
  promptQuicken: 7,
  friction: 0.55, // the share of a box's speed lost is 1 - e^(-friction × seconds)
  bounce: 0.86, // speed kept off a wall
  bankSpeed: 60, // a rebound counts toward a bank shot only above this speed (not a box sliding along a wall)
  rest: 7, // pixels a second: slower than this a box stops
  throwScale: 0.5, // round 230: the box leaves at half the thumb's speed (round 228's whole speed was too high; the owner kept this)
  maxThrow: 1400, // and at most this, in pixels a second
  between: 0.55, // seconds from a pop to the next word,
  betweenBank: 0.85, // and from a bank shot
  enter: 0.32, // seconds a new box takes to come in
  maxStep: 0.05,
  subStep: 6, // pixels: a fast box is moved in steps no longer than this, so it cannot jump over the word
  // Round 237.
  maxLines: 3, // a text wraps onto at most this many lines before its font is shrunk
  puckShare: 0.42, // a box is at most this share of the field's width,
  blockShare: 0.26, // the block this share,
  clearance: 16, // and beside the block, at either wall, there is room for the widest box and this much on each side
  blockMin: 40, // narrower than this, no block
  blockH: 14,
  blockSpeed: 26, // pixels a second
  spinWindow: 600, // milliseconds of the thumb's path read for its turning
  maxSpin: 26, // radians a second
  curveK: 0.14, // a box's heading turns at spin × this, in radians a second,
  maxCurve: 3.6, // at most this
  spinDecay: 0.9, // the share of spin lost is 1 - e^(-spinDecay × seconds)
  spinKept: 0.7, // spin kept off a wall or the block
  curveMin: 0.35, // radians the spin has turned the path by: from this a pop is a curveball
});

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const fold = (text) => String(text ?? '').trim().toLowerCase();

const length = (text) => [...text].length;

/** `text` wrapped at spaces onto lines of at most `per` letters; with `hard`, a longer word is cut too. */
export function wrapText(text, per, { hard = false } = {}) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let word of words) {
    while (hard && length(word) > per) {
      if (line) { lines.push(line); line = ''; }
      lines.push([...word].slice(0, per).join(''));
      word = [...word].slice(per).join('');
    }
    if (!line) line = word;
    else if (length(line) + 1 + length(word) <= per) line = `${line} ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line || !lines.length) lines.push(line);
  return lines;
}

/**
 * A box's size for its text, within `maxWidth`: the text wraps onto up to `maxLines` lines (round 237), and only
 * when it still does not fit is the font shrunk (to `fontMin`, and then a long word is cut).
 */
export function boxFor(text, maxWidth, maxLines = WORD_POP.maxLines) {
  const inner = Math.max(1, maxWidth - 2 * WORD_POP.pad);
  const sized = (lines, font) => ({
    font, lines, text: lines.join(' '),
    w: Math.min(Math.max(44, Math.max(...lines.map(length)) * 0.6 * font + 2 * WORD_POP.pad), Math.max(44, maxWidth)),
    h: Math.round(font * 1.5 + 14 + (lines.length - 1) * font * 1.2),
  });
  for (let font = WORD_POP.font; font >= WORD_POP.fontMin; font -= 0.5) {
    const per = Math.max(1, Math.floor(inner / (0.6 * font)));
    const lines = wrapText(text, per);
    if (lines.length <= maxLines && lines.every((line) => length(line) <= per)) return sized(lines, font);
  }
  return sized(wrapText(text, Math.max(1, Math.floor(inner / (0.6 * WORD_POP.fontMin))), { hard: true }), WORD_POP.fontMin);
}

/**
 * Round 237, the rule that nothing is jammed: the widest a box may be, and the block's width, for a field `width`
 * wide. The block leaves, at whichever wall it is, room for the widest box and `clearance` either side of it.
 */
export function limitsOf(width) {
  const puck = Math.floor(width * WORD_POP.puckShare);
  const room = width - puck - 2 * WORD_POP.clearance;
  const block = Math.min(Math.round(width * WORD_POP.blockShare), room);
  return { puck, block: block >= WORD_POP.blockMin ? block : 0, prompt: Math.max(44, width - 32) };
}

/** The block across the middle: between the word and the line, drifting; none in a field too small for it. */
function blockFor(game, keep = null) {
  const { block: w } = limitsOf(game.width);
  const line = lineOf(game);
  if (!w || line - WORD_POP.promptY < 70) return null;
  const y = Math.round((WORD_POP.promptY + line) / 2 + 12);
  const x = keep ? clamp(keep.x * (game.width / (keep.field || game.width)), w / 2, game.width - w / 2) : game.width / 2;
  return { x, y, w, h: WORD_POP.blockH, vx: keep ? Math.sign(keep.vx || 1) * WORD_POP.blockSpeed : WORD_POP.blockSpeed, field: game.width };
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
export function newPop({ words, width = 320, height = 420, random = Math.random, seen = {}, block = true } = {}) {
  const deck = usableWords(words);
  if (deck.length < 3) return null;
  const game = { width, height, deck, stack: stackOf(deck, seen), popIds: [], time: 0, popped: 0, banks: 0, doubles: 0, curves: 0, stars: 0, round: 0, prompt: null, options: [], effects: [], particles: [], flash: 0, shake: 0, phase: 'play', wait: 0, done: false, last: null, block: null };
  if (block) { game.block = blockFor(game); if (game.block) game.block.vx *= random() < 0.5 ? -1 : 1; }
  return deal(game, random) ? game : null;
}

// Round 232 (the owner): the Spellbook is a stack. The word asked is the one at its top: never popped yet (newest
// first, as the deck comes), else the one popped longest ago. A word popped goes to the bottom, so the game works
// through the whole Spellbook, game after game (`seen`, the time each was last popped, is kept by the store).
const shuffle = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
/** The deck as a stack: never popped first, in the deck's order, then by the time last popped, oldest first. */
export function stackOf(deck, seen = {}) {
  const when = (word) => Number(seen?.[word.id]) || 0;
  return deck.map((word, index) => ({ word, index })).sort((a, b) => (when(a.word) - when(b.word)) || (a.index - b.index)).map((each) => each.word);
}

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

const meaningsOf = (card) => [card.meaning, ...(card.meanings ?? [])].filter(Boolean).map(fold);
const sharesMeaning = (a, b) => { const mine = new Set(meaningsOf(a)); return meaningsOf(b).some((meaning) => mine.has(meaning)); };

/** The two wrong answers for `word` shown as `sense`, or null when the deck has not two that differ from it. */
function decoysFor(deck, word, sense, random) { // other cards of the same Spellbook
  const shown = (each) => (sense === 'target' ? each.meaning : each.target);
  const own = new Set([fold(shown(word)), ...(sense === 'target' ? (word.meanings ?? []).map(fold) : [])]);
  // Wrong answers that share a word with the right one ("how is it going" beside "how are you") may be right too:
  // they are taken last.
  const words = (text) => new Set(fold(text).split(/[^\p{L}\p{N}]+/u).filter((part) => part.length > 2));
  const mine = words(shown(word));
  const near = (each) => [...words(shown(each))].some((part) => mine.has(part));
  const decoys = [];
  const ordered = shuffle(deck, random); // the wrong answers come from the whole Spellbook, at random
  for (const each of [...ordered.filter((other) => !near(other)), ...ordered.filter(near)]) {
    if (decoys.length === 2) break;
    if (each === word || own.has(fold(shown(each))) || fold(each.target) === fold(word.target)) continue;
    if (sharesMeaning(each, word)) continue; // ciao and salve both mean hello: never beside each other in one turn
    if (decoys.some((other) => fold(shown(other)) === fold(shown(each)))) continue;
    decoys.push(each);
  }
  return decoys.length === 2 ? decoys : null;
}

/** A new word at the top and three boxes at the bottom, the right one among them in no set place. */
export function deal(game, random = Math.random) {
  const { deck, width, height } = game;
  const stack = game.stack.filter((word) => word.id !== game.last);
  let word = null;
  let sense = null;
  let decoys = null;
  for (const candidate of [...stack, ...game.stack.filter((each) => !stack.includes(each))]) { // the top of the stack
    const first = random() < 0.5 ? 'target' : 'meaning'; // what the word at the top shows; the boxes show the other
    for (const each of [first, first === 'target' ? 'meaning' : 'target']) {
      decoys = decoysFor(deck, candidate, each, random);
      if (decoys) { word = candidate; sense = each; break; }
    }
    if (word) break;
  }
  if (!word) return null;
  const shown = (each) => (sense === 'target' ? each.meaning : each.target);
  const limits = limitsOf(width);
  const text = sense === 'target' ? word.target : word.meaning;
  const top = boxFor(text, limits.prompt);
  const speed = Math.min(WORD_POP.promptSpeed[1], WORD_POP.promptSpeed[0] + game.popped * WORD_POP.promptQuicken);
  game.prompt = { id: word.id, text, lines: top.lines, sense, x: clamp(width * (0.3 + random() * 0.4), top.w / 2, width - top.w / 2), y: WORD_POP.promptY, w: top.w, h: top.h, font: top.font, vx: (random() < 0.5 ? -1 : 1) * speed, age: 0 };
  const chosen = shuffle([word, ...decoys], random);
  const sizes = chosen.map((each) => boxFor(shown(each), limits.puck));
  const places = restingPlaces(sizes.map((each) => each.w), width, height);
  game.round += 1;
  game.options = chosen.map((each, index) => ({
    key: `${game.round}:${index}`, id: each.id, text: shown(each), lines: sizes[index].lines, right: each.id === word.id,
    x: places[index].x, y: clamp(places[index].y, lineOf(game) + sizes[index].h / 2, height - sizes[index].h / 2), w: sizes[index].w, h: sizes[index].h, font: sizes[index].font,
    vx: 0, vy: 0, held: false, bounces: 0, through: 0, inside: false, age: 0, trail: [], spin: 0, curve: 0, swirl: 0, ghost: false,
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
  Object.assign(option, { held: true, vx: 0, vy: 0, bounces: 0, trail: [], spin: 0, curve: 0, ghost: false });
  return option;
}

/**
 * Round 237: the spin of a thumb's path, `samples` ({ t in ms, x, y }) over its last `spinWindow`: how fast it turns
 * (radians a second, clockwise on the screen positive), in proportion to how much of a full circle it made. A path
 * that does not turn, or turns back and forth, has none.
 */
export function spinOf(samples) {
  const recent = (samples ?? []).filter((each) => Number.isFinite(each?.x) && Number.isFinite(each?.y) && Number.isFinite(each?.t));
  if (recent.length < 3) return 0;
  const end = recent[recent.length - 1].t;
  const kept = [];
  for (const each of recent) {
    if (end - each.t > WORD_POP.spinWindow) continue;
    const prev = kept[kept.length - 1];
    if (!prev || Math.hypot(each.x - prev.x, each.y - prev.y) >= 4) kept.push(each); // jitter is not turning
  }
  if (kept.length < 3) return 0;
  let turn = 0;
  for (let i = 2; i < kept.length; i += 1) {
    const ax = kept[i - 1].x - kept[i - 2].x; const ay = kept[i - 1].y - kept[i - 2].y;
    const bx = kept[i].x - kept[i - 1].x; const by = kept[i].y - kept[i - 1].y;
    turn += Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  }
  const span = (kept[kept.length - 1].t - kept[0].t) / 1000;
  if (span < 0.12) return 0;
  const share = Math.min(1, Math.abs(turn) / (2 * Math.PI)); // a full circle for the whole of it
  return clamp((turn / span) * share, -WORD_POP.maxSpin, WORD_POP.maxSpin);
}

/** A held box's spin while the thumb circles (shown as it winds up). */
export function windUp(game, index, spin) {
  const option = game.options[index];
  if (option?.held) option.spin = clamp(Number.isFinite(spin) ? spin : 0, -WORD_POP.maxSpin, WORD_POP.maxSpin);
}

/** A held box moved to (x, y), kept in the field and below the line. */
export function moveHeld(game, index, x, y) {
  const option = game.options[index];
  if (!option?.held) return;
  option.x = clamp(x, option.w / 2, game.width - option.w / 2);
  option.y = clamp(y, lineOf(game) + option.h / 2, game.height - option.h / 2);
}

/** A held box let go with the thumb's speed (pixels a second), halved and capped; `raw` takes the speed as it is. */
export function release(game, index, vx = 0, vy = 0, { raw = false, spin = 0 } = {}) {
  const option = game.options[index];
  if (!option?.held) return;
  const by = raw ? 1 : WORD_POP.throwScale;
  const x = (Number.isFinite(vx) ? vx : 0) * by;
  const y = (Number.isFinite(vy) ? vy : 0) * by;
  const speed = Math.hypot(x, y);
  const scale = !raw && speed > WORD_POP.maxThrow ? WORD_POP.maxThrow / speed : 1;
  const thrown = speed * scale > WORD_POP.rest * 4; // set down, not thrown: no spin
  const turning = clamp(Number.isFinite(spin) ? spin : 0, -WORD_POP.maxSpin, WORD_POP.maxSpin);
  Object.assign(option, { held: false, vx: x * scale, vy: y * scale, bounces: 0, spin: thrown ? turning : 0, curve: 0 });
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
  option.ghost = true; // round 237: a throw that cannot see the block passes it
}

const overlaps = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

const POP_COLOURS = ['#f6dc8c', '#e4b847', '#ecece4'];
const BANK_COLOURS = ['#f6dc8c', '#9ad8e6', '#e6a3c4', '#b5e7bb', '#ecece4'];
const CURVE_COLOURS = ['#e6a3c4', '#c9a3e6', '#ecece4'];

/**
 * What a pop is worth (round 237): one rebound is a bank shot, two a double bank, three or more nothing more (round
 * 231); a path the spin curved is a curveball, alone or with either. `tier` is the stars it earns, 0 to 3.
 */
export function shotOf(option) {
  const bounces = option?.bounces ?? 0;
  const bank = bounces === 1 || bounces === 2;
  const double = bounces === 2;
  const curve = (option?.curve ?? 0) >= WORD_POP.curveMin;
  const name = [double ? 'DOUBLE BANK' : bank ? (curve ? 'BANK' : 'BANK SHOT') : null, curve ? 'CURVEBALL' : null].filter(Boolean).join(' ');
  return { bank, double, curve, tier: (bank ? 1 : 0) + (double ? 1 : 0) + (curve ? 1 : 0), label: name ? `${name}!` : null };
}

function pop(game, option, random) {
  const { prompt } = game;
  const shot = shotOf(option);
  const bank = shot.tier > 0; // the grander pop, for any shot worth a star
  const x = (prompt.x + option.x) / 2;
  const y = (prompt.y + option.y) / 2;
  game.popped += 1;
  if (shot.bank) game.banks += 1;
  if (shot.double) game.doubles += 1;
  if (shot.curve) game.curves += 1;
  game.stars += shot.tier;
  // Round 232: popped, the word goes to the bottom of the stack; the page keeps when (`popIds`, taken by WordPop.jsx).
  const done = game.stack.find((word) => word.id === prompt.id);
  if (done) game.stack = [...game.stack.filter((word) => word !== done), done];
  game.popIds.push(prompt.id);
  const tier = shot.tier;
  game.effects.push({ kind: bank ? 'bank' : 'pop', x: prompt.x, y: prompt.y, w: prompt.w, h: prompt.h, font: prompt.font, text: prompt.text, lines: prompt.lines, answer: option.text, bounces: option.bounces, label: shot.label, tier, double: shot.double, curve: shot.curve, turn: Math.sign(option.spin || 1), age: 0, life: bank ? 1.5 + 0.25 * (tier - 1) : 0.8 });
  const count = bank ? 40 + 14 * (tier - 1) : 24;
  const colours = bank ? BANK_COLOURS : POP_COLOURS;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.5;
    const speed = (bank ? 180 + 40 * (tier - 1) : 120) + random() * (bank ? 320 : 170);
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: 3 + random() * (bank ? 4 : 3), colour: colours[i % colours.length], shape: bank && i % 3 === 0 ? 'star' : 'square', spin: (random() - 0.5) * 12, turn: random() * Math.PI, age: 0, life: (bank ? 0.9 : 0.55) + random() * 0.35 });
  }
  if (shot.curve) { // a curveball: a pinwheel of sparks turning the way the box spun
    const way = Math.sign(option.spin || 1);
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      const out = 90 + random() * 60;
      const round = 260 * way;
      game.particles.push({ x: prompt.x, y: prompt.y, vx: Math.cos(angle) * out - Math.sin(angle) * round, vy: Math.sin(angle) * out + Math.cos(angle) * round, size: 3 + random() * 3, colour: CURVE_COLOURS[i % CURVE_COLOURS.length], shape: i % 2 ? 'star' : 'square', spin: way * 14, turn: angle, age: 0, life: 0.9 + random() * 0.4 });
    }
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
    game.shake = 0.22 + 0.06 * (tier - 1);
  }
  game.prompt = null;
  game.options = game.options.filter((each) => each !== option);
  for (const each of game.options) Object.assign(each, { held: false, leaving: true, age: 0 });
  game.phase = 'between';
  game.wait = bank ? WORD_POP.betweenBank + 0.2 * (tier - 1) : WORD_POP.between;
}

/**
 * Round 237: a box against the block rebounds off it (counted as off a wall when it was moving), and a box the block
 * drifts into is pushed. A box the block would press into a wall goes above or below it instead: with `limitsOf`'s
 * widths there is always room for it on the block's other side, and above and below.
 */
function offBlock(game, option, speed) {
  const block = game.block;
  if (!block || option.ghost) return false;
  const dx = option.x - block.x;
  const dy = option.y - block.y;
  const ox = (option.w + block.w) / 2 - Math.abs(dx);
  const oy = (option.h + block.h) / 2 - Math.abs(dy);
  if (ox <= 0 || oy <= 0) return false;
  let hit = false;
  if (ox < oy) {
    const side = dx === 0 ? Math.sign(block.vx || 1) * -1 : Math.sign(dx);
    option.x = block.x + side * (option.w + block.w) / 2;
    const rel = option.vx - block.vx;
    if (rel * side < 0) { hit = true; option.vx = block.vx - rel * WORD_POP.bounce; }
    if (option.x - option.w / 2 < 0 || option.x + option.w / 2 > game.width) { // pressed into the wall: out above or below
      option.x = clamp(option.x, option.w / 2, game.width - option.w / 2);
      option.y = block.y + (dy < 0 ? -1 : 1) * ((option.h + block.h) / 2 + 0.5);
      if (option.vy === 0) option.vy = (dy < 0 ? -1 : 1) * WORD_POP.rest * 3;
    }
  } else {
    const side = dy === 0 ? 1 : Math.sign(dy);
    option.y = block.y + side * (option.h + block.h) / 2;
    if (option.vy * side < 0) { hit = true; option.vy = -option.vy * WORD_POP.bounce; }
  }
  if (hit) {
    option.spin *= WORD_POP.spinKept;
    if (speed > WORD_POP.bankSpeed) option.bounces += 1;
  }
  return hit;
}

function slide(game, option, dt) {
  const { width, height } = game;
  const steps = Math.max(1, Math.ceil((Math.hypot(option.vx, option.vy) * dt) / WORD_POP.subStep));
  const h = dt / steps;
  for (let s = 0; s < steps; s += 1) {
    option.x += option.vx * h;
    option.y += option.vy * h;
    const speed = Math.hypot(option.vx, option.vy);
    if (option.spin) { // round 237: spin turns the box's heading, keeping its speed
      const turn = clamp(option.spin * WORD_POP.curveK, -WORD_POP.maxCurve, WORD_POP.maxCurve) * h;
      const cos = Math.cos(turn); const sin = Math.sin(turn);
      [option.vx, option.vy] = [option.vx * cos - option.vy * sin, option.vx * sin + option.vy * cos];
      option.curve += Math.abs(turn);
    }
    const wall = (hit) => { if (hit) { option.spin *= WORD_POP.spinKept; if (speed > WORD_POP.bankSpeed) option.bounces += 1; } };
    if (option.x - option.w / 2 < 0) { option.x = option.w / 2; wall(option.vx < 0); option.vx = Math.abs(option.vx) * WORD_POP.bounce; }
    if (option.x + option.w / 2 > width) { option.x = width - option.w / 2; wall(option.vx > 0); option.vx = -Math.abs(option.vx) * WORD_POP.bounce; }
    if (option.y - option.h / 2 < 0) { option.y = option.h / 2; wall(option.vy < 0); option.vy = Math.abs(option.vy) * WORD_POP.bounce; }
    if (option.y + option.h / 2 > height) { option.y = height - option.h / 2; wall(option.vy > 0); option.vy = -Math.abs(option.vy) * WORD_POP.bounce; }
    offBlock(game, option, speed);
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
export function stepPop(game, { dt = 0, ready = false, random = Math.random, width = game.width, height = game.height } = {}) {
  if (game.done) return game;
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
  for (const option of game.options) { option.age += step; option.swirl += option.spin * step; }
  game.options = game.options.filter((option) => !option.leaving || option.age < 0.3);
  if (game.block && game.phase !== 'ending') { // the block drifts from wall to wall
    const block = game.block;
    block.x += block.vx * step;
    if (block.x - block.w / 2 < 0) { block.x = block.w / 2; block.vx = Math.abs(block.vx); }
    if (block.x + block.w / 2 > game.width) { block.x = game.width - block.w / 2; block.vx = -Math.abs(block.vx); }
    for (const option of game.options) if (!option.held && !option.leaving) offBlock(game, option, 0);
  }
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
  prompt.x += prompt.vx * step;
  if (prompt.x - prompt.w / 2 < 0) { prompt.x = prompt.w / 2; prompt.vx = Math.abs(prompt.vx); }
  if (prompt.x + prompt.w / 2 > game.width) { prompt.x = game.width - prompt.w / 2; prompt.vx = -Math.abs(prompt.vx); }
  const decay = Math.exp(-WORD_POP.friction * step);
  for (const option of [...game.options]) {
    if (option.held || option.leaving) continue;
    if (option.vx === 0 && option.vy === 0) continue;
    if (slide(game, option, step)) { pop(game, option, random); return game; }
    option.vx *= decay;
    option.vy *= decay;
    option.spin *= Math.exp(-WORD_POP.spinDecay * step);
    if (Math.abs(option.spin) < 0.2) option.spin = 0;
    const speed = Math.hypot(option.vx, option.vy);
    option.trail = speed > 260 ? [{ x: option.x, y: option.y }, ...option.trail].slice(0, 6) : option.trail.slice(0, Math.max(0, option.trail.length - 1));
    if (speed < WORD_POP.rest) { option.vx = 0; option.vy = 0; option.spin = 0; }
  }
  return game;
}

/** A field of another size (the panel was moved): everything is kept inside it. */
export function resize(game, width, height) {
  const sx = width / (game.width || width);
  const sy = height / (game.height || height);
  game.width = width;
  game.height = height;
  const limits = limitsOf(width);
  const refit = (item, most) => { const size = boxFor(item.text, most); Object.assign(item, { w: size.w, h: size.h, font: size.font, lines: size.lines }); };
  for (const option of game.options) {
    refit(option, limits.puck); // round 237: the widest a box may be follows the field
    option.x = clamp(option.x * sx, option.w / 2, Math.max(option.w / 2, width - option.w / 2));
    option.y = clamp(option.y * sy, option.h / 2, Math.max(option.h / 2, height - option.h / 2));
  }
  if (game.prompt) { refit(game.prompt, limits.prompt); game.prompt.x = clamp(game.prompt.x * sx, game.prompt.w / 2, Math.max(game.prompt.w / 2, width - game.prompt.w / 2)); }
  if (game.block) game.block = blockFor(game, game.block);
}

/** The words of the client's own Spellbook that carry their meanings, newest first (a fallback when the server has none to give). */
export function spellbookWords(spellbook) {
  return (spellbook?.cards ?? []).filter((card) => card.meanings?.length)
    .sort((a, b) => String(b.discoveredAt ?? '').localeCompare(String(a.discoveredAt ?? '')))
    .map((card) => ({ id: card.vocabularyId, target: card.target, meaning: card.meanings[0], meanings: [...card.meanings] }));
}
