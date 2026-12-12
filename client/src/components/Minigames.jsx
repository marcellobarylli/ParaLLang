import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import BreathGame from './BreathGame.jsx';
import WaitGame from './WaitGame.jsx';
import WordPop from './WordPop.jsx';
import WordThrow from './WordThrow.jsx';
import WordSlash from './WordSlash.jsx';

// 2026-12-06 (the owner): the menu's Minigames. Every wait game, played for as long as the player likes: never `ready`,
// so no game ends by itself, and nothing is sent to the server (no hearts are won or lost). A 3D game is played at the
// character of the conversation open, or where there is none, at a figure the view makes at the player's site
// (roadView.js and levelView.js setPractice). Stop ends it.
export const MINIGAMES = [
  { id: 'slash', label: 'Word Slash', note: "The Knight's game: tap the right word before the blow lands.", three: true, weapon: 'sword' },
  { id: 'throw', label: 'Word Pop 3D', note: "The Ninja's game: flick the right word at the character, its word over its head.", three: true, weapon: 'shuriken' },
  { id: 'pop', label: 'Word Hockey', note: 'Flick the right translation at the word.' },
  { id: 'invaders', label: 'Invaders', note: 'Drag left and right. One life, and again.' },
  { id: 'breathing', label: 'Breathing', note: "The Monk's game: hold to breathe in, let go to breathe out." },
];

export function minigame(id) {
  return MINIGAMES.find((game) => game.id === id) ?? null;
}

/** The list. `can3D` says whether a 3D game can be played where the camera is now. */
export function MinigamesSheet({ can3D, onPick, onClose }) {
  return (
    <div className="overlay menu-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="game-menu minigames-sheet" aria-label="Minigames">
        <div className="panel-heading"><h2>Minigames</h2><button type="button" className="secondary-button" onClick={onClose}>Close</button></div>
        <ul className="menu-list">
          {MINIGAMES.map((game) => (
            <li key={game.id}>
              <button type="button" onClick={() => onPick(game.id)} disabled={game.three && !can3D}>
                {game.label} <small>{game.three && !can3D ? 'Stand at a site to play this one' : game.note}</small>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const FOE_WAIT_MS = 4000; // how long a 3D game waits for its opponent to stand in the view

/**
 * One game, played until Stop. `view` is the 3D view (setPractice, duel), `slash` and `thrown` the view's games.
 */
export function Practice({ id, name, view, slash, thrown, load, seen, onPop, onWind = null, onStop, classic = false }) {
  const game = minigame(id);
  const [round, setRound] = useState(0); // a game that ends (Word Hockey's words run out) starts again
  const [foe, setFoe] = useState(!game?.three);
  const [failed, setFailed] = useState(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    if (!game?.three) return undefined;
    const current = viewRef.current;
    current?.setPractice?.({ on: true, weapon: game.weapon });
    const began = Date.now();
    const timer = setInterval(() => {
      if (viewRef.current?.duel?.opponent) { clearInterval(timer); setFoe(true); return; }
      if (Date.now() - began > FOE_WAIT_MS) { clearInterval(timer); setFailed('Nobody can be stood here to fight. Try it at a site.'); }
    }, 60);
    return () => { clearInterval(timer); current?.setPractice?.({ on: false }); };
  }, [id]);

  if (!game) return null;
  const again = () => setRound((count) => count + 1);
  const fail = (why) => () => setFailed(why);
  const few = 'Your Spellbook has too few words for this yet. Talk to someone first.';
  const words = { load, seen, onPop };
  // Over the page's own layers, as the 3D games' are (portalled to the body: the app's shell is a stacking context).
  const layer = (
    <div className={`practice${game.three ? ' three' : ''}`} data-game={id}>
      <div className="practice-bar">
        <span className="practice-name">{game.label}</span>
        <button type="button" className="secondary-button" onClick={onStop}>Stop</button>
      </div>
      {failed && <p className="practice-note" role="status">{failed}</p>}
      {!failed && game.three && foe && id === 'slash' && slash && (
        <WordSlash key={round} game={slash} ready={false} name={name} onWind={onWind} classic={classic} {...words} onDone={again} onFail={fail(few)} />
      )}
      {!failed && game.three && foe && id === 'throw' && thrown && (
        <WordThrow key={round} game={thrown} ready={false} name={name} practice classic={classic} {...words} onDone={again} onFail={fail(few)} />
      )}
      {!failed && !game.three && (
        <div className="practice-field">
          {id === 'pop' && <WordPop key={round} ready={false} name={name} practice {...words} onDone={again} onEmpty={fail(few)} />}
          {id === 'invaders' && <WaitGame key={round} ready={false} name={name} practice onDone={again} />}
          {id === 'breathing' && <BreathGame key={round} ready={false} {...words} onDone={again} />}
        </div>
      )}
    </div>
  );
  return typeof document !== 'undefined' && document.body ? createPortal(layer, document.body) : layer;
}
