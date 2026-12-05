import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// 2026-12-05 (the owner): Word Slash's page (the game itself is scene/wordSlash.js, in the view). The word hangs on
// the placard on the character's chest; the three answers are buttons at the bottom, in plain large type. A right tap
// strikes the character with the player's sword, a wrong one lets its blow through. `game` is the view's; `load` gives
// the words (the Spellbook's); `ready` says the reply has come, and the next tap is the last. `onDone(score)` is
// called once it is over, with { hits, wounds }; `onFail()` when it cannot be played here.
const LABEL_MS = 1400;

/** The answers' type size in rem: as large as lets the longest word of the three fit a button unbroken. */
export function typeFor(options) {
  const longest = Math.max(0, ...options.flatMap((text) => String(text).split(/\s+/)).map((word) => [...word].length));
  return longest > 11 ? 0.86 : longest > 8 ? 1 : 1.2;
}

export default function WordSlash({ game, ready, name = 'them', languageName = 'the language', load, seen = {}, onPop = null, onDone, onFail }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const popRef = useRef(onPop);
  popRef.current = onPop;
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(null); // { sense, options, picked, right }
  const [labels, setLabels] = useState([]);
  const [score, setScore] = useState({ hits: 0, wounds: 0 });
  const finished = useRef(false);

  useEffect(() => {
    let alive = true;
    const finish = (result) => {
      if (finished.current) return;
      finished.current = true;
      for (const id of result.popIds ?? []) popRef.current?.(id);
      doneRef.current?.(result);
    };
    const show = (text, kind) => {
      const key = `${Date.now()}:${Math.random()}`;
      setLabels((list) => [...list.slice(-1), { key, text, kind }]);
      setTimeout(() => { if (alive) setLabels((list) => list.filter((label) => label.key !== key)); }, LABEL_MS);
    };
    const listen = (event) => {
      if (!alive) return;
      if (typeof window !== 'undefined') (window.__wordSlashEvents ??= []).push(event); // for the browser check
      if (event.kind === 'deal') setRound({ sense: event.sense, options: event.options, picked: null, right: null });
      if (event.kind === 'hit' || event.kind === 'wound') {
        setRound((now) => (now ? { ...now, picked: event.index, right: event.right } : now));
        setScore((now) => ({ hits: now.hits + (event.kind === 'hit' ? 1 : 0), wounds: now.wounds + (event.kind === 'wound' ? 1 : 0) }));
        if (event.kind === 'hit') show(`Hit! ${event.text} = ${event.answer}${event.first ? `   −1 ♥ for ${name}` : ''}`, 'hit');
        else show(`Wrong: ${event.text} = ${event.answer}${event.first ? '   −1 ♥ for you' : ''}`, 'miss');
      }
      if (event.kind === 'done') finish(event);
    };
    Promise.resolve().then(() => load?.()).then((words) => words, () => []).then((words) => {
      if (!alive) return;
      if (!game?.start({ words, seen, onEvent: listen })) { failRef.current?.(); return; }
      setStarted(true);
    });
    return () => { alive = false; if (game?.playing) game.stop(); };
  }, []);

  useEffect(() => { game?.setReady(ready); }, [ready, started]);

  const stopNow = () => {
    const state = game?.state ?? {};
    const result = state.playing ? { hits: state.hits, wounds: state.wounds } : score;
    game?.stop();
    if (!finished.current) { finished.current = true; doneRef.current?.(result); }
  };
  const into = round?.sense === 'target' ? 'English' : languageName;
  const status = !started ? 'Opening the Spellbook…'
    : ready ? `${name} has answered. One last tap.` : `Tap the ${into} for the word on ${name}'s sign. Right, and your sword strikes; wrong, and ${name}'s gets through.`;
  const layer = (
    <div className="word-slash" role="group" aria-label="Word Slash">
      <p className="word-slash-status" role="status">{status}{score.hits > 0 ? ` ⚔${score.hits}` : ''}</p>
      <div className="word-slash-labels" aria-live="polite">
        {labels.map((label) => <p key={label.key} className={`word-slash-label ${label.kind}`}>{label.text}</p>)}
      </div>
      {round && (
        <div className="word-slash-options">
          {round.options.map((text, index) => {
            const mark = round.picked === null ? '' : index === round.right ? ' right' : index === round.picked ? ' wrong' : ' out';
            return (
              <button key={`${index}:${text}`} type="button" className={`word-slash-option${mark}`} style={{ fontSize: `${typeFor(round.options)}rem` }} disabled={round.picked !== null} onClick={() => game?.pick(index)}>{text}</button>
            );
          })}
        </div>
      )}
      {ready && started && <button type="button" className="text-button word-slash-skip" onClick={stopNow}>Read the reply</button>}
    </div>
  );
  return typeof document !== 'undefined' && document.body ? createPortal(layer, document.body) : layer;
}
