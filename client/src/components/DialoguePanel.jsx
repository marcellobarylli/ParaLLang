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
function ObjectiveContent({ encounter, beginner, light }) {
  const open = encounter.openObjectives ?? [];
  const name = encounter.character?.name?.split(' ')[0] ?? 'them';
  return (
    <>
      {/* Round 131: every objective still open, since one answer of a paragraph may meet several. */}
      {!encounter.currentObjective && encounter.state !== 'ongoing' && <strong>Conversation complete</strong>}
      {/* Round 154: a light exchange goes on to its third turn even when everything asked for has been said. */}
      {/* 2026-12-06 (the owner): a follower of the void asks nothing; its meeting ends after one answer. */}
      {!encounter.currentObjective && encounter.state === 'ongoing' && encounter.duel?.void && <p>Ask {name} what is happening.</p>}
      {!encounter.currentObjective && encounter.state === 'ongoing' && !encounter.duel?.void && <><strong>Keep talking</strong><p>You have said everything {name} needed. The conversation goes on a little: answer, or ask {name} something.</p></>}
      {encounter.currentObjective && !(open.length > 1) && <><strong>Current objective</strong><p>{encounter.currentObjective.prompt}</p></>}
      {encounter.currentObjective && open.length > 1 && (
        <>
          <strong>Objective</strong>
          <ol className="objective-list">{open.map((objective) => <li key={objective.id}>{objective.prompt}</li>)}</ol>
        </>
      )}
      {/* 2026-12-10 (the owner): the small grey lines that stood here (answer in the language as far as you can; how a
          blow is blocked and struck) are a card shown once, at the first conversation and the first duel (rulesCard in
          intros.js, RulesCard in DungeonScreen.jsx). */}
      {!encounter.duel && beginner && !light && encounter.hearts && (
        <small className="hearts" aria-label={`${encounter.hearts.limit - encounter.hearts.used} of ${encounter.hearts.limit} hearts left`}>
          {'♥'.repeat(Math.max(0, encounter.hearts.limit - encounter.hearts.used))}{'♡'.repeat(Math.min(encounter.hearts.limit, encounter.hearts.used))}
        </small>
      )}
    </>
  );
}

/**
 * 2026-12-11 (the owner): the Monk's hearts, pinned where the duel's are. Both sides' hearts stand whole, as at a duel's
 * start, and a turmeric glow fills them over the top (`duel.fill`, in halves; none before the first answer). What a
 * turn filled is shown once the turn is all known (`hold` false), and glows in.
 */
export function HarmonyHearts({ duel, name, encounterId, ongoing = true, hold = false }) {
  const of = duel.fill?.of ?? duel.hearts.player.of;
  const actual = { player: duel.fill?.player ?? 0, foe: duel.fill?.foe ?? 0 };
  const [shown, setShown] = useState({ id: encounterId, ...actual, from: null });
  const current = shown.id === encounterId ? shown : { id: encounterId, ...actual, from: null };
  useEffect(() => {
    if (shown.id !== encounterId) { setShown({ id: encounterId, ...actual, from: null }); return; }
    if (hold || (shown.player === actual.player && shown.foe === actual.foe)) return;
    setShown({ id: encounterId, ...actual, from: { player: shown.player, foe: shown.foe } });
  }, [encounterId, hold, actual.player, actual.foe]); // eslint-disable-line react-hooks/exhaustive-deps
  const fillOf = (value, index) => Math.max(0, Math.min(1, value - index));
  const row = (side) => Array.from({ length: of }, (_, index) => {
    const glow = fillOf(current[side], index);
    const rising = current.from !== null && glow > fillOf(current.from[side], index);
    return (
      <span key={`${index}:${glow}`} className={`heart harmony-heart${rising ? ' rising' : ''}`}>
        ♥{glow > 0 && <span className="harmony-glow" style={{ '--fill': glow }} aria-hidden="true">♥</span>}
      </span>
    );
  });
  return (
    <div className="duel-bar harmony-bar" role="group" aria-label="Hearts filled">
      <span className="duel-side" aria-label={`You: ${heartCount(current.player)} of ${of} hearts filled`}><span>You</span> <span className="hearts">{row('player')}</span></span>
      {ongoing && duel.primed && <span className="duel-primed" aria-label="A critical is primed">✦ Critical primed</span>}
      <span className="duel-side foe" aria-label={`${name}: ${heartCount(current.foe)} of ${of} hearts filled`}><span>{name}</span> <span className="hearts">{row('foe')}</span></span>
    </div>
  );
}

// 2026-12-06 (the owner): a count of hearts in halves, as read: 2, 2.5, 0.5.
export const heartCount = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
// A count to show: 1, 1½, ½.
export const heartsShown = (value) => `${Math.floor(value) || (value % 1 ? '' : 0)}${value % 1 ? '½' : ''}`;

// 2026-12-06 (the owner): how long the hearts a turn cost blink (three blinks) before they show as lost, in ms.
export const HEART_BLINK_MS = 1350;

/**
 * 2026-12-06 (the owner): both sides' hearts, pinned to the top of the conversation's panel. What a turn cost is shown
 * once all of it is known (`hold` is false: the reply is in, the wait game is over and its hits and wounds are with
 * the server): the hearts lost on each side, from every source summed (the answer's block or blow, the question's
 * strike or critical, the wait game's wound and hit), blink three times and then show as lost. A new conversation, or
 * hearts given back, are shown at once.
 */
export function PinnedHearts({ duel, name, encounterId, ongoing = true, hold = false }) {
  const actual = { player: duel.hearts.player.left, foe: duel.hearts.foe.left };
  const actualRef = useRef(actual);
  actualRef.current = actual;
  const [shown, setShown] = useState({ id: encounterId, ...actual });
  const [blink, setBlink] = useState(null); // { player, foe }: the hearts left before the loss on each side, or null
  const current = shown.id === encounterId ? shown : { id: encounterId, ...actual };
  useEffect(() => {
    if (shown.id !== encounterId) { setShown({ id: encounterId, ...actual }); setBlink(null); return; }
    if (hold || blink) return;
    const lost = { player: shown.player - actual.player, foe: shown.foe - actual.foe };
    if (lost.player > 0 || lost.foe > 0) setBlink({ player: lost.player > 0 ? shown.player : null, foe: lost.foe > 0 ? shown.foe : null });
    else if (lost.player < 0 || lost.foe < 0) setShown({ id: encounterId, ...actual });
  }, [encounterId, hold, blink, actual.player, actual.foe, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!blink) return undefined;
    const timer = setTimeout(() => { setShown({ id: encounterId, ...actualRef.current }); setBlink(null); }, HEART_BLINK_MS);
    return () => clearTimeout(timer);
  }, [blink]); // eslint-disable-line react-hooks/exhaustive-deps
  // 2026-12-06 (the owner): hearts in halves. A heart's fill is 1, 0.5 (its left half) or 0; one that loses some of
  // its fill this turn blinks as it was.
  const fillOf = (left, index) => Math.max(0, Math.min(1, left - index));
  const row = (side, of) => {
    const left = current[side];
    const from = blink?.[side] ?? null;
    return Array.from({ length: of }, (_, index) => {
      const going = from !== null && fillOf(from, index) > fillOf(actual[side], index);
      const fill = going ? fillOf(from, index) : fillOf(left, index);
      return <span key={index} className={`heart${going ? ' blinking' : ''}${fill === 0 ? ' lost' : fill < 1 ? ' half' : ''}`}>{fill === 0 ? '♡' : '♥'}</span>;
    });
  };
  const losing = (side) => (blink?.[side] ?? null) !== null;
  return (
    <div className="duel-bar" role="group" aria-label="Hearts">
      <span className={`duel-side${losing('player') ? ' losing' : ''}`} aria-label={`You: ${heartCount(current.player)} of ${duel.hearts.player.of} hearts`}><span>You</span> <span className="hearts">{row('player', duel.hearts.player.of)}</span></span>
      {ongoing && duel.primed && <span className="duel-primed" aria-label="A critical is primed">✦ Critical primed</span>}
      <span className={`duel-side foe${duel.void ? ' void' : ''}${losing('foe') ? ' losing' : ''}`} aria-label={`${name}: ${heartCount(current.foe)} of ${duel.hearts.foe.of} ${duel.void ? 'black hearts, which never change' : 'hearts'}`}><span>{name}</span> <span className="hearts">{row('foe', duel.hearts.foe.of)}</span></span>
    </div>
  );
}

// True while `element` has been scrolled out of the top of the scrolling text around it. It is measured, on every
// scroll and after every change of the conversation: an observer of crossings misses the jump to the end of the text
// that follows each turn, which takes the box from below the view to above it without its ever being in view. The
// element is passed itself, not a ref: the box is not there while the conversation is still being prepared.
// 2026-12-12 (the owner): `onReach` is called when the box has come into view at least as far as its heading
// (REACH_ROOM pixels of it above the bottom of the text), or is above the view. It is not called from the measure made
// as the conversation changes: the sheet has not yet scrolled a new conversation to its top then (its effect runs
// after this one), and the box may seem in view at the old conversation's place.
export const BAR_ROOM = 44; // pixels at the top of the text where the bar goes: a box with only that much showing is past
export const REACH_ROOM = 32; // pixels of the box that show its heading ("Objective")
function useScrolledPast(element, changes, onReach) {
  const [past, setPast] = useState(false);
  const reach = useRef(onReach);
  reach.current = onReach;
  const measure = useRef(() => {});
  useEffect(() => {
    const root = element?.closest?.('.sheet-scroll');
    if (!element || !root) { measure.current = () => {}; setPast(false); return undefined; }
    measure.current = (settled = true) => {
      // A text with no height has no layout to measure (a hidden panel, a test without a browser): the box counts as
      // reached, so nothing waits on it.
      if (!(root.clientHeight > 0)) { setPast(false); reach.current?.(); return; }
      const box = element.getBoundingClientRect();
      const view = root.getBoundingClientRect();
      setPast(box.bottom <= view.top + BAR_ROOM);
      if (settled && box.top + REACH_ROOM <= view.bottom) reach.current?.();
    };
    const onScroll = () => measure.current();
    measure.current(false);
    root.addEventListener('scroll', onScroll, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => measure.current()) : null;
    observer?.observe(root);
    return () => { root.removeEventListener('scroll', onScroll); observer?.disconnect(); };
  }, [element]);
  // After the sheet has scrolled for the change (the sheet's own effect runs after this one), measure again.
  useEffect(() => {
    const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => measure.current()) : null;
    measure.current(false);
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
// 2026-12-12 (the owner): `onObjectiveSeen(encounterId)` is called once the objective box has come into view (or is
// above it); the screen shows the box the player writes in only then (DungeonScreen.jsx).
export default function DialoguePanel({ encounter, language, minimalist = false, isLoading, onHelp, onSpeak = null, onSayWord = null, beginner = false, light = false, afterAnswer = null, wordReveal = false, onObjectiveSeen = null }) {
  const [box, setBox] = useState(null);
  const past = useScrolledPast(box, `${encounter?.id}:${encounter?.version}:${encounter?.transcript?.length}:${isLoading}`, () => { if (encounter?.id) onObjectiveSeen?.(encounter.id); });
  const [unfolded, setUnfolded] = useState(false);
  useEffect(() => { if (!past) setUnfolded(false); }, [past]); // it starts folded each time it appears
  if (!encounter) return <main className="dialogue-panel"><p>Preparing the conversation…</p></main>;
  const name = encounter.character?.name ?? 'them';
  const briefing = encounter.companionBriefing ?? [];
  const todo = encounter.currentObjective ? Math.max(1, encounter.openObjectives?.length ?? 1) : 0;
  const line = (message) => (message.role === 'npc' ? (
    <article className="npc-message" key={message.id}>
      {told(message) && <NarrativeText narrative={message.narrative} words={message.narrativeWords} language={language} onSay={onSayWord} />}
      {/* 2026-12-11 (the owner): the character's words stand in a box of their own, a game's speech box: a gold frame,
          the name on a tab at its top edge. The narrator's paragraph stays outside it. */}
      <div className="npc-box">
        <div className="speaker-row">
          <strong className="speaker">{message.dialogue.speaker}</strong>
          {onSpeak && <button type="button" className="icon-button speak-button" onClick={() => onSpeak(message)} aria-label={`Hear ${message.dialogue.speaker} say this line`} title="Hear this line">🔊</button>}
        </div>
        <BilingualText message={message} language={language} onHelp={onHelp} disabled={isLoading || (message.protected && !encounter.hints_available)} reveal={wordReveal && message.id === newest} />
      </div>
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
            {unfolded && <div className="objective-card objective-unfolded"><ObjectiveContent encounter={encounter} beginner={beginner} light={light} /></div>}
          </div>
        )}
      </div>
      {opening && line(opening)}
      <section className="objective-card" aria-live="polite" ref={setBox}>
        <ObjectiveContent encounter={encounter} beginner={beginner} light={light} />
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
