import { useEffect, useRef, useState } from 'react';
import BilingualText from './BilingualText.jsx';
import NarrativeText from './NarrativeText.jsx';

// Round 115: the conversation of the dungeon's current site. The character's name comes from the encounter (the
// old screen named Gerald). The sheet around it scrolls.
// Round 126: with `onSpeak`, each of the character's lines has a 🔊 that reads it aloud in the character's voice.
// Round 129: in beginner mode the objective card shows the conversation's hearts.
// Round 132: the objective box is no longer pinned. It stands after the character's opening line, where the player
// should answer, then the tutorial's briefing, then the rest of the conversation. When the box has been scrolled
// out of the top of the text, a one-line bar is pinned there: a tap unfolds the objectives, another folds them.

// What the box and the unfolded bar both show: the objectives open now.
// The owner (2026-12-01): under them only one small line (answer in the language as far as you can) and, in beginner
// mode, the hearts; the advice, the target and hints, light mode, the count of replies and the gate's rules are gone.
function ObjectiveContent({ encounter, language, beginner, light, weapon = 'sword' }) {
  const open = encounter.openObjectives ?? [];
  const name = encounter.character?.name?.split(' ')[0] ?? 'them';
  return (
    <>
      {/* Round 131: every objective still open, since one answer of a paragraph may meet several. */}
      {!encounter.currentObjective && encounter.state !== 'ongoing' && <strong>Conversation complete</strong>}
      {/* Round 154: a light exchange goes on to its third turn even when everything asked for has been said. */}
      {!encounter.currentObjective && encounter.state === 'ongoing' && <><strong>Keep talking</strong><p>You have said everything {name} needed. The conversation goes on a little: answer, or ask {name} something.</p></>}
      {encounter.currentObjective && !(open.length > 1) && <><strong>Current objective</strong><p>{encounter.currentObjective.prompt}</p></>}
      {encounter.currentObjective && open.length > 1 && (
        <>
          <strong>In your answer</strong>
          <ol className="objective-list">{open.map((objective) => <li key={objective.id}>{objective.prompt}</li>)}</ol>
        </>
      )}
      {/* The owner (2026-12-01): the one small line under the objectives. English is the game's own language. */}
      {encounter.state === 'ongoing' && <small className="objective-advice">Try to answer as much as possible in {language?.name ?? 'the language you are learning'}. You can say the rest in English.</small>}
      {/* 2026-12-05 (the owner): the duel: both sides' hearts, and how a blow is parried and struck. */}
      {encounter.duel && <DuelHearts duel={encounter.duel} name={name} language={language} ongoing={encounter.state === 'ongoing'} weapon={weapon} />}
      {!encounter.duel && beginner && !light && encounter.hearts && (
        <small className="hearts" aria-label={`${encounter.hearts.limit - encounter.hearts.used} of ${encounter.hearts.limit} hearts left`}>
          {'♥'.repeat(Math.max(0, encounter.hearts.limit - encounter.hearts.used))}{'♡'.repeat(Math.min(encounter.hearts.limit, encounter.hearts.used))}
        </small>
      )}
    </>
  );
}

const heartRow = ({ left, of }) => `${'♥'.repeat(Math.max(0, left))}${'♡'.repeat(Math.max(0, of - left))}`;
// 2026-12-05 (the owner): the duel's hearts, the player's and the character's, and its two rules.
// 2026-12-06 (the owner): the Ninja dodges and throws where the Knight blocks and strikes.
export function DuelHearts({ duel, name, language, ongoing = true, weapon = 'sword' }) {
  const ninja = weapon === 'shuriken';
  const { player, foe } = duel.hearts;
  return (
    <div className="duel-hearts">
      <span className="duel-side" aria-label={`You: ${player.left} of ${player.of} hearts`}><span>You</span> <span className="hearts">{heartRow(player)}</span></span>
      {ongoing && duel.primed && <span className="duel-primed" aria-label="A critical is primed">✦ Critical primed</span>}
      <span className="duel-side foe" aria-label={`${name}: ${foe.left} of ${foe.of} hearts`}><span>{name}</span> <span className="hearts">{heartRow(foe)}</span></span>
      {/* 2026-12-05 (the owner): the second rules. */}
      {ongoing && <small className="duel-rules">{ninja ? '✴' : '⚔'} Answer {name} to {ninja ? 'dodge' : 'block'}; in {language?.name ?? 'the language'}, it primes a critical. Ask {name} a question to {ninja ? 'throw a shuriken' : 'strike'}; in {language?.name ?? 'the language'}, with a critical primed, it strikes twice.</small>}
    </div>
  );
}

// True while `element` has been scrolled out of the top of the scrolling text around it. It is measured, on every
// scroll and after every change of the conversation: an observer of crossings misses the jump to the end of the text
// that follows each turn, which takes the box from below the view to above it without its ever being in view. The
// element is passed itself, not a ref: the box is not there while the conversation is still being prepared.
export const BAR_ROOM = 44; // pixels at the top of the text where the bar goes: a box with only that much showing is past
function useScrolledPast(element, changes) {
  const [past, setPast] = useState(false);
  const measure = useRef(() => {});
  useEffect(() => {
    const root = element?.closest?.('.sheet-scroll');
    if (!element || !root) { measure.current = () => {}; setPast(false); return undefined; }
    measure.current = () => {
      // A text with no height has no layout to measure (a hidden panel, a test without a browser).
      if (!(root.clientHeight > 0)) { setPast(false); return; }
      setPast(element.getBoundingClientRect().bottom <= root.getBoundingClientRect().top + BAR_ROOM);
    };
    measure.current();
    root.addEventListener('scroll', measure.current, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => measure.current()) : null;
    observer?.observe(root);
    return () => { root.removeEventListener('scroll', measure.current); observer?.disconnect(); };
  }, [element]);
  // After the sheet has scrolled for the change (the sheet's own effect runs after this one), measure again.
  useEffect(() => {
    const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => measure.current()) : null;
    measure.current();
    return () => { if (frame !== null) cancelAnimationFrame(frame); };
  }, [changes]);
  return past;
}

/**
 * Round 221: whether `message` (a line of the character) carries its narration: the first line, and the last once the
 * conversation is over. The owner (2026-12-05): none in minimalist mode (`display.minimalist`, on unless switched off;
 * a caller without a display keeps round 221's rule).
 */
export function narratedLine(encounter, message, display = { minimalist: false }) {
  if (display?.minimalist !== false) return false;
  const lines = (encounter?.transcript ?? []).filter((entry) => entry.role === 'npc');
  if (!lines.length || !message) return false;
  return message.id === lines[0].id || (encounter.state !== 'ongoing' && message.id === lines.at(-1).id);
}

// Round 198: `afterAnswer` (what was understood of the player's last answer, and its correction) stands directly under
// that answer, so the character's reply to it is the last thing before the box the player writes in.
// The owner (2026-12-01): `wordReveal`, the character's newest line and its translation appear one word at a time, in
// both languages together (BilingualText.jsx).
export default function DialoguePanel({ encounter, language, minimalist = false, isLoading, onHelp, onSpeak = null, onSayWord = null, beginner = false, light = false, afterAnswer = null, wordReveal = false, weapon = 'sword' }) {
  const [box, setBox] = useState(null);
  const past = useScrolledPast(box, `${encounter?.id}:${encounter?.version}:${encounter?.transcript?.length}:${isLoading}`);
  const [unfolded, setUnfolded] = useState(false);
  useEffect(() => { if (!past) setUnfolded(false); }, [past]); // it starts folded each time it appears
  if (!encounter) return <main className="dialogue-panel"><p>Preparing the conversation…</p></main>;
  const name = encounter.character?.name ?? 'them';
  const briefing = encounter.companionBriefing ?? [];
  const todo = encounter.currentObjective ? Math.max(1, encounter.openObjectives?.length ?? 1) : 0;
  const line = (message) => (message.role === 'npc' ? (
    <article className="npc-message" key={message.id}>
      {told(message) && <NarrativeText narrative={message.narrative} words={message.narrativeWords} language={language} onSay={onSayWord} />}
      <div className="speaker-row">
        <strong className="speaker">{message.dialogue.speaker}</strong>
        {onSpeak && <button type="button" className="icon-button speak-button" onClick={() => onSpeak(message)} aria-label={`Hear ${message.dialogue.speaker} say this line`} title="Hear this line">🔊</button>}
      </div>
      <BilingualText message={message} language={language} onHelp={onHelp} disabled={isLoading || (message.protected && !encounter.hints_available)} reveal={wordReveal && message.id === newest} />
    </article>
  ) : (
    <p className="player-message" key={message.id}>{message.text}</p>
  ));
  // Round 221 (the owner): the narration frames a conversation. Only the character's first line and the line that
  // ends it carry the narrator's paragraph; the lines between are the character's alone.
  const told = (message) => narratedLine(encounter, message, { minimalist });
  const newest = encounter.transcript.findLast((message) => message.role === 'npc')?.id ?? null;
  const [opening, ...rest] = encounter.transcript;
  const lastAnswer = rest.findLast((message) => message.role !== 'npc')?.id ?? null;
  return (
    <main className="dialogue-panel" aria-label={`Conversation with ${name}`}>
      {/* A holder with no height, pinned to the top of the text: the bar shows and hides without moving the text. */}
      <div className="objective-pin">
        {past && (
          <div className={`objective-bar${unfolded ? ' unfolded' : ''}`}>
            <button type="button" className="objective-toggle" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
              <span>Objective</span>
              <small>{todo === 0 ? (encounter.state === 'ongoing' ? 'keep talking' : 'complete') : `${todo} to do`}</small>
              <span aria-hidden="true">{unfolded ? '▴' : '▾'}</span>
            </button>
            {unfolded && <div className="objective-card objective-unfolded"><ObjectiveContent encounter={encounter} language={language} beginner={beginner} light={light} weapon={weapon} /></div>}
          </div>
        )}
      </div>
      {opening && line(opening)}
      <section className="objective-card" aria-live="polite" ref={setBox}>
        <ObjectiveContent encounter={encounter} language={language} beginner={beginner} light={light} weapon={weapon} />
      </section>
      {briefing.length > 0 && encounter.committedPlayerTurns === 0 && (
        <aside className="briefing-card" aria-label="Your companion's briefing">
          <strong>Your companion</strong>
          {briefing.map((text) => <p key={text}>{text}</p>)}
        </aside>
      )}
      {rest.map((message) => (message.id === lastAnswer && afterAnswer ? [line(message), <div className="after-answer" key="after-answer">{afterAnswer}</div>] : line(message)))}
      {lastAnswer === null && afterAnswer}
      {isLoading && <p className="thinking" role="status">{name} is considering the linguistic implications…</p>}
    </main>
  );
}
