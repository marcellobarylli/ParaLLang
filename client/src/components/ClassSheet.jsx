// 2026-12-06 (the owner): the player's class. A new game asks it on the title, after the language and the level
// (ClassChoice); the menu's Class opens this sheet, where it can be changed at any time. The class is the weapon of the
// duel and the game played there while a reply is awaited (display.js CLASSES): the Knight's sword and Word Slash, the
// Ninja's shurikens and Word Pop 3D, the Monk's breathing and hearts that fill (2026-12-11).
import { CLASSES } from '../display.js';

// A sword and a shuriken, small, in the game's gold: the class's mark beside its name.
export function ClassMark({ id }) {
  // 2026-12-11 (the owner): the Monk's ensō, a circle brushed in one breath and left open.
  if (id === 'monk') {
    return (
      <svg className="class-mark class-mark-enso" viewBox="-12 -12 24 24" aria-hidden="true">
        <path d="M6.5 -7.6 A10 10 0 1 0 9.6 2.8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  return id === 'ninja' ? (
    <svg className="class-mark" viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z" transform="rotate(45)" />
      <circle r="2.2" className="class-mark-hole" />
    </svg>
  ) : (
    <svg className="class-mark" viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M-1.4 -11 L1.4 -11 L1.4 4 L-1.4 4 Z M0 -12.5 L1.4 -11 L-1.4 -11 Z M-6 4 L6 4 L6 6 L-6 6 Z M-1.2 6 L1.2 6 L1.2 10 L-1.2 10 Z" transform="rotate(35)" />
    </svg>
  );
}

/** The classes as a choice: `picked` is the class now (or null), `onPick(id)` chooses one. */
// 2026-12-11 (the owner): `note`, a line under the choices (the title's says the class can be changed later).
export function ClassChoice({ picked = null, onPick, disabled = false, legend = 'Choose your class', className = 'title-level title-class', note = null }) {
  return (
    <fieldset className={className} aria-label="Your class" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="class-options">
        {CLASSES.map((entry) => (
          <label key={entry.id} className={entry.id === picked ? 'chosen' : undefined}>
            <input type="radio" name="hero-class" value={entry.id} checked={entry.id === picked} onChange={() => onPick(entry.id)} />
            <span><ClassMark id={entry.id} /><strong>{entry.label}</strong><small>{entry.note}</small></span>
          </label>
        ))}
      </div>
      {note && <p className="class-note">{note}</p>}
    </fieldset>
  );
}

export default function ClassSheet({ picked, onPick, onClose }) {
  return (
    <div className="overlay menu-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="game-menu class-sheet" aria-label="Class">
        <div className="panel-heading"><h2>Class</h2><button type="button" className="secondary-button" onClick={onClose}>Close</button></div>
        <ClassChoice picked={picked} onPick={onPick} legend="Change it whenever you like. The next duel is fought as the class chosen." className="class-choice" />
      </section>
    </div>
  );
}
