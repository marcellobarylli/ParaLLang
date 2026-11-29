import { useState } from 'react';
import WordPop from './WordPop.jsx';
import { TUNE, tuneLine } from '../wordPop.js';

// Round 230: developer mode's "Word Pop tuning" window. A Word Pop with no reply awaited, played on the Spellbook's
// words (or a few of its own), under sliders for the throw, the table and the word's speed. Each slider applies at
// once, is kept in this browser and is used by every Word Pop; the line at the bottom is the setting to report.
const PRACTICE = [
  { id: 'p1', target: 'ciao', meaning: 'hello', meanings: ['hello'] },
  { id: 'p2', target: 'grazie', meaning: 'thank you', meanings: ['thank you'] },
  { id: 'p3', target: 'gatto', meaning: 'cat', meanings: ['cat'] },
  { id: 'p4', target: 'cane', meaning: 'dog', meanings: ['dog'] },
  { id: 'p5', target: 'mare', meaning: 'sea', meanings: ['sea'] },
];

export default function WordPopTuning({ tune, onTune, load, onClose }) {
  const [round, setRound] = useState(0); // a new game after each pop-out
  const [copied, setCopied] = useState(false);
  const line = tuneLine(tune);
  const words = async () => { try { const got = await load?.(); return got?.length >= 3 ? got : PRACTICE; } catch { return PRACTICE; } };
  const copy = async () => {
    try { await globalThis.navigator?.clipboard?.writeText(line); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  };
  return (
    <div className="pop-tuning" role="dialog" aria-label="Word Pop tuning">
      <div className="pop-tuning-panel">
        <div className="pop-tuning-head">
          <strong>Word Pop tuning</strong>
          <button type="button" className="text-button" onClick={() => onTune(null)}>Defaults</button>
          <button type="button" className="secondary-button" onClick={onClose}>Close</button>
        </div>
        <p className="pop-tuning-line"><code>{line}</code> <button type="button" className="text-button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button></p>
        <div className="pop-tuning-sliders">
          {Object.entries(TUNE).map(([key, spec]) => (
            <label key={key} className="pop-tuning-slider">
              <span>{spec.label}</span>
              <input type="range" min={spec.min} max={spec.max} step={spec.step} value={tune[key]} aria-label={spec.label} onChange={(event) => onTune({ [key]: Number(event.target.value) })} />
              <output>{tune[key]}</output>
            </label>
          ))}
        </div>
      </div>
      <div className="pop-tuning-field">
        <WordPop key={round} ready={false} name="nobody" load={words} tune={tune} status="Practice: flick the right translation at the word." onDone={() => setRound((n) => n + 1)} onEmpty={() => {}} />
      </div>
    </div>
  );
}
