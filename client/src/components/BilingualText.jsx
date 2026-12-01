import { useEffect, useRef, useState } from 'react';
import { pairSentences } from '../sentences.js';
import { WORD_REVEAL, revealPlan, shownAt } from '../wordReveal.js';
import SentenceText from './SentenceText.jsx';

// The lines already revealed on this page, by message and translation: a line is revealed once, however often the
// panel is drawn again.
const revealed = new Set();

/**
 * The owner (2026-12-01): with `reveal`, a colour-matched line and its translation appear one word at a time, in both
 * languages together (wordReveal.js). A tap on the line shows the rest at once. A line whose translation comes later
 * (Translate sentence) was read already: its words stay, uncoloured, and take their colours as the translation comes.
 */
function useWordReveal(message, pairs, reveal) {
  const key = `${message.id}:${message.dialogue.translation ?? ''}`;
  const untranslated = useRef(!message.dialogue.translation);
  if (!message.dialogue.translation) untranslated.current = true;
  const [run, setRun] = useState(null); // { key, step, plan } while a reveal plays
  const timer = useRef(null);
  const live = Boolean(reveal && pairs && !revealed.has(key));
  const stop = () => { clearInterval(timer.current); timer.current = null; };
  useEffect(() => {
    // Keyed on the line, not on `live`: marking the line revealed must not stop its own reveal.
    if (!reveal || !pairs || revealed.has(key)) return undefined;
    revealed.add(key);
    const plan = revealPlan(pairs);
    setRun({ key, step: 0, plan });
    timer.current = setInterval(() => {
      setRun((current) => {
        if (!current || current.key !== key) return current;
        if (current.step + 1 >= plan.steps) { stop(); return null; }
        return { ...current, step: current.step + 1 };
      });
    }, WORD_REVEAL.ms);
    // A reveal cut short (the panel closed, or drawn twice by React's strict mode) is played again next time.
    return () => { const cut = timer.current !== null; stop(); setRun(null); if (cut) revealed.delete(key); };
  }, [reveal, Boolean(pairs), key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Drawn before the effect has started it, the line is already wholly pending, so it never shows whole first.
  const playing = run?.key === key ? run : live ? { step: 0, plan: revealPlan(pairs) } : null;
  return {
    shown: playing ? shownAt(playing.plan, playing.step) : null,
    pending: untranslated.current ? 'plain' : 'hide',
    finish: () => { stop(); revealed.add(key); setRun(null); },
  };
}

export default function BilingualText({ message, language, onHelp, disabled = false, reveal = false, free = false }) {
  const { dialogue, protected: isProtected } = message;
  const pairs = pairSentences(dialogue.native, dialogue.translation); // round 142: matched sentences share a colour
  const words = useWordReveal(message, pairs, reveal);
  return (
    <div className={`bilingual-text${words.shown ? ' revealing' : ''}`} onClick={words.shown ? words.finish : undefined}>
      <SentenceText className="native-line" lang={language?.tag} text={dialogue.native} sentences={pairs?.native} shown={words.shown?.native} pending={words.pending} />
      {/* Round 149: the translation stands directly under the line, with nothing between them; the words come after. */}
      {dialogue.translation ? (
        <SentenceText className="translation" role="status" text={dialogue.translation} sentences={pairs?.translation} shown={words.shown?.translation} />
      ) : (
        <button
          type="button"
          className="secondary-button"
          disabled={disabled}
          onClick={() => onHelp({ kind: 'sentence', messageId: message.id })}
        >
          Translate sentence
        </button>
      )}
      <div className="word-actions" aria-label="Word translations">
        {dialogue.words.map((word) => (
          <div className="word-help" key={word.vocabularyId}>
            <button
              type="button"
              className="text-button"
              disabled={disabled || Boolean(word.meaning)}
              onClick={() => onHelp({ kind: 'word', messageId: message.id, vocabularyId: word.vocabularyId })}
              aria-label={`Translate word: ${word.canonicalTarget}`}
            >
              <span lang={language?.tag}>{word.canonicalTarget}</span>
            </button>
            {word.meaning && <span role="status"> — {word.meaning} <small>({word.partOfSpeech.replaceAll('_', ' ')})</small></span>}
          </div>
        ))}
      </div>
      {isProtected && !free && <small className="protected-note">{dialogue.translation ? 'Word translations use your companion hint allowance.' : 'Active-message translations use your companion hint allowance.'}</small>}
    </div>
  );
}
