import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// 2026-12-05 (the owner): Word Slash's page (the game itself is scene/wordSlash.js, in the view). The word hangs on
// the placard on the character's chest; the three answers are buttons at the bottom, in plain large type. A right tap
// strikes the character with the player's sword, a wrong one lets its blow through. `game` is the view's; `load` gives
// the words (the Spellbook's); `ready` says the reply has come, and the next tap is the last. `onDone(score)` is
// called once it is over, with { hits, wounds }; `onFail()` when it cannot be played here.
// 2026-12-06 (the owner): a race (scene/wordSlash.js): fast and right strikes, a little slower clashes, too slow and the
// character's blow lands. It is seen coming: the screen's border swells while the character winds up, with a step up
// where a strike turns into a clash, and `onWind(windows)` starts a rising wind with it (`onWind(null)` stops it).
const LABEL_MS = 1400;

/** The answers' type size in rem: as large as lets the longest word of the three fit a button unbroken. */
export function typeFor(options) {
  const longest = Math.max(0, ...options.flatMap((text) => String(text).split(/\s+/)).map((word) => [...word].length));
  return longest > 11 ? 0.86 : longest > 8 ? 1 : 1.2;
}

export default function WordSlash({ game, ready, name = 'them', languageName = 'the language', onWind = null, load, seen = {}, onPop = null, onDone, onFail }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const failRef = useRef(onFail);
  failRef.current = onFail;
  const windRef = useRef(onWind);
  windRef.current = onWind;
  const popRef = useRef(onPop);
  popRef.current = onPop;
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(null); // { sense, options, picked, right, windows, deal }
  const [labels, setLabels] = useState([]);
  const [score, setScore] = useState({ hits: 0, wounds: 0 });
  const finished = useRef(false);
  const edgeRef = useRef(null);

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
      if (event.kind === 'deal') windRef.current?.(event.windows ?? null);
      if (event.kind === 'hit' || event.kind === 'wound' || event.kind === 'clash' || event.kind === 'done') windRef.current?.(null);
      if (event.kind === 'deal') setRound((now) => ({ sense: event.sense, options: event.options, picked: null, right: null, late: false, windows: event.windows ?? null, deal: (now?.deal ?? 0) + 1 }));
      if (event.kind === 'hit' || event.kind === 'wound' || event.kind === 'clash') {
        setRound((now) => (now ? { ...now, picked: event.index, right: event.right, late: event.late === true } : now));
        setScore((now) => ({ hits: now.hits + (event.kind === 'hit' ? 1 : 0), wounds: now.wounds + (event.kind === 'wound' ? 1 : 0) }));
        if (event.kind === 'hit') show(`Hit! ${event.text} = ${event.answer}${event.first ? `   −1 ♥ for ${name}` : ''}`, 'hit');
        else if (event.kind === 'clash') show(`Clash! ${event.text} = ${event.answer}`, 'clash');
        else if (event.late) show(`Too slow: ${event.text} = ${event.answer}${event.first ? '   −1 ♥ for you' : ''}`, 'miss');
        else show(`Wrong: ${event.text} = ${event.answer}${event.first ? '   −1 ♥ for you' : ''}`, 'miss');
      }
      if (event.kind === 'done') finish(event);
    };
    Promise.resolve().then(() => load?.()).then((words) => words, () => []).then((words) => {
      if (!alive) return;
      if (!game?.start({ words, seen, onEvent: listen })) { failRef.current?.(); return; }
      setStarted(true);
    });
    return () => { alive = false; windRef.current?.(null); if (game?.playing) game.stop(); };
  }, []);

  useEffect(() => { game?.setReady(ready); }, [ready, started]);
  // The border follows the game's own clock (the view's, which a slow frame holds back), not the page's: its animation
  // stays paused, set each frame to the time into the race.
  useEffect(() => {
    if (!started || typeof window === 'undefined' || !window.requestAnimationFrame) return undefined;
    let frame = window.requestAnimationFrame(function follow() {
      const delay = `${-(game?.elapsed ?? 0)}s`;
      const edge = edgeRef.current;
      if (edge) { edge.style.animationDelay = delay; if (edge.firstChild) edge.firstChild.style.animationDelay = delay; }
      frame = window.requestAnimationFrame(follow);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [started, game]);

  const stopNow = () => {
    const state = game?.state ?? {};
    const result = state.playing ? { hits: state.hits, wounds: state.wounds } : score;
    game?.stop();
    if (!finished.current) { finished.current = true; doneRef.current?.(result); }
  };
  const into = round?.sense === 'target' ? 'English' : languageName;
  const status = !started ? 'Opening the Spellbook…'
    : ready ? `${name} has answered. One last tap.` : `Tap the ${into} for the word on ${name}'s sign. Quick, and your sword strikes first; slower, and the blades clash; too slow or wrong, and ${name}'s gets through.`;
  // The border swells over the time to the character's blow (index.css: its step up at three fifths, where 1.5 s of
  // 2.5 s turns a strike into a clash); once the tap is made, or the blow has landed, it fades where it was.
  const windows = round?.windows;
  const racing = round && round.picked === null && !round.late;
  const edge = windows ? { animationDuration: `${windows.hit}s`, animationPlayState: 'paused', animationDelay: '0s' } : null;
  const layer = (
    <div className="word-slash" role="group" aria-label="Word Slash">
      {edge && <div key={round.deal} ref={edgeRef} className={`word-slash-edge${racing ? '' : ' over'}`} style={edge} aria-hidden="true"><div className="word-slash-throb" style={edge} /></div>}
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
