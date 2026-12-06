import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// 2026-12-05 (the owner): the 3D Word Pop's page (the game itself is scene/wordThrow.js, in the view). While it runs a
// see-through layer over the whole screen takes the thumb: a board taken up at the bottom is flicked at the placard on
// the character's chest. `game` is the view's; `load` gives the words (the Spellbook's, asked for as each line comes,
// so the game opens at once); `ready` says the reply has come, and the next throw is the last. `onDone(score)` is
// called once it is over; `onFail()` when it cannot be played here (too few words, nobody to throw at).
const LABEL_MS = 1300;

// 2026-12-06 (the owner): `classic` (developer mode) keeps the placard on the chest as the word and the target; else the
// word is in a grey box over the head and the character itself is the target.
// 2026-12-06 (the owner): `goal` (the demo's encounters): the game ends by itself that many hits in, a moment after the
// last, so the hit is seen.
const GOAL_PAUSE_MS = 900;

export default function WordThrow({ game, ready, name = 'them', load, seen = {}, onPop = null, onDone, onFail, practice = false, classic = false, goal = null }) {
  const layerRef = useRef(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const popRef = useRef(onPop);
  popRef.current = onPop;
  const [started, setStarted] = useState(false);
  const [labels, setLabels] = useState([]); // [{ key, text, kind }]
  const [options, setOptions] = useState([]);
  const [hits, setHits] = useState(0);
  const finished = useRef(false);

  useEffect(() => {
    let alive = true;
    const finish = (score) => {
      if (finished.current) return;
      finished.current = true;
      for (const id of score.popIds ?? []) popRef.current?.(id);
      doneRef.current?.(score);
    };
    const listen = (event) => {
      if (!alive) return;
      if (typeof window !== 'undefined') (window.__wordThrowEvents ??= []).push(event); // for the browser check and the console
      if (event.kind === 'deal') setOptions(game.state.boards?.map((board) => board.text) ?? []);
      if (event.kind === 'hit') {
        setHits((count) => count + 1);
        const label = [event.curve ? 'CURVEBALL!' : 'HIT!', `${event.text} = ${event.answer}`, event.first && !practice ? `−½ ♥ for ${name}` : null].filter(Boolean).join('  ');
        show(label, event.curve ? 'curve' : 'hit');
      }
      if (event.kind === 'miss') show(`${event.how === 'short' ? 'Short!' : event.how === 'wide' ? 'Wide!' : 'Wrong word!'} ${name} strikes you${event.first && !practice ? ': −½ ♥' : '.'}`, 'miss');
      if (event.kind === 'done') finish(event);
    };
    const show = (text, kind) => {
      const key = `${Date.now()}:${Math.random()}`;
      setLabels((list) => [...list.slice(-2), { key, text, kind }]);
      setTimeout(() => { if (alive) setLabels((list) => list.filter((label) => label.key !== key)); }, LABEL_MS);
    };
    Promise.resolve().then(() => load?.()).then((words) => words, () => []).then((words) => {
      if (!alive) return;
      if (!game?.start({ words, seen, onEvent: listen, classic })) { failRef.current?.(); return; }
      setStarted(true);
    });
    return () => { alive = false; if (game?.state.playing) game.stop(); };
  }, []);

  useEffect(() => { game?.setReady(ready); }, [ready, started]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !game) return undefined;
    const send = (kind) => (event) => {
      event.stopPropagation(); // the view's own look-about does not see the thumb
      if (game.pointer(kind, event.clientX, event.clientY, event.timeStamp, event.pointerId) && kind === 'down') {
        try { layer.setPointerCapture?.(event.pointerId); } catch { /* not a live pointer */ }
      }
    };
    const handlers = { pointerdown: send('down'), pointermove: send('move'), pointerup: send('up'), pointercancel: send('cancel') };
    for (const [type, handler] of Object.entries(handlers)) layer.addEventListener(type, handler);
    return () => { for (const [type, handler] of Object.entries(handlers)) layer.removeEventListener(type, handler); };
  }, [game]);

  const stopNow = () => {
    const score = game?.state.playing ? { hits: game.state.hits, wounds: game.state.wounds, throws: game.state.throws, curves: game.state.curves } : { hits };
    game?.stop();
    if (!finished.current) { finished.current = true; doneRef.current?.(score); }
  };
  useEffect(() => {
    if (!goal || hits < goal) return undefined;
    const timer = setTimeout(stopNow, GOAL_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [goal, hits]);
  // 2026-12-06 (the owner): in the default look the target is the character itself; in the old look, the placard.
  const aimAt = classic ? `the sign on ${name}'s chest` : name;
  const status = !started ? 'Opening the Spellbook…'
    : goal ? `Flick the right word at ${aimAt}: ${Math.min(hits, goal)} of ${goal} hits.`
    : practice ? `Flick the right word at ${aimAt}. Circle your thumb first to curve it.` // 2026-12-06: the menu's Minigames
    : ready ? `${name} has answered. One last throw.` : `Waiting for ${name}. Flick the right word at ${aimAt}. Circle your thumb first to curve it.`;
  // Over the whole page, outside the faded sheet (which takes no pointer and is see-through while the game runs).
  const layer = (
    <div ref={layerRef} className="word-throw" role="group" aria-label="3D Word Pop">
      <p className="word-throw-status" role="status">{status}{hits > 0 && !goal ? ` ★${hits}` : ''}</p>
      {ready && started && <button type="button" className="text-button word-throw-skip" onPointerDown={(event) => event.stopPropagation()} onClick={stopNow}>Read the reply</button>}
      <div className="word-throw-labels" aria-live="polite">
        {labels.map((label) => <p key={label.key} className={`word-throw-label ${label.kind}`}>{label.text}</p>)}
      </div>
      {/* For a keyboard or a screen reader: each answer thrown straight at the placard. */}
      <div className="sr-only">
        {options.map((text, index) => <button key={`${index}:${text}`} type="button" onClick={() => game?.throwAt(index)}>Throw {text}</button>)}
      </div>
    </div>
  );
  return typeof document !== 'undefined' && document.body ? createPortal(layer, document.body) : layer;
}
