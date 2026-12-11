import { heartsShown } from './DialoguePanel.jsx';
import { useEffect, useRef, useState } from 'react';
import { practiceVerdict } from '../practice.js';
import { pairSentences } from '../sentences.js';
import SentenceText from './SentenceText.jsx';

// Round 129: beginner mode. What the player meant, in correct target language, after an answer with a slip in it,
// and a box to say or type it once more. The conversation has already moved on (or, with no heart left, waits for
// the corrected sentence): the practice is checked here in the app, sends nothing and costs nothing.
export default function CorrectionCard({ correction, language, speaker = null, listener = null, onUse = null }) {
  const [attempt, setAttempt] = useState('');
  const [verdict, setVerdict] = useState(null); // null, or practiceVerdict's { verdict: 'right' | 'close' | 'off', look }
  const [listening, setListening] = useState(false);
  const boxRef = useRef(null);
  const verdictRef = useRef(null);
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  useEffect(() => () => { if (listenerRef.current?.listening) listenerRef.current.stop(); }, []);
  // Round 137: the box grows with its text (it wraps), and the sheet keeps the box and the verdict in view.
  // Round 190: up to five lines show at once, then it scrolls inside.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = 'auto';
    // scrollHeight leaves out the border; the padding is in it, so five lines are five line heights and the padding.
    const edge = box.offsetHeight - box.clientHeight;
    const style = typeof getComputedStyle === 'function' ? getComputedStyle(box) : null;
    const line = parseFloat(style?.lineHeight) || 22;
    const padding = (parseFloat(style?.paddingTop) || 0) + (parseFloat(style?.paddingBottom) || 0);
    box.style.height = box.scrollHeight ? `${Math.ceil(Math.min(box.scrollHeight, 5 * line + padding) + edge)}px` : '';
    box.scrollIntoView?.({ block: 'nearest' });
  }, [attempt]);
  useEffect(() => { if (verdict) verdictRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [verdict]);
  const pairs = pairSentences(correction.text, correction.translation);
  const languageName = language?.name ?? 'the target language';
  const check = (text = attempt) => {
    if (!text.trim()) return;
    // 2026-12-05 (the owner): checked, tolerantly (practiceVerdict): slips of a letter or two pass, as a microphone
    // mishears; a wrong or missing word is named. It still costs nothing and holds nothing back.
    setVerdict(practiceVerdict(text, correction.text));
  };
  const listen = () => {
    if (listening) { listener.stop(); return; }
    speaker?.stop();
    setVerdict(null);
    let heard = '';
    const started = listener.start({
      tag: language?.tag,
      onText: (text) => { heard = text; setAttempt(text); },
      onEnd: () => { setListening(false); if (heard) check(heard); },
    });
    if (started) setListening(true);
  };
  return (
    <section className="correction-card" aria-label="What you meant">
      <div className="speaker-row">
        <strong>{correction.light ? `In ${languageName}` : 'What you meant'}</strong>
        {correction.heartLost && <span className="heart-lost" aria-label={(correction.heartsLost ?? 1) === 1 ? 'One heart used' : `${correction.heartsLost} hearts used`}>−{correction.heartsLost ?? 1} ♥</span>}
      </div>
      <div className="speaker-row">
        <SentenceText className="correction-text" lang={language?.tag} text={correction.text} sentences={pairs?.native} />
        {speaker?.supported && <button type="button" className="icon-button speak-button" onClick={() => speaker.speak({ text: correction.text, tag: language?.tag })} aria-label="Hear the corrected sentence" title="Hear it">🔊</button>}
      </div>
      {correction.translation && <SentenceText className="translation" text={correction.translation} sentences={pairs?.translation} />}
      {/* Round 242: in a gate a mistake costs a heart and must still be put right; a small slip costs nothing. With no
          hearts left the gate goes on: the mistake is put right all the same. */}
      {correction.gate && (
        <p className="correction-note">
          {!correction.mistake ? 'Only small slips: no heart lost.'
            : correction.heartLost && correction.heartsLeft > 0 ? `To get past, say it again in your reply. ${correction.heartsLeft} ${correction.heartsLeft === 1 ? 'heart' : 'hearts'} left.`
              : correction.heartLost ? 'That was the last heart. To get past, say it again in your reply: the gate goes on without hearts.'
                : 'No hearts left to lose. To get past, say it again in your reply.'}
        </p>
      )}
      {/* 2026-12-05 (the owner): in the duel a slip costs nothing, nor does English; only an answer that answers nothing costs a heart. */}
      {/* 2026-12-11 (the owner): the Monk's meeting: nothing is lost, and English fills a heart as well. */}
      {correction.duel && correction.harmony && <p className="correction-note">{correction.english ? `Said in English, it fills your heart all the same. Said in ${languageName}, it primes a critical.` : 'Only slips: what you meant got across.'}</p>}
      {correction.duel && !correction.harmony && <p className="correction-note">{correction.heartLost ? `${heartsShown(correction.heartsLeft)} ${correction.heartsLeft === 1 ? 'heart' : 'hearts'} left.` : correction.english ? `Blocked in English, so no heart is lost. Said in ${languageName}, it primes a critical.` : 'Only slips: what you meant got across, and no heart is lost.'}</p>}
      {!correction.heartLost && !correction.light && !correction.gate && !correction.duel && (
        <p className="correction-note">
          No hearts left, so this one has to be said right to move on.
          {onUse && <> <button type="button" className="text-button" onClick={() => onUse(correction.text)}>Put it in the reply box</button></>}
        </p>
      )}
      <form className="practice-row" onSubmit={(event) => { event.preventDefault(); check(); }}>
        <label className="sr-only" htmlFor="practice-box">Say it yourself</label>
        <textarea id="practice-box" ref={boxRef} rows={1} value={attempt} onChange={(event) => { setAttempt(event.target.value); setVerdict(null); }} lang={language?.tag}
          onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) { event.preventDefault(); check(); } }}
          placeholder={listening ? `Listening for ${languageName}…` : 'Say it yourself (optional)'} autoComplete="off" autoCapitalize="sentences" />
        <div className="practice-buttons">
        {listener?.supported && (
          <button type="button" className={`icon-button mic-button${listening ? ' listening' : ''}`} onClick={listen} aria-pressed={listening}
            aria-label={listening ? 'Stop listening' : `Say the corrected sentence in ${languageName}`}>{listening ? '■' : '🎤'}</button>
        )}
        <button type="submit" className="secondary-button" disabled={!attempt.trim()}>Check</button>
        </div>
      </form>
      {verdict?.verdict === 'right' && <p ref={verdictRef} className="practice-verdict right" role="status">✓ That's it.</p>}
      {verdict?.verdict === 'close' && <p ref={verdictRef} className="practice-verdict right" role="status">✓ Right, with small slips{verdict.look.length ? <>: <span lang={language?.tag}>{verdict.look.join(', ')}</span></> : ''}.</p>}
      {verdict?.verdict === 'off' && <p ref={verdictRef} className="practice-verdict off" role="status">Not yet.{verdict.look.length ? <> Look again at <span lang={language?.tag}>{verdict.look.join(', ')}</span>.</> : ''} Try once more.</p>}
    </section>
  );
}
