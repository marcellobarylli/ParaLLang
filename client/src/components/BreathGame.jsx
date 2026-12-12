import { useEffect, useRef, useState } from 'react';
import { BREATH, BREATH_CYCLE, BREATH_TURN, breathLevel, breathProgress, newBreath, stepBreath } from '../breath.js';
import Narration from './Narration.jsx';
import { stackOf, usableWords } from '../wordPop.js';

// Round 214: the breathing, drawn over the conversation panel while a reply is on its way. The panel does not go
// away: its text fades and the panel itself turns more see-through (index.css, `.sheet.breathing`), and this is
// drawn over it. A light swells with the breath in and sinks with the breath out, and a
// small light goes once round a ring for each breath (from the upper left, clockwise), through two glowing stretches, one where the breath turns
// (let go) and one where the next begins (press), each with its best moment in the middle. `ready` says the reply
// has come; the breathing then ends with a breath out (breath.js) and calls `onDone` once it has faded.
const FADE_MS = 700;
const GOLD = '228 184 71';
const GOLD_HI = '246 220 140';
// Round 226 (the owner): the breath in is a pale blue (its stretch, its word and what a press in time leaves); the
// breath out stays gold. The best moment goes out as a navy circle (it was turmeric).
const PALE_BLUE = '190 222 255';
const NAVY = '58 92 196';
const BLUE = '150 196 245'; // the breath's own light while breathing in (GOLD's counterpart)
const mix = (a, b, share) => { const x = a.split(' ').map(Number); const y = b.split(' ').map(Number); return x.map((value, i) => Math.round(value + (y[i] - value) * share)).join(' '); };
// How blue the breath's light is: wholly while breathing in, turning gold over the first second of the breath out and
// back over its last second, so there is no jump at either turn.
const SHIFT = 1.2;
export function inShare(game) {
  if (game.phase === 'in') return 1;
  if (game.t < SHIFT) return 1 - game.t / SHIFT;
  return Math.max(0, (game.t - (BREATH.exhale - SHIFT)) / SHIFT);
}
const INK ='236 236 228';
const TAU = Math.PI * 2;

export const browserFrames = () => ({
  request: (callback) => globalThis.requestAnimationFrame(callback),
  cancel: (id) => globalThis.cancelAnimationFrame(id),
});

/** A light with no edge: brightest at its middle, nothing at `radius`. */
function glow(context, x, y, radius, colour, alpha, body = 0.42) {
  if (alpha <= 0.003 || radius <= 0) return;
  const light = context.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, `rgb(${colour} / ${Math.min(1, alpha)})`);
  light.addColorStop(0.45, `rgb(${colour} / ${Math.min(1, alpha) * body})`);
  light.addColorStop(1, `rgb(${colour} / 0)`);
  context.fillStyle = light;
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
}

// Round 214, amended 2026-11-28 (the owner): the breath in begins 45 degrees anticlockwise of north (up and to the left) and goes clockwise round.
// Angles are the canvas's: 0 is east, and they grow clockwise, so north is -PI / 2.
export const BREATH_START = -Math.PI / 2; // the breath in is at the top; the light starts 70 degrees before it (breath.js `lead`; 45 until round 220)
export const angleOf = (share) => BREATH_START + share * TAU;

/** A stretch of the ring that glows, fading to nothing at both ends, with its best moment in the middle. */
function zone(context, cx, cy, ring, share, alpha, bloom, colour = GOLD_HI) {
  if (alpha <= 0.003) return;
  const half = (BREATH.tolerance / BREATH_CYCLE) * TAU;
  const middle = angleOf(share);
  const lights = Math.max(12, Math.round((half * ring) / 1.4)); // one every pixel and a half or so: they run together
  for (let i = 0; i <= lights; i += 1) {
    const along = -1 + (2 * i) / lights;
    const at = middle + along * half;
    glow(context, cx + Math.cos(at) * ring, cy + Math.sin(at) * ring, 10, colour, alpha * 0.13 * (1 - along ** 4), 0.5);
  }
  glow(context, cx + Math.cos(middle) * ring, cy + Math.sin(middle) * ring, 10 + bloom * 24, colour, alpha * (0.9 - bloom * 0.3));
}

/** A word just outside the ring at a stretch's best moment, in the stretch's own colour (round 226: larger, 22 px). */
export const LABEL_PX = 22;
function label(context, cx, cy, ring, share, text, alpha, colour = GOLD_HI) {
  if (alpha <= 0.003) return;
  const at = angleOf(share);
  const out = ring + 30;
  context.save();
  context.font = `bold ${LABEL_PX}px 'Courier New', Courier, monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = `rgb(${colour} / ${alpha * 0.6})`;
  context.shadowBlur = 10;
  context.fillStyle = `rgb(${colour} / ${alpha * 0.8})`;
  context.fillText(text, cx + Math.cos(at) * out, cy + Math.sin(at) * out);
  context.restore();
}

// 2026-12-12 (the owner): a word of the Spellbook pulses in the middle of the circle at each turn: the word in the
// language at the best moment of the breath in, its meaning at the best moment of the breath out. Each comes up
// quickly, a little large, settles and fades before the next turn. One word a breath, from the top of Word Pop's stack
// (`stackOf`: never seen first, then the one seen longest ago).
export const BREATH_WORD = Object.freeze({ rise: 0.25, lingerIn: 3.4, lingerOut: 4.2, px: 30, minPx: 16 });
/** The moments a breath's words pulse, in the game's time: its word at `cycle * CYCLE`, its meaning `inhale` later. */
export function wordPulse(game) {
  const cycle = Math.max(0, Math.floor(game.time / BREATH_CYCLE));
  const into = game.time - cycle * BREATH_CYCLE;
  const out = into - BREATH.inhale;
  const strength = (age, linger) => {
    if (age < -BREATH_WORD.rise / 2 || age > linger) return 0;
    if (age < BREATH_WORD.rise / 2) return 0.5 - 0.5 * Math.cos(Math.PI * (age / BREATH_WORD.rise + 0.5));
    const left = 1 - (age - BREATH_WORD.rise / 2) / (linger - BREATH_WORD.rise / 2);
    return left ** 1.6;
  };
  if (out >= -BREATH_WORD.rise / 2) return { cycle, side: 'meaning', alpha: strength(out, BREATH_WORD.lingerOut), age: out };
  // The breath in's word: of this breath, or still fading from the one before it (an early press of the next).
  return { cycle, side: 'target', alpha: strength(into, BREATH_WORD.lingerIn), age: into };
}

function word(context, cx, cy, ring, game, deck) {
  if (!deck?.length || game.time < -BREATH_WORD.rise) return;
  const pulse = wordPulse(game);
  if (pulse.alpha <= 0.003) return;
  const text = deck[pulse.cycle % deck.length][pulse.side];
  const colour = pulse.side === 'target' ? PALE_BLUE : GOLD_HI;
  const swell = 1 + 0.08 * Math.max(0, 1 - Math.abs(pulse.age) / 0.6); // a little larger at its moment
  context.save();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  let px = BREATH_WORD.px;
  context.font = `bold ${px}px 'Courier New', Courier, monospace`;
  const room = ring * 1.6;
  const wide = context.measureText?.(text)?.width ?? 0;
  if (wide > room) { px = Math.max(BREATH_WORD.minPx, Math.floor(px * room / wide)); context.font = `bold ${px}px 'Courier New', Courier, monospace`; }
  context.translate(cx, cy);
  context.scale(swell, swell);
  context.fillStyle = `rgb(${mix(colour, '255 255 255', 0.45)} / ${pulse.alpha})`;
  // A soft dark shade under it, so that it reads over a bright sky too, then its glow in the turn's colour.
  context.shadowColor = `rgb(12 14 20 / ${pulse.alpha * 0.85})`;
  context.shadowBlur = 12;
  context.fillText(text, 0, 0, room / swell);
  context.shadowColor = `rgb(${colour} / ${pulse.alpha * 0.9})`;
  context.shadowBlur = 18;
  context.fillText(text, 0, 0, room / swell);
  context.restore();
}

function draw(context, game, view) {
  const { width, height, held, veil, deck } = view;
  context.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const ring = Math.max(44, Math.min(132, Math.min(width, height) * 0.34));
  const level = breathLevel(game);
  // The breath itself: a light that swells and sinks, brighter while the panel is held.
  const body = ring * (0.3 + 0.48 * level);
  const blue = inShare(game); // round 226: pale blue while breathing in, gold while breathing out
  glow(context, cx, cy, body * 1.5, mix(GOLD, BLUE, blue), 0.2 + 0.1 * level + held * 0.2 + game.warmth * 0.1, 0.62);
  glow(context, cx, cy, body * 0.85, mix(GOLD_HI, PALE_BLUE, blue), 0.1 + held * (0.26 + 0.1 * level) + game.warmth * 0.08, 0.55);
  // What a turn kept in time leaves: a slow ring going out from the breath.
  const bloom = { press: 0, release: 0 };
  for (const mark of game.marks) {
    const life = mark.age / BREATH.markFor;
    const strength = (mark.grade === 'perfect' ? 0.42 : 0.2) * (1 - life) ** 2;
    const radius = body + life * ring * 0.9;
    const tint = mark.grade === 'perfect' ? NAVY : mark.turn === 'press' ? PALE_BLUE : GOLD_HI; // round 226: the best moment goes out navy
    context.save();
    context.shadowColor = `rgb(${tint} / ${strength})`;
    context.shadowBlur = 18;
    for (const [width, share] of [[14, 0.22], [5, 0.4], [1.5, 0.7]]) { // a band that is brightest in its middle, with no edge
      context.strokeStyle = `rgb(${tint} / ${strength * share})`;
      context.lineWidth = width;
      context.beginPath();
      context.arc(cx, cy, radius, 0, TAU);
      context.stroke();
    }
    context.restore();
    bloom[mark.turn] = Math.max(bloom[mark.turn], (1 - life) * (mark.grade === 'perfect' ? 1 : 0.5));
  }
  // The ring, the two stretches where a turn is in time, and the small light going round.
  context.save();
  context.shadowColor = `rgb(${INK} / ${0.3 * veil})`;
  context.shadowBlur = 6;
  context.lineWidth = 1.5;
  context.strokeStyle = `rgb(${INK} / ${0.13 * veil})`;
  context.beginPath();
  context.arc(cx, cy, ring, 0, TAU);
  context.stroke();
  context.restore();
  zone(context, cx, cy, ring, BREATH_TURN, Math.max(veil, bloom.release), bloom.release);
  zone(context, cx, cy, ring, 0, veil, bloom.press, PALE_BLUE);
  label(context, cx, cy, ring, 0, 'in', veil, PALE_BLUE);
  label(context, cx, cy, ring, BREATH_TURN, 'out', veil);
  const share = breathProgress(game);
  for (let i = 12; i >= 1; i -= 1) { // the way it came, fading
    const at = angleOf(share - i * 0.0035);
    glow(context, cx + Math.cos(at) * ring, cy + Math.sin(at) * ring, 7, INK, 0.07 * (1 - i / 13) * veil);
  }
  const at = angleOf(share);
  glow(context, cx + Math.cos(at) * ring, cy + Math.sin(at) * ring, 13, INK, 0.95 * veil);
  word(context, cx, cy, ring, game, deck);
}

/**
 * `load` gives the words (Word Pop's: { id, target, meaning }), `seen` when each was last shown and `onPop(id)` marks
 * one shown (2026-12-12). Without them the breathing has no words.
 */
export default function BreathGame({ ready, onDone, frames = null, load = null, seen = {}, onPop = null }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const [shown, setShown] = useState(false);
  const [status, setSeen] = useState({ phase: 'in', cycle: 0, held: false, kept: 0, closing: false });
  const seenRef = useRef(seen);
  seenRef.current = seen;
  const popRef = useRef(onPop);
  popRef.current = onPop;
  const deckRef = useRef(null);
  const [deckFirst, setDeckFirst] = useState(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const clock = frames ?? browserFrames();
    let context = null;
    try { context = canvas.getContext?.('2d') ?? null; } catch { context = null; }
    let size = { width: 0, height: 0 };
    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      const next = { width: Math.round(rect.width) || 320, height: Math.round(rect.height) || 320 };
      if (next.width === size.width && next.height === size.height) return;
      size = next;
      const ratio = Math.min(3, globalThis.devicePixelRatio || 1);
      canvas.width = Math.round(size.width * ratio);
      canvas.height = Math.round(size.height * ratio);
      context?.setTransform?.(ratio, 0, 0, ratio, 0, 0);
    };
    measure();
    let alive = true;
    if (load) {
      Promise.resolve().then(() => load()).then((words) => words, () => []).then((words) => {
        if (!alive) return;
        const deck = stackOf(usableWords(words), seenRef.current ?? {});
        if (deck.length) { deckRef.current = deck; setDeckFirst(deck[0].target); }
      });
    }
    let marked = -1; // the last breath whose word was marked shown
    let game = newBreath();
    const holds = new Set(); // what holds the panel now: pointers, and the space bar
    let held = 0; // how lit the breath is, following the hold softly
    let veil = 1; // the ring and its stretches: they fade as the last breath goes out
    let shownState = { phase: 'in', cycle: 0, held: false, kept: 0, closing: false };
    let last = null;
    let frame = null;
    let leaving = null;
    const tick = (now) => {
      frame = null;
      measure();
      const dt = last === null ? 0 : Math.min(120, Math.max(0, (now - last) / 1000));
      last = now;
      // A long gap (the page was in the background) is taken in steps, so that the breath keeps its time.
      let left = dt;
      do {
        const part = Math.min(left, BREATH.maxStep);
        game = stepBreath(game, { dt: part, ready: readyRef.current, held: holds.size > 0 });
        left -= part;
      } while (left > 1e-9);
      const ease = (rate) => 1 - Math.exp(-dt * rate);
      held += ((game.held ? 1 : 0) - held) * ease(7);
      veil += ((game.closing ? Math.max(0, Math.min(1, (BREATH.exhale - game.t) / 2 - 0.25)) : 1) - veil) * ease(5);
      // A drawing that fails must not stop the breath: the reply waits for it to end.
      const deck = deckRef.current;
      if (deck && game.phase === 'out' && game.cycle > marked) { // a word is shown once its meaning has been
        marked = game.cycle;
        try { popRef.current?.(deck[game.cycle % deck.length].id); } catch { /* the breath goes on */ }
      }
      if (context) { try { draw(context, game, { ...size, held, veil, deck }); } catch { context = null; } }
      if (game.phase !== shownState.phase || game.cycle !== shownState.cycle || game.held !== shownState.held || game.kept !== shownState.kept || game.closing !== shownState.closing) {
        shownState = { phase: game.phase, cycle: game.cycle, held: game.held, kept: game.kept, closing: game.closing };
        setSeen(shownState);
      }
      if (game.done) {
        setShown(false);
        leaving = setTimeout(() => doneRef.current?.({ cycles: game.cycle, kept: game.kept, perfect: game.perfect }), FADE_MS);
        return;
      }
      frame = clock.request(tick);
    };
    frame = clock.request((now) => { setShown(true); tick(now); });

    const down = (event) => {
      event.preventDefault?.();
      holds.add(event.pointerId ?? 'pointer');
      try { root.setPointerCapture?.(event.pointerId); } catch { /* not a live pointer */ }
    };
    const up = (event) => { holds.delete(event.pointerId ?? 'pointer'); };
    const keyDown = (event) => { if (event.key === ' ' || event.code === 'Space') { event.preventDefault(); holds.add('space'); } };
    const keyUp = (event) => { if (event.key === ' ' || event.code === 'Space') { event.preventDefault(); holds.delete('space'); } };
    const quiet = (event) => event.preventDefault(); // a long press is the game, not a menu or a selection
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('lostpointercapture', up);
    root.addEventListener('keydown', keyDown);
    root.addEventListener('keyup', keyUp);
    root.addEventListener('contextmenu', quiet);
    root.addEventListener('selectstart', quiet);
    try { root.focus?.({ preventScroll: true }); } catch { /* nothing to focus */ }
    return () => {
      alive = false;
      if (frame !== null) clock.cancel(frame);
      clearTimeout(leaving);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('lostpointercapture', up);
      root.removeEventListener('keydown', keyDown);
      root.removeEventListener('keyup', keyUp);
      root.removeEventListener('contextmenu', quiet);
      root.removeEventListener('selectstart', quiet);
    };
  }, []);

  return (
    <div ref={rootRef} className={`breath${shown ? ' shown' : ''}`} role="group" tabIndex={-1} aria-label="Breathing"
      data-phase={status.phase} data-cycle={status.cycle} data-held={status.held ? 'yes' : 'no'} data-kept={status.kept} data-closing={status.closing ? 'yes' : 'no'}
      data-words={deckFirst === null ? 'none' : 'yes'}>
      <canvas ref={canvasRef} className="breath-field" aria-hidden="true" />
    </div>
  );
}

/**
 * The few words before the first breathing (or Word Pop) of a game: its card (`entry` is { id, title, segments },
 * intros.js), shown once. `onBegin` starts the game. 2026-12-10: `fixed` covers the whole screen (the class games'
 * cards, which are portalled to the page's body).
 */
export function BreathIntro({ entry, onBegin, fixed = false }) {
  return (
    <div className={`breath-intro${fixed ? ' first-card' : ''}`} role="dialog" aria-label={entry.title}>
      <div className="breath-intro-card">
        <strong>{entry.title}</strong>
        <Narration narration={entry} />
        <button type="button" className="primary-button big-button" onClick={onBegin} autoFocus>Begin</button>
      </div>
    </div>
  );
}
