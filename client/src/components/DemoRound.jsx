import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BreathIntro } from './BreathGame.jsx';
import WordSlash from './WordSlash.jsx';
import WordThrow from './WordThrow.jsx';

// 2026-12-06 (the owner): an encounter of the demo once its spoken conversations are used up (round 257's Word Pop
// encounters) is the player's class's game: Word Slash for the Knight, the 3D Word Pop for the Ninja. First a short
// screen shows the encounter's words the player has not met (from the curriculum's own entries: the word, its part of
// speech, its meanings, an example and a note; no model is asked), then the game is played at the character, as the
// menu's Minigames play it (the view's setPractice: no hearts are won or lost), until `goal` right answers. Its words
// are the encounter's (its unit's) and the Spellbook's; the encounter's go into the Spellbook when it is finished
// (finishPop), so the pool grows as the road goes on. Where the 3D game cannot be played, `onFallback` (Word Hockey).

const FOE_WAIT_MS = 4000; // how long the game waits for its opponent to stand in the view

/** The encounter's words the Spellbook does not hold yet. */
export function newWordsOf(words = [], cards = []) {
  const known = new Set(cards.map((card) => card.vocabularyId));
  return words.filter((word) => !known.has(word.id));
}

/** The game's words: the encounter's first, then the Spellbook's, each once. */
export function demoDeck(words = [], more = []) {
  const seen = new Set();
  return [...words, ...more].filter((word) => word?.id && !seen.has(word.id) && seen.add(word.id));
}

export function NewWords({ words, name, gameLabel, goal, onPlay }) {
  return (
    <section className="new-words" role="dialog" aria-label="New words">
      <h2>New words</h2>
      <p className="new-words-lead">Learn these, then {gameLabel} with {name}: {goal} right answers move you on.</p>
      <ul className="new-words-list">
        {words.map((word) => (
          <li key={word.id}>
            <p className="new-word"><strong lang="target">{word.target}</strong>{word.pos ? <small> {word.pos}</small> : null}<span> {word.meanings?.length ? word.meanings.join(', ') : word.meaning}</span></p>
            {word.example && <p className="new-word-example"><em>{word.example.target}</em> {word.example.english}</p>}
            {word.note && <p className="new-word-note">{word.note}</p>}
          </li>
        ))}
      </ul>
      <button type="button" className="primary-button big-button" onClick={onPlay}>Play</button>
    </section>
  );
}

// 2026-12-10 (the owner): `intro` is the class game's card (intros.js) when it has not been told yet: it is shown once
// before the first game, after the new words; `onTold` marks it told.
export default function DemoRound({ pop, game, weapon, name, cards = [], view, slash, thrown, loadMore, seen, onPop, onWind = null, classic = false, onFinish, onFallback, intro = null, onTold = null }) {
  const fresh = newWordsOf(pop.words, cards);
  const [told] = useState(intro); // the card as it was when the round began: telling it does not take it away
  const [phase, setPhase] = useState(fresh.length ? 'words' : told ? 'intro' : 'game');
  const [round, setRound] = useState(0); // a game stopped short of the goal starts again
  const [foe, setFoe] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;
  const label = game === 'slash' ? 'fight' : 'throw words';

  useEffect(() => {
    if (phase !== 'game') return undefined;
    const current = viewRef.current;
    current?.setPractice?.({ on: true, weapon });
    const began = Date.now();
    const timer = setInterval(() => {
      if (viewRef.current?.duel?.opponent) { clearInterval(timer); setFoe(true); return; }
      if (Date.now() - began > FOE_WAIT_MS) { clearInterval(timer); fallbackRef.current?.(); }
    }, 60);
    return () => { clearInterval(timer); current?.setPractice?.({ on: false }); };
  }, [phase]);

  const load = async () => demoDeck(pop.words, await Promise.resolve().then(loadMore).catch(() => []));
  const done = (score) => {
    if ((score?.hits ?? 0) >= pop.goal) onFinish({ popped: pop.goal });
    else setRound((count) => count + 1);
  };
  const common = { ready: false, name, load, seen, onPop, classic, goal: pop.goal, onDone: done, onFail: () => fallbackRef.current?.() };
  if (phase === 'words') {
    const screen = <div className="new-words-layer"><NewWords words={fresh} name={name} gameLabel={label} goal={pop.goal} onPlay={() => setPhase(told ? 'intro' : 'game')} /></div>;
    return typeof document !== 'undefined' && document.body ? createPortal(screen, document.body) : screen;
  }
  if (phase === 'intro') {
    const card = <BreathIntro entry={told} fixed onBegin={() => { onTold?.(); setPhase('game'); }} />;
    return typeof document !== 'undefined' && document.body ? createPortal(card, document.body) : card;
  }
  if (!foe) return null;
  if (game === 'slash' && slash) return <WordSlash key={round} game={slash} onWind={onWind} {...common} />;
  if (game === 'throw' && thrown) return <WordThrow key={round} game={thrown} practice {...common} />;
  return null;
}
