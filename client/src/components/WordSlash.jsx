import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// 2026-12-05 (the owner): Word Slash's page (the game itself is scene/wordSlash.js, in the view). The word hangs on
// the placard on the character's chest; the three answers are buttons in plain large type. `game` is the view's; `load`
// gives the words (the Spellbook's); `ready` says the reply has come, and the next tap is the last. `onDone(score)` is
// called once it is over, with { hits, wounds }; `onFail()` when it cannot be played here.
// 2026-12-06 (the owner): no line of instructions over the view and no label of the translation after a tap: the
// buttons' colours say what was right. Turn by turn: on a strike turn the answers are at the bottom; on a deflect turn
// they are a red guard round the placard, with a bar of the time left before the character's raised blade comes down.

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
  const [round, setRound] = useState(null); // { turn, sense, options, window, picked, right, key }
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
    const listen = (event) => {
      if (!alive) return;
      if (typeof window !== 'undefined') (window.__wordSlashEvents ??= []).push(event); // for the browser check
      if (event.kind === 'deal') setRound({ turn: event.turn, sense: event.sense, options: event.options, window: event.window, picked: null, right: null, key: `${Date.now()}` });
      if (['hit', 'blocked', 'parry', 'wound'].includes(event.kind)) {
        setRound((now) => (now ? { ...now, picked: event.index, right: event.right } : now));
        setScore((now) => ({ hits: now.hits + (event.kind === 'hit' ? 1 : 0), wounds: now.wounds + (event.kind === 'wound' ? 1 : 0) }));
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
  const deflect = round?.turn === 'deflect';
  const layer = (
    <div className={`word-slash${deflect ? ' deflect' : ' strike'}`} role="group" aria-label={deflect ? `Word Slash: deflect ${name}'s blow` : 'Word Slash: strike'}>
      {round && deflect && round.right === null && round.window && (
        <div className="word-slash-time" aria-hidden="true"><span key={round.key} style={{ animationDuration: `${round.window}s` }} /></div>
      )}
      {round && (
        <div className="word-slash-options">
          {round.options.map((text, index) => {
            const mark = round.picked === null && round.right === null ? '' : index === round.right ? ' right' : index === round.picked ? ' wrong' : ' out';
            return (
              <button key={`${round.key}:${index}:${text}`} type="button" className={`word-slash-option${mark}`} style={{ fontSize: `${typeFor(round.options)}rem` }} disabled={round.picked !== null || round.right !== null} onClick={() => game?.pick(index)}>{text}</button>
            );
          })}
        </div>
      )}
      {ready && started && <button type="button" className="text-button word-slash-skip" onClick={stopNow}>Read the reply</button>}
    </div>
  );
  return typeof document !== 'undefined' && document.body ? createPortal(layer, document.body) : layer;
}
