// The game guide (the owner, 2026-12-06): ask about the game ("is there a setting for…", "can I…") and Claude
// answers from the game's code as deployed (server/src/guide). It only reads the code: it changes nothing. The
// conversation stays in this panel while the page is open; the server keeps none of it.
import { useEffect, useRef, useState } from 'react';
import { learningApi } from '../api/encounter.js';

const GREETING = 'Ask me anything about the game: whether there is a setting for something, how to do something, or why something happens. I read the game\'s code to answer, and I can\'t change anything.';
const EXAMPLES = ['Can I turn the music off?', 'How do I move my save to another device?', 'What does Absurdist do?'];
let kept = []; // the conversation, kept while the page is open

export default function GameGuide({ onClose, ask = learningApi.askGuide }) {
  const [turns, setTurns] = useState(kept);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const stop = useRef(null);
  const end = useRef(null);

  useEffect(() => { kept = turns; end.current?.scrollIntoView?.({ block: 'end' }); }, [turns, busy]);
  useEffect(() => () => stop.current?.abort(), []);

  const send = async (text) => {
    const asked = text.trim();
    if (!asked || busy) return;
    const history = [...turns, { role: 'user', text: asked }];
    setTurns(history);
    setQuestion('');
    setError(null);
    setBusy(true);
    stop.current = new AbortController();
    try {
      const { answer } = await ask(history, stop.current.signal);
      setTurns([...history, { role: 'guide', text: answer }]);
    } catch (problem) {
      if (problem?.name === 'AbortError') return;
      setTurns(turns);
      setQuestion(asked);
      setError(problem?.message ?? 'The guide did not answer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="settings-sheet game-guide" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <div className="panel-heading"><h2 id="guide-title">Game guide</h2><button type="button" className="secondary-button" onClick={onClose}>Close</button></div>
        <div className="guide-log" aria-live="polite">
          <p className="guide-turn guide">{GREETING}</p>
          {turns.map((turn, index) => <p key={index} className={`guide-turn ${turn.role}`}>{turn.text}</p>)}
          {busy && <p className="guide-turn guide thinking" role="status">Reading the code…</p>}
          {!turns.length && !busy && (
            <div className="guide-examples">
              {EXAMPLES.map((example) => <button key={example} type="button" className="secondary-button" onClick={() => send(example)}>{example}</button>)}
            </div>
          )}
          <div ref={end} />
        </div>
        {error && <p className="guide-error" role="alert">{error}</p>}
        <form className="guide-ask" onSubmit={(event) => { event.preventDefault(); send(question); }}>
          <textarea aria-label="Your question" rows={2} maxLength={4000} value={question} disabled={busy} placeholder="Is there a setting for…"
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(question); } }} />
          <button type="submit" className="primary-button" disabled={busy || !question.trim()}>Ask</button>
        </form>
        {turns.length > 0 && !busy && <button type="button" className="secondary-button guide-clear" onClick={() => { setTurns([]); setError(null); }}>Start a new conversation</button>}
      </section>
    </div>
  );
}
