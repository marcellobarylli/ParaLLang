import { useEffect, useRef, useState } from 'react';
import { WORD_POP, aim, boxAt, hold, lineOf, moveHeld, newPop, release, spinOf, stepPop, windUp } from '../wordPop.js';
import { browserFrames } from './WaitGame.jsx';

// Round 228: Word Pop (wordPop.js), drawn over the conversation panel while a reply is on its way; the panel keeps
// its own see-through and its text fades (index.css, `.sheet.popping`). `load` gives the
// words (the Spellbook's, from the server); with fewer than three, `onEmpty` is called and the meditation is played
// instead. `ready` says the reply has come: the game ends at the next pop, and calls `onDone` once it has faded.
const FADE_MS = 420;
const FONT = '"Courier New", Courier, monospace';
const SAMPLE_MS = 90; // the thumb's speed is read over its last stretch of this long

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function box(context, item, { fill, stroke, ink, scale = 1, alpha = 1, glow = 0, line = 2 }) {
  context.save();
  context.globalAlpha = alpha;
  context.translate(item.x, item.y);
  context.scale(scale, scale);
  if (glow) { context.shadowColor = stroke; context.shadowBlur = glow; }
  roundRect(context, -item.w / 2, -item.h / 2, item.w, item.h, 7);
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = line;
  context.strokeStyle = stroke;
  context.stroke();
  context.shadowBlur = 0;
  context.fillStyle = ink;
  context.font = `700 ${item.font}px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const lines = item.lines?.length ? item.lines : [item.text]; // round 237: a long text wraps
  const step = item.font * 1.2;
  lines.forEach((text, i) => context.fillText(text, 0, 1 + (i - (lines.length - 1) / 2) * step));
  context.restore();
}

/** Round 237: a spinning box's swirl, two arcs turning round it as fast as it spins (and winding up while held). */
function swirl(context, option, alpha) {
  const strength = Math.min(1, Math.abs(option.spin) / WORD_POP.maxSpin);
  if (strength < 0.05) return;
  context.save();
  context.globalAlpha = alpha * (0.35 + 0.65 * strength);
  context.translate(option.x, option.y);
  context.strokeStyle = '#e6a3c4';
  context.lineWidth = 2 + 2 * strength;
  context.shadowColor = '#e6a3c4';
  context.shadowBlur = 8 * strength;
  const rx = option.w / 2 + 7;
  const ry = option.h / 2 + 7;
  const sweep = 0.5 + 1.1 * strength;
  for (const at of [option.swirl, option.swirl + Math.PI]) {
    context.beginPath();
    context.ellipse(0, 0, rx, ry, 0, at, at + sweep * Math.sign(option.spin), option.spin < 0);
    context.stroke();
  }
  context.restore();
}

/** The block across the middle (round 237): a slab of stone the boxes rebound off. */
function slab(context, block) {
  context.save();
  roundRect(context, block.x - block.w / 2, block.y - block.h / 2, block.w, block.h, 4);
  context.fillStyle = '#3b3a35';
  context.fill();
  context.lineWidth = 1.5;
  context.strokeStyle = '#8d8a7e';
  context.stroke();
  context.clip();
  context.strokeStyle = 'rgb(0 0 0 / .28)';
  context.lineWidth = 1;
  for (let x = block.x - block.w / 2 - block.h; x < block.x + block.w / 2; x += 7) {
    context.beginPath(); context.moveTo(x, block.y + block.h / 2); context.lineTo(x + block.h, block.y - block.h / 2); context.stroke();
  }
  context.restore();
}

function star(context, size) {
  context.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? size : size * 0.38;
    const a = (i / 8) * Math.PI * 2;
    context[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  context.closePath();
  context.fill();
}

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

function draw(context, game) {
  const { width, height } = game;
  context.clearRect(0, 0, width, height);
  context.save();
  if (game.shake > 0) context.translate((Math.sin(game.time * 90) * game.shake) * 18, (Math.cos(game.time * 77) * game.shake) * 14);
  // The rink: the line the thumb may not cross, and a circle at its middle.
  const line = lineOf(game);
  context.strokeStyle = 'rgb(255 255 255 / .1)';
  context.lineWidth = 1;
  context.setLineDash([6, 7]);
  context.beginPath(); context.moveTo(0, line + 0.5); context.lineTo(width, line + 0.5); context.stroke();
  context.setLineDash([]);
  context.beginPath(); context.arc(width / 2, line, 34, 0, Math.PI * 2); context.stroke();
  if (game.flash > 0) { // a bank shot lights the field
    const glow = context.createRadialGradient(width / 2, WORD_POP.promptY, 10, width / 2, WORD_POP.promptY, Math.max(width, height));
    glow.addColorStop(0, `rgb(246 220 140 / ${0.32 * game.flash})`);
    glow.addColorStop(1, 'rgb(154 216 230 / 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
  }
  if (game.block) slab(context, game.block);
  // The word at the top, drifting.
  if (game.prompt) {
    const enter = ease(game.prompt.age / 0.35);
    box(context, game.prompt, { fill: '#2a2618', stroke: '#e4b847', ink: '#f6dc8c', scale: 0.6 + 0.4 * enter, alpha: enter, glow: 10, line: 2.5 });
  }
  // The answers: a trail behind a fast one; a wrong one inside the word shows faint, passing through.
  for (const option of game.options) {
    option.trail.forEach((spot, i) => {
      context.save();
      context.globalAlpha = 0.16 * (1 - i / option.trail.length);
      roundRect(context, spot.x - option.w / 2, spot.y - option.h / 2, option.w, option.h, 7);
      context.fillStyle = option.spin ? '#e6a3c4' : '#9ad8e6';
      context.fill();
      context.restore();
    });
    const enter = option.leaving ? 1 - ease(option.age / 0.3) : ease(option.age / 0.32);
    swirl(context, option, enter);
    box(context, option, {
      fill: option.held ? '#26302f' : '#232524', stroke: option.held ? '#f6dc8c' : option.inside ? '#6c6e69' : '#b9bbb4', ink: '#ecece4',
      scale: (option.held ? 1.08 : 1) * (option.leaving ? 1 : 0.7 + 0.3 * enter), alpha: (option.inside ? 0.4 : 1) * enter, glow: option.held ? 8 : 0,
    });
  }
  // The pops.
  for (const effect of game.effects) {
    const t = effect.age / effect.life;
    const bank = effect.kind === 'bank';
    const burst = ease(effect.age / 0.22);
    box(context, effect, { fill: effect.age < 0.06 ? '#fff6d8' : '#3a3420', stroke: '#f6dc8c', ink: effect.age < 0.06 ? '#3a3420' : '#fff6d8', scale: 1 + (bank ? 0.6 : 0.4) * burst, alpha: Math.max(0, 1 - effect.age / 0.3), glow: 22 });
    const radius = Math.max(effect.w, effect.h) / 2;
    const tier = effect.tier ?? (bank ? 1 : 0);
    const ring = (delay, colour, reach, width) => {
      const r = ease((effect.age - delay) / 0.5);
      if (r <= 0 || r >= 1) return;
      context.save();
      context.globalAlpha = 1 - r;
      context.strokeStyle = colour;
      context.lineWidth = width * (1 - r) + 0.5;
      context.beginPath(); context.ellipse(effect.x, effect.y, radius + reach * r, radius * 0.55 + reach * 0.8 * r, 0, 0, Math.PI * 2); context.stroke();
      context.restore();
    };
    ring(0, '#f6dc8c', 70, 5);
    ring(0.07, '#ecece4', 40, 2);
    if (bank) { ring(0.08, '#9ad8e6', 120, 5); ring(0.18, '#e6a3c4', 170, 3); }
    if (effect.double) { ring(0.26, '#b5e7bb', 220, 4); ring(0.34, '#f6dc8c', 260, 2); } // round 237: a double bank, rings beyond rings
    // The pair rises from where it popped (the translation is the reward); a bank shot says so above it. Both are
    // kept inside the field.
    const inside = (text, size) => { const half = ([...text].length * 0.6 * size) / 2 + 6; return Math.min(width - half, Math.max(half, effect.x)); };
    const pair = `${effect.text} = ${effect.answer}`;
    const fit = (text, most) => Math.min(most, (width - 24) / (Math.max(1, [...text].length) * 0.6 * 1.1)); // kept on the field, its wobble and outline too
    const pairFont = fit(pair, 14);
    context.save();
    context.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.45) / 0.55);
    context.font = `700 ${pairFont}px ${FONT}`;
    context.textAlign = 'center';
    context.lineWidth = 4;
    context.strokeStyle = '#1a1c1b';
    const pairY = effect.y + effect.h / 2 + (bank ? 62 : 26) - 14 * ease(t);
    context.strokeText(pair, inside(pair, pairFont), pairY);
    context.fillStyle = '#ecece4';
    context.fillText(pair, inside(pair, pairFont), pairY);
    context.restore();
    if (bank) {
      const label = effect.label ?? 'BANK SHOT!'; // round 237: BANK SHOT!, DOUBLE BANK!, CURVEBALL! and their combinations
      const labelFont = fit(label, 24 + 2 * (tier - 1));
      const grow = ease(effect.age / 0.25);
      context.save();
      context.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.55) / 0.45);
      context.translate(inside(label, labelFont), effect.y + effect.h / 2 + 30 - 10 * ease(t));
      if (effect.curve) context.rotate(0.06 * effect.turn * Math.sin(effect.age * 9) * (1 - t));
      context.scale(0.5 + 0.5 * grow + 0.08 * Math.sin(effect.age * 14) * (1 - t), 0.5 + 0.5 * grow + 0.08 * Math.sin(effect.age * 14) * (1 - t));
      context.font = `700 ${labelFont}px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineWidth = 5;
      context.strokeStyle = '#1a1c1b';
      context.strokeText(label, 0, 0);
      context.shadowColor = effect.curve ? '#e6a3c4' : '#e4b847';
      context.shadowBlur = 14 + 4 * (tier - 1);
      context.fillStyle = '#f6dc8c';
      context.fillText(label, 0, 0);
      context.restore();
    }
  }
  for (const p of game.particles) {
    context.save();
    context.globalAlpha = Math.max(0, 1 - p.age / p.life);
    context.translate(p.x, p.y);
    context.rotate(p.turn);
    context.fillStyle = p.colour;
    if (p.shape === 'star') star(context, p.size * 1.6);
    else if (p.shape === 'letter') { context.font = `700 ${p.size}px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(p.letter, 0, 0); }
    else context.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    context.restore();
  }
  context.restore();
}

// Round 257: with `goal`, Word Pop is the encounter itself (the demo's and the fallback's): it ends after that many pops;
// `note` (why it is Word Pop) is its status line until the first pop.
export default function WordPop({ ready, name = 'them', load, onDone, onEmpty, seen = {}, onPop = null, frames = null, random = Math.random, goal = null, note = null, practice = false }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const emptyRef = useRef(onEmpty);
  emptyRef.current = onEmpty;
  const popRef = useRef(onPop); // round 232: each word popped is sent to the bottom of the Spellbook's stack
  popRef.current = onPop;
  const seenRef = useRef(seen);
  seenRef.current = seen;
  const [shown, setShown] = useState(false);
  const [hud, setHud] = useState({ popped: 0, stars: 0, options: [], started: false });

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const clock = frames ?? browserFrames();
    let context = null;
    try { context = canvas.getContext?.('2d') ?? null; } catch { context = null; }
    let size = { width: 0, height: 0 };
    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      const next = { width: Math.round(rect.width) || 320, height: Math.round(rect.height) || 420 };
      if (next.width === size.width && next.height === size.height) return;
      size = next;
      const ratio = Math.min(3, globalThis.devicePixelRatio || 1);
      canvas.width = Math.round(size.width * ratio);
      canvas.height = Math.round(size.height * ratio);
      context?.setTransform?.(ratio, 0, 0, ratio, 0, 0);
    };
    measure();
    let alive = true;
    let last = null;
    let frame = null;
    let leaving = null;
    let shownHud = '';
    const grip = { index: -1, pointer: null, dx: 0, dy: 0, samples: [], path: [] }; // path: the thumb's longer stretch, for its spin (round 237)
    const tick = (now) => {
      frame = null;
      const game = gameRef.current;
      measure();
      const dt = last === null ? 0 : (now - last) / 1000;
      last = now;
      stepPop(game, { dt, ready: readyRef.current || (goal !== null && game.popped >= goal), random, width: size.width, height: size.height });
      if (grip.index >= 0 && !game.options[grip.index]?.held) grip.index = -1; // popped, or the round changed
      if (game.popIds.length) { const ids = game.popIds.splice(0); for (const id of ids) popRef.current?.(id); }
      if (context) draw(context, game);
      const summary = { popped: game.popped, stars: game.stars, options: game.phase === 'play' ? game.options.map((option) => option.text) : [], prompt: game.prompt?.text ?? null, started: true };
      const key = JSON.stringify(summary);
      if (key !== shownHud) { shownHud = key; setHud(summary); }
      if (game.done) {
        setShown(false);
        leaving = setTimeout(() => doneRef.current?.({ popped: game.popped, banks: game.banks, doubles: game.doubles, curves: game.curves, stars: game.stars }), FADE_MS);
        return;
      }
      frame = clock.request(tick);
    };
    const start = (words) => {
      if (!alive) return;
      const game = newPop({ words, width: size.width, height: size.height, random, seen: seenRef.current });
      if (!game) { emptyRef.current?.(); return; }
      gameRef.current = game;
      root.wordPopGame = game; // for the browser checks (client/scripts/word-pop-check.mjs), which aim at it
      frame = clock.request((now) => { setShown(true); tick(now); });
    };
    Promise.resolve().then(() => load?.()).then((words) => start(words), () => start([]));

    const local = (event) => { const rect = root.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
    const down = (event) => {
      const game = gameRef.current;
      if (!game || grip.index >= 0) return;
      const { x, y } = local(event);
      const index = boxAt(game, x, y);
      if (index < 0 || !hold(game, index)) return;
      const option = game.options[index];
      Object.assign(grip, { index, pointer: event.pointerId, dx: option.x - x, dy: option.y - y, samples: [{ t: event.timeStamp, x, y }], path: [{ t: event.timeStamp, x, y }] });
      try { root.setPointerCapture?.(event.pointerId); } catch { /* not a live pointer */ }
    };
    const move = (event) => {
      const game = gameRef.current;
      if (!game || grip.index < 0 || event.pointerId !== grip.pointer) return;
      const { x, y } = local(event);
      moveHeld(game, grip.index, x + grip.dx, y + grip.dy);
      grip.samples.push({ t: event.timeStamp, x, y });
      while (grip.samples.length > 2 && event.timeStamp - grip.samples[0].t > SAMPLE_MS) grip.samples.shift();
      grip.path.push({ t: event.timeStamp, x, y });
      while (grip.path.length > 2 && event.timeStamp - grip.path[0].t > WORD_POP.spinWindow) grip.path.shift();
      windUp(game, grip.index, spinOf(grip.path)); // circling while held winds the spin up
    };
    const up = (event) => {
      const game = gameRef.current;
      if (!game || grip.index < 0 || event.pointerId !== grip.pointer) return;
      const { samples } = grip;
      const first = samples[0];
      const lastSample = samples[samples.length - 1];
      const span = (lastSample.t - first.t) / 1000;
      const still = event.timeStamp - lastSample.t > 120; // held still before letting go: no throw
      const vx = span > 0.004 && !still ? (lastSample.x - first.x) / span : 0;
      const vy = span > 0.004 && !still ? (lastSample.y - first.y) / span : 0;
      release(game, grip.index, vx, vy, { spin: still ? 0 : spinOf(grip.path) });
      grip.index = -1;
      grip.pointer = null;
    };
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    return () => {
      alive = false;
      if (frame !== null) clock.cancel(frame);
      clearTimeout(leaving);
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
    };
  }, []);

  const status = goal !== null
    ? (!hud.started ? 'Gathering the words of this lesson…' : note && hud.popped === 0 ? note : `Pop ${goal} words with ${name} to move on: ${Math.min(hud.popped, goal)} of ${goal}.`)
    : !hud.started
    ? 'Opening the Spellbook…'
    : practice ? 'Flick the right translation at the word.' // 2026-12-06: the menu's Minigames
    : ready ? `${name} has answered. Pop this one to read it.` : `Waiting for ${name}. Flick the right translation at the word.`;
  return (
    <div ref={rootRef} className={`wait-game word-pop${shown ? ' shown' : ''}`} role="group" aria-label="Word Pop">
      <canvas ref={canvasRef} className="wait-game-field" aria-hidden="true" />
      <p className="wait-game-hud">
        <span className="wait-game-score" aria-label={`${hud.popped} popped, ${hud.stars} stars`}>{hud.popped}{hud.stars > 0 ? ` ★${hud.stars}` : ''}</span>
      </p>
      <p className="wait-game-status" role="status">{status}</p>
      {/* For a keyboard or a screen reader: each answer thrown straight at the word. */}
      <div className="sr-only">
        {hud.prompt && <p>The word: {hud.prompt}</p>}
        {hud.options.map((text, index) => (
          <button key={`${hud.popped}:${index}:${text}`} type="button" onClick={() => { if (gameRef.current) aim(gameRef.current, index); }}>Throw {text}</button>
        ))}
      </div>
    </div>
  );
}
