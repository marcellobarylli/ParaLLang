import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import DungeonView, { preloadLevel } from './DungeonView.jsx';
import RoadView from './RoadView.jsx';
import { CurriculumChip, CurriculumPanel, FinaleCaption, HubCard, WelcomeCard, RoadCaption, RoadMap, RoadResolved, positionLine, useWeather } from './Road.jsx';
import DialoguePanel, { BAR_ROOM, HarmonyHearts, PinnedHearts, narratedLine } from './DialoguePanel.jsx';
import InputBar from './InputBar.jsx';
import CorrectionCard from './CorrectionCard.jsx';
import SheetHandle, { sheetLimits } from './SheetHandle.jsx';
import BreathGame, { BreathIntro } from './BreathGame.jsx';
import WaitGame from './WaitGame.jsx';
import WordPop from './WordPop.jsx';
import WordThrow from './WordThrow.jsx';
import DemoRound from './DemoRound.jsx';
import WordSlash from './WordSlash.jsx';
import { browserSpeech } from '../speech.js';
import { updateIfNewer } from '../viewport.js';
import { BUILD_ID } from '../build.js';
import { linePart, minimalistOn, narrativeParts, narratorOn, useReadPassage } from '../narratorVoice.js';
import { browserAmbience } from '../ambience.js';
import { TITLE_MUSIC, browserTitleMusic } from '../titleMusic.js';
import { LEVELS, classEntry, volumesOf } from '../display.js';
import ClassSheet, { ClassChoice } from './ClassSheet.jsx';
import { MinigamesSheet, Practice } from './Minigames.jsx';
import Spellbook from './Spellbook.jsx';
import ReviewPanel from './ReviewPanel.jsx';
import SettingsSheet from './SettingsSheet.jsx';
import PullEvent from './PullEvent.jsx';
import SaveSlots from './SaveSlots.jsx';
import GameGuide from './GameGuide.jsx';
import LoadingHint from './LoadingHint.jsx';
import PartyPanel, { inParty } from './PartyPanel.jsx';
import { dockInsets } from '../scene/insets.js';
import { duelLength } from '../scene/duel.js';
import Narration, { hasNarration } from './Narration.jsx';
import { introAhead, introTold, rulesCard } from '../intros.js';
import { chatKeyOf, siteStatesOf } from '../stores/gameStore.js';
import { VEIL, voidKey } from '../stores/roadSlice.js';
import { withSpot } from '../dungeonModel.js';

// Round 115: the web client's one screen, the dungeon. The level fills the screen; over it lie the top bar and the
// dock, which holds the panel of the current phase: the title (attract), the world map (world), the temple map
// (overview), a caption while the camera travels, the dialogue sheet (encounter), the site card (site) and the
// victory card. The dock is a bottom sheet on a phone and, for the dialogue, a side panel from 1100 px. The camera
// frames what the dock leaves free (useInsets).
// Round 121: levels. The top bar shows the level and the way to the next; a turn that earned experience says so;
// a site sealed by a level says which.
// Round 120: the party. A saveable character whose site is cleared can be saved, from the offer after the
// conversation or from the site's card, and a member can be talked to from the Party panel.
// Round 119: the dungeon is a map. The player picks where to walk: on the temple map, on the site card, or after a
// conversation. The server says which sites are out of the fog and which can be walked to (progress.sites).
// Round 144: Journathan Returns is a mode of this same screen (`state.mode === 'road'`): the endless level in place of
// the dungeon's, its own top bar chip and dock (Road.jsx), and the same dialogue sheet, Spellbook, reviews and Settings.
const NO_INSETS = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });
const sameInsets = (a, b) => ['top', 'right', 'bottom', 'left'].every((side) => Math.abs(a[side] - b[side]) < 1);

function useInsets(hudRef, dockRef) {
  const [insets, setInsets] = useState(NO_INSETS);
  useLayoutEffect(() => {
    const measure = () => {
      const top = hudRef.current?.getBoundingClientRect?.().bottom ?? 0;
      // Round 117: the screen is the shell's rectangle. In the installed page on iOS the window reports less height.
      const shell = dockRef.current?.closest?.('.app-shell')?.getBoundingClientRect?.();
      const [width, height] = shell?.height > 0 ? [shell.width, shell.height] : [window.innerWidth, window.innerHeight];
      // 2026-12-06 (the owner): a conversation panel the player drags is framed as if dragged down, whatever its height:
      // moving the text changes nothing in the view (the panel's strip and what is under the dock's foot).
      const rect = dockRef.current?.getBoundingClientRect?.();
      const handle = dockRef.current?.querySelector?.('.sheet .sheet-handle');
      const rest = handle && rect ? Math.max(0, (shell?.top ?? 0) + height - rect.bottom) + sheetLimits(handle).min : null;
      const next = dockInsets(rect, width, height, top, rest);
      setInsets((previous) => (sameInsets(previous, next) ? previous : next));
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (dockRef.current) observer?.observe(dockRef.current);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [hudRef, dockRef]);
  return insets;
}

function SiteNumber({ index }) {
  return <span className="site-number" aria-hidden="true">{index + 1}</span>;
}

// Round 181: the language of the game. A game under way names its own; a new game's, once chosen, can be changed
// (back to the question below).
function TitleLanguage({ state, disabled }) {
  const { languages, language, freshGame } = state;
  if (!language) return null;
  const changeable = freshGame && Array.isArray(languages) && languages.length > 1;
  return (
    <p className="title-language">
      Learning {language.name}
      {changeable && <button type="button" className="secondary-button" disabled={disabled} onClick={state.changeLanguage}>Change</button>}
    </p>
  );
}

// A new game asks its language first, before the level (whose question names it). The languages are the server's,
// so they are listed once it answers; a language other than the game's reloads the page into a new game in it.
function TitleLanguageChoice({ state }) {
  const { languages, language } = state;
  const [busy, setBusy] = useState(null);
  const choose = async (code) => {
    setBusy(code);
    const moved = await state.chooseLanguage(code);
    if (!moved) setBusy(null);
  };
  return (
    <fieldset className="title-level title-language-choice" aria-label="Language to learn" disabled={busy !== null}>
      <legend>Which language do you want to learn?</legend>
      {Array.isArray(languages) && (
        <div className="title-languages">
          {languages.map((entry) => (
            <button key={entry.code} type="button" className={entry.code === busy ? 'secondary-button chosen' : 'secondary-button'} lang={entry.tag}
              onClick={() => choose(entry.code)}>{entry.name}</button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

// Round 216: a new game asks the learner's level before the journey: it sets the share of the language the
// characters speak (Settings can still move it).
function TitleLevel({ state, disabled }) {
  const picked = state.display?.level ?? null;
  return (
    <fieldset className="title-level" aria-label="Your level" disabled={disabled}>
      <legend>How much {state.language?.name ?? 'of the language'} do you speak?</legend>
      {LEVELS.map((entry) => (
        <label key={entry.id} className={entry.id === picked ? 'chosen' : undefined}>
          <input type="radio" name="title-level" checked={entry.id === picked} onChange={() => state.setLevel(entry.id)} />
          <span>{entry.label}<small>{entry.note}</small></span>
        </label>
      ))}
    </fieldset>
  );
}

// The events that count as the player's tap for a browser's autoplay rule (a touch that ends as a scroll still
// ends with touchend). Each one tries the title music again until it is heard.
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
const GATE_DELAY = 450; // ms
const AMBIENCE_HANDOVER = 1.5; // seconds: the title music's fade when the music is switched off on the title

// Round 175: the title screen. Behind it the road's landscape turns slowly, seen from above the clouds (RoadView's
// `title`); its one way in is Journathan Returns. The road is being read meanwhile (preloadRoad), so the start zooms down
// into a world that is already there.
// With `gate` 'blocked' the browser wants a tap before any sound: the title shows only its name and "Tap to begin",
// and the tap (anywhere) starts the music and brings in the rest. 'checking' shows only the name, for a moment.
// 2026-12-06 (the owner): the title reads "The Journey 2"; its play button "Journathan Returns (again)". The road keeps
// its name (ROAD_NAME) elsewhere.
const TITLE_NAME = 'The Journey 2';
const TITLE_PLAY = 'Journathan Returns (again)';

function TitleScreen({ state, gate = 'open' }) {
  const { connection, serverProblem, journeyStarting } = state;
  const needsLevel = state.freshGame && !state.display?.level;
  // A new game asks its language before anything else: while the server wakes (the languages are its) and then if it
  // plays more than one. A server that lists none (before round 181) or cannot be reached is not waited for.
  const languagesKnown = Array.isArray(state.languages);
  const askLanguage = state.freshGame && !state.languageSaid
    && (languagesKnown ? state.languages.length > 1 : ['idle', 'connecting'].includes(connection));
  const label = journeyStarting ? (connection === 'ready' ? 'Setting out…' : 'Waking the server…') : TITLE_PLAY;
  if (gate !== 'open') {
    return (
      <section className={`title-screen title-gate ${gate}`} aria-label={TITLE_NAME} data-connection={connection}>
        <h1>{TITLE_NAME}</h1>
        {gate === 'blocked' && <button type="button" className="title-tap">Tap to begin</button>}
      </section>
    );
  }
  return (
    <section className="title-screen title-open" aria-label={TITLE_NAME} data-connection={connection}>
      <h1>{TITLE_NAME}</h1>
      {askLanguage ? <TitleLanguageChoice state={state} /> : (
        <>
          {state.freshGame && <TitleLevel state={state} disabled={journeyStarting} />}
          {state.freshGame && !needsLevel && <ClassChoice picked={classEntry(state.heroClass).id} onPick={state.setHeroClass} disabled={journeyStarting} note="You can change your class at any time, in the menu under Class." />}
          <button type="button" className="primary-button big-button title-start" onClick={state.startJourney} disabled={journeyStarting || needsLevel}>{label}</button>
          <TitleLanguage state={state} disabled={journeyStarting} />
        </>
      )}
      {!journeyStarting && connection === 'connecting' && <p className="connection-note" role="status">Waking the server…</p>}
      {connection === 'offline' && serverProblem && (
        <div className="problem" role="alert"><p>{serverProblem}</p><button type="button" className="secondary-button" onClick={state.openSettings}>Open Settings</button></div>
      )}
    </section>
  );
}

// Round 175: the game menu, the same everywhere: the map and every record the player keeps, Settings, and the ways
// out (of a conversation, to the other places, to the title). Each row closes the menu and opens what it names.
function GameMenu({ state, onClose, onMap, mapLabel: mapName, leave, onLeave, onGuide = null, onMinigames = null }) {
  const onRoad = state.mode === 'road';
  const atTitle = !onRoad && state.phase === 'attract';
  const go = (action) => () => { onClose(); action(); };
  const canTitle = !atTitle && !state.isLoading && (onRoad || ['world', 'overview', 'site', 'victory'].includes(state.phase) || (state.phase === 'encounter' && state.encounter?.state !== 'ongoing'));
  return (
    <div className="overlay menu-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <nav className="game-menu" aria-label="Game menu">
        <div className="panel-heading"><h2>Menu</h2><button type="button" className="secondary-button" onClick={onClose}>Close</button></div>
        <ul className="menu-list">
          {onMap && <li><button type="button" onClick={go(onMap)}>{mapName}</button></li>}
          {onRoad && state.curriculum && <li><button type="button" onClick={go(() => state.openRoadPanel('curriculum'))}>Curriculum <small>{positionLine(state.curriculum)}</small></button></li>}
          {/* 2026-12-06 (the owner): the class is its own row, not a setting. */}
          {state.openClasses && <li><button type="button" onClick={go(state.openClasses)}>Class <small>{classEntry(state.heroClass).label}</small></button></li>}
          {/* 2026-12-06 (the owner): every mini game, to play for as long as you like. */}
          {onMinigames && <li><button type="button" onClick={go(onMinigames)} disabled={state.isLoading || state.breathingNow}>Minigames <small>Play any of them</small></button></li>}
          <li><button type="button" onClick={go(state.openSpellbook)}>Spellbook {state.spellbook.dueCount > 0 && <span className="due-badge">{state.spellbook.dueCount} due</span>}</button></li>
          {!onRoad && !atTitle && <li><button type="button" onClick={go(state.openParty)}>Party <span className="due-badge" aria-label={`${state.party.length} in your party`}>{state.party.length}</span></button></li>}
          <li><button type="button" onClick={go(state.openSettings)}>Settings</button></li>
          {onGuide && <li><button type="button" onClick={go(onGuide)}>Game guide <small>Ask about the game</small></button></li>}
          {state.openSlots && <li><button type="button" onClick={go(state.openSlots)}>Save slots <small>Slot {state.slot}</small></button></li>}
          {leave && <li><button type="button" onClick={go(onLeave)} disabled={state.isLoading || state.encounterLoading}>{leave}</button></li>}
          {(onRoad || atTitle) && <li><button type="button" onClick={go(onRoad ? state.leaveRoad : state.enter)} disabled={onRoad && state.isLoading}>Other places <small>Ta Prohm, The Kiln</small></button></li>}
          {!atTitle && <li><button type="button" onClick={go(state.toTitle)} disabled={!canTitle}>Back to the title</button></li>}
        </ul>
      </nav>
    </div>
  );
}

// Round 152: a name with a colon in it is too long for one line of the world map, so it is set as two lines, the
// second where the one line would be.
function mapLabel(name) {
  const at = name.indexOf(': ');
  if (at < 0) return name;
  return [name.slice(0, at + 1), name.slice(at + 2)].map((line, index) => <tspan key={line} x="0" dy={index ? 3.9 : -3.9}>{line}</tspan>);
}

// Round 119: the world map. Places and the paths between them, as far as the fog allows; an open place can be
// entered, the others say why not.
// Round 133: more than one place may be open. The marker is on the place the player is in, each open place shows its
// own count of cleared sites once its run is read, and each has its own Enter button.
function WorldCard({ state, cleared }) {
  const { atlas, dungeon, runs = {} } = state;
  const places = atlas?.places ?? [{ id: dungeon.id, name: dungeon.name, state: 'current', map: { x: 0.5, y: 0.5 }, description: '', dungeonId: dungeon.id, closed: null }];
  const byId = new Map(places.map((place) => [place.id, place]));
  const here = (place) => place.dungeonId === dungeon.id;
  const holds = new Set(state.enterable ?? [dungeon.id]);
  const open = places.filter((place) => place.dungeonId && holds.has(place.dungeonId));
  // Round 144: the endless road has no dungeon: it is entered by its own button.
  const roads = state.enterRoad ? places.filter((place) => place.road) : [];
  const count = (place) => {
    if (here(place)) return `${cleared.length} of ${dungeon.sites.length} cleared`;
    const run = runs[place.dungeonId];
    return run ? `${run.cleared} of ${run.total} cleared` : null;
  };
  return (
    <section className="card world-card" aria-label="The world map">
      <p className="eyebrow">The world</p>
      <h2>Where to</h2>
      <svg className="world-map" viewBox="0 0 100 60" role="img" aria-label={`A map of ${places.length} places`}>
        {(atlas?.paths ?? []).map(([a, b]) => (
          <line key={`${a}-${b}`} x1={byId.get(a).map.x * 100} y1={byId.get(a).map.y * 60} x2={byId.get(b).map.x * 100} y2={byId.get(b).map.y * 60} />
        ))}
        {places.map((place) => (
          <g key={place.id} className={`world-place ${here(place) ? 'current' : 'known'}${place.closed ? ' closed' : ''}${place.road ? ' road' : ''}`} transform={`translate(${place.map.x * 100} ${place.map.y * 60})`}>
            <rect x="-2.2" y="-2.2" width="4.4" height="4.4" />
            <text y="-4">{mapLabel(place.name)}</text>
          </g>
        ))}
      </svg>
      <ul className="site-list place-list">
        {places.map((place) => (
          <li key={place.id} className={place.closed ? 'closed' : undefined}>
            <span className="site-text">
              <strong>{place.name}</strong>
              <small>{place.description}</small>
              {place.closed && <small className="closed-note">{place.closed}</small>}
            </span>
            {!place.closed && count(place) && <span className="site-done">{count(place)}</span>}
          </li>
        ))}
      </ul>
      {open.map((place) => (
        <button type="button" key={place.id} className={`${here(place) ? 'primary-button' : 'secondary-button'} big-button`} onClick={() => state.enterPlace(place.id)}>Enter {place.name}</button>
      ))}
      {roads.map((place) => (
        <button type="button" key={place.id} className="secondary-button big-button" onClick={state.enterRoad} disabled={state.roadLoading}>Set out on {place.name}</button>
      ))}
    </section>
  );
}

// What a seal still asks for: sites to clear, a level (round 121), or both.
export function sealNote(gate) {
  const parts = [];
  if (gate.completed < gate.required) parts.push(`sealed: ${gate.completed} of ${gate.required} cleared`);
  if (gate.level && gate.level.current < gate.level.required) parts.push(`opens at level ${gate.level.required} (you are level ${gate.level.current})`);
  return parts.join(' · ') || 'sealed';
}

// Round 121: the level and the experience towards the next one.
function LevelChip({ progression }) {
  if (!progression) return null;
  const { xp, level, levelStartsAt, nextLevelAt } = progression;
  const share = Math.max(0, Math.min(1, (xp - levelStartsAt) / Math.max(1, nextLevelAt - levelStartsAt)));
  return (
    <div className="level-chip" role="img" aria-label={`Level ${level}: ${xp} XP, level ${level + 1} at ${nextLevelAt}`}>
      <span>Lv {level}</span>
      <span className="xp-bar"><i style={{ width: `${Math.round(share * 100)}%` }} /></span>
    </div>
  );
}

// What a site's row says of its state.
function siteNote(site, status) {
  if (status.state === 'current') return status.cleared ? 'you are here · cleared' : 'you are here';
  if (status.gate?.sealed) return sealNote(status.gate);
  if (status.cleared) return 'cleared';
  return status.state === 'known' ? 'unexplored' : 'not cleared';
}

export const FOG_LEGEND = 'Dark patches cover places you have not found. One lifts when you reach a site next to it.';

// Round 119: the temple map's card. The sites out of the fog, each with its state, and a walk to each one the
// server calls reachable. The main button goes down to the site the player stands at.
function OverviewCard({ state, sites }) {
  const { dungeon, connection, serverProblem, starting, travelling, progress } = state;
  const here = dungeon.sites.find((site) => sites[site.id]?.state === 'current') ?? dungeon.sites[0];
  const begun = Boolean(progress) && (progress.clearedSiteIds.length > 0 || progress.visitedSiteIds.length > 1);
  const label = starting ? (connection === 'ready' ? 'Starting…' : 'Waking the server…') : begun ? `Go down to ${here.name}` : 'Start';
  return (
    <section className="card overview-card" aria-label="The temple map">
      <p className="eyebrow">The map</p>
      <h2>{dungeon.name}</h2>
      <ol className="site-list">
        {dungeon.sites.map((site, index) => {
          const status = sites[site.id];
          if (!status || status.state === 'hidden') return null;
          return (
            <li key={site.id} className={`${status.cleared ? 'cleared ' : ''}site-${status.state}`}>
              <SiteNumber index={index} />
              <span className="site-text">
                <strong>{site.name}</strong>
                <small>{status.state !== 'known' && site.characterName ? `${site.characterName} · ` : ''}{siteNote(site, status)}</small>
              </span>
              {status.reachable && <button type="button" className="secondary-button walk-button" onClick={() => state.travel(site.id)} disabled={travelling || starting} aria-label={`Walk to ${site.name}`}>Walk here</button>}
            </li>
          );
        })}
      </ol>
      {/* Round 124: what the dark patches on the map are, while there is one. */}
      {dungeon.sites.some((site) => sites[site.id]?.state === 'hidden') && (
        <p className="fog-legend"><span className="fog-swatch" aria-hidden="true" /><small>{FOG_LEGEND}</small></p>
      )}
      {serverProblem && (
        <div className="problem" role="alert">
          <p>{serverProblem}</p>
          <button type="button" className="secondary-button" onClick={state.openSettings}>Open Settings</button>
        </div>
      )}
      <div className="button-row">
        <button type="button" className="primary-button big-button" onClick={state.start} disabled={starting || travelling}>{label}</button>
        <button type="button" className="text-button" onClick={state.toWorld}>World map</button>
      </div>
    </section>
  );
}

// Round 119: the ways on from the site the player stands at: one button per neighbouring site. A site the player
// cannot walk to yet is shown with the reason.
function WaysOn({ state, sites, site }) {
  const { dungeon, travelling } = state;
  const here = sites[site.id];
  // Round 143: every site out of the fog, from anywhere.
  const ways = dungeon.sites.filter((way) => way.id !== site.id && sites[way.id] && sites[way.id].state !== 'hidden');
  if (!ways.length) return null;
  return (
    <ul className="ways" aria-label="Ways on">
      {ways.map((way) => {
        const status = sites[way.id];
        const why = status.reachable ? null : status.gate?.sealed ? sealNote(status.gate) : null;
        return (
          <li key={way.id}>
            <button type="button" className="secondary-button" onClick={() => state.travel(way.id)} disabled={!status.reachable || travelling || state.encounterLoading}>
              Walk to {way.name}{status.state === 'known' && <small> · unexplored</small>}{status.cleared && <small> · cleared</small>}
            </button>
            {why && <small className="way-why">{why}</small>}
          </li>
        );
      })}
    </ul>
  );
}

// Round 259 (the owner): on the road, inside a legacy dungeon (Angkor Wat's gate, Micromort Mountain, Ta Prohm, The
// Kiln), the map is the place's own first: its sites and paths seen from above, and a walk to any site out of the
// fog, as the world map's places have (OverviewCard). The walk is the camera's alone: the conversation the road
// has for the player waits where it is, and the camera walks back to it when the player talks. The road's own map is
// a button away.
export function PlaceMap({ dungeon, sites, here, home, onWalk, onRoadMap, onClose, closeLabel }) {
  const shown = dungeon.sites.map((site, index) => ({ site, index })).filter(({ site }) => sites[site.id] && sites[site.id].state !== 'hidden');
  const points = [...dungeon.sites.map((site) => site.at), ...dungeon.paths.flatMap((path) => path.via)];
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const pad = 8;
  const [x0, x1, z0, z1] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad];
  const span = Math.max(x1 - x0, z1 - z0);
  const width = (100 * (x1 - x0)) / span;
  const height = (100 * (z1 - z0)) / span;
  const at = ([x, z]) => [(100 * (x - x0)) / span, (100 * (z - z0)) / span];
  const visible = new Set(shown.map(({ site }) => site.id));
  const r = 2.6;
  return (
    <main className="road-map-panel place-map-panel" aria-label={`The map of ${dungeon.name}`}>
      <div className="panel-heading">
        <div><h2>{dungeon.name}</h2><p>You are at {dungeon.sites[here]?.name}{home !== here ? ` · the conversation waits at ${dungeon.sites[home]?.name}` : ''}</p></div>
        <button type="button" className="secondary-button" onClick={onClose}>{closeLabel}</button>
      </div>
      <div className="place-map" style={{ aspectRatio: `${width} / ${height}` }}>
        <svg viewBox={`0 0 ${width.toFixed(2)} ${height.toFixed(2)}`} role="img" aria-label={`A map of ${dungeon.name} with ${shown.length} sites`}>
          {dungeon.paths.filter((path) => path.between.every((id) => visible.has(id))).map((path) => {
            const [a, b] = path.between.map((id) => dungeon.sites.find((site) => site.id === id).at);
            return <polyline key={path.between.join('|')} className="place-path" points={[a, ...path.via, b].map((p) => at(p).map((v) => v.toFixed(2)).join(',')).join(' ')} />;
          })}
          {shown.map(({ site, index }) => {
            const [x, y] = at(site.at);
            const go = index !== here ? () => onWalk(site.id) : undefined;
            return (
              <g key={site.id} className={`place-site${index === here ? ' here' : ''}${index === home ? ' home' : ''}`} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
                onClick={go} role={go ? 'button' : undefined} tabIndex={go ? 0 : undefined} aria-label={go ? `Walk to ${site.name}` : `${site.name}, where you are`}
                onKeyDown={go ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); go(); } } : undefined}>
                <circle r={r} />
                <text y={r * 0.38} textAnchor="middle">{index + 1}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="site-list">
        {shown.map(({ site, index }) => (
          <li key={site.id} className={index === here ? 'site-current' : 'site-visited'}>
            <SiteNumber index={index} />
            <span className="site-text">
              <strong>{site.name}</strong>
              <small>{index === here ? 'you are here' : index === home ? 'the conversation waits here' : 'a walk away'}</small>
            </span>
            {index !== here && <button type="button" className="secondary-button walk-button" onClick={() => onWalk(site.id)} aria-label={`Walk to ${site.name}`}>Walk here</button>}
          </li>
        ))}
      </ol>
      <div className="button-row">
        <button type="button" className="text-button" onClick={onRoadMap}>The road's map</button>
      </div>
    </main>
  );
}

// Round 119: the player stands at a site with no conversation open: a cleared site, or one whose conversation they
// left.
function SiteCard({ state, sites, site }) {
  const status = sites[site.id] ?? { cleared: false };
  const name = site.characterName ?? 'them';
  const held = state.encounter?.state === 'ongoing' && state.encounter.encounterId === site.encounterId;
  const talkLabel = state.encounterLoading ? `${name} is getting ready to talk…` : held ? 'Back to the conversation' : status.cleared ? `Talk to ${name} again` : `Talk to ${name}`;
  return (
    <section className="card site-card" aria-label={site.name}>
      <header className="sheet-header">
        <SiteNumber index={state.siteIndex} />
        <span className="site-text"><strong>{site.name}</strong><small>{name}{status.cleared ? ' · cleared' : ' has not let you pass yet'}</small></span>
      </header>
      {/* Round 156: what the narrator says of this site (2026-12-05: not in minimalist mode). */}
      {!minimalistOn(state.display) && <Narration narration={state.narration} />}
      {status.cleared && site.saveable && (inParty(state.party, site.encounterId)
        ? <p className="party-note" role="status">{name} is in your party.</p>
        : <button type="button" className="secondary-button" onClick={() => state.recruit(site.encounterId)} disabled={state.recruiting}>Invite {name} to your party</button>)}
      <WaysOn state={state} sites={sites} site={site} />
      <div className="button-row">
        <button type="button" className={status.cleared ? 'secondary-button' : 'primary-button big-button'} onClick={state.talk} disabled={state.encounterLoading || state.travelling}>{talkLabel}</button>
      </div>
      {state.encounterLoading && <LoadingHint />}
    </section>
  );
}

function TravelCaption({ state, site }) {
  const { phase, cameraArrived, siteError, arrival } = state;
  useReadPassage(state.narration, `${state.dungeon?.id}:${site?.id ?? site?.name}`, { on: narratorOn(state.display), tag: state.language?.tag }); // round 196
  if (siteError) {
    return (
      <section className="caption caption-problem" role="alert">
        <span>{siteError}</span>
        <button type="button" className="secondary-button" onClick={state.retrySite}>Try again</button>
      </section>
    );
  }
  const text = cameraArrived && arrival !== 'site'
    ? `${site?.characterName ?? 'Someone'} is getting ready to talk…`
    : `${phase === 'walk' ? 'Walking to' : 'Approaching'} ${site?.name ?? 'the next site'}…`;
  // Round 156: on the way to a site, the narrator tells what is there. Round 166: the passage stays until the
  // character is ready to talk, and what the game is doing is its last sentence (as on the road, Road.jsx).
  const narration = minimalistOn(state.display) ? null : state.narration; // 2026-12-05: minimalist mode shows no narration
  // 2026-12-10 (the owner): a hint under the line, outside what is announced.
  return <section className="caption"><div className="caption-line" role="status">{hasNarration(narration) ? <Narration narration={narration} after={text} /> : <span>{text}</span>}</div><LoadingHint /></section>;
}

// Round 120: after a saveable character lets the player pass, they may be saved to the party (the app's SAVE / LEAVE
// card, round 021). Leave only closes the offer here: the invitation stays on the site's card.
function PartyOffer({ state, encounter }) {
  const [declined, setDeclined] = useState(false);
  const name = encounter.character?.name ?? 'They';
  if (inParty(state.party, encounter.encounterId)) return <p className="party-note" role="status">{name} is in your party.</p>;
  if (declined) return null;
  return (
    <section className="party-offer" aria-label={`${name} could join your party`}>
      <strong>{name} could join your party.</strong>
      <div className="button-row">
        <button type="button" className="primary-button" onClick={() => state.recruit(encounter.encounterId)} disabled={state.recruiting}>Save {name}</button>
        <button type="button" className="secondary-button" onClick={() => setDeclined(true)} disabled={state.recruiting}>Leave</button>
      </div>
    </section>
  );
}

// 2026-12-12 (the owner): how long a conversation waits for its objective box to be seen before an arrow points down.
export const OBJECTIVE_NUDGE_MS = 15000;

// Round 235: whether a scrolling text shows its bottom (within a few pixels, for a fractional scroll position).
export const BOTTOM_ROOM = 12;
export const atBottom = (element) => element.scrollHeight - element.scrollTop - element.clientHeight <= BOTTOM_ROOM;

// 2026-12-06: the conversation's scroll pin (EncounterSheet). The text is at rest when no finger is on it (or the last
// touch is long past, should its end be lost) and nothing has scrolled it for PIN_QUIET ms.
export const PIN_QUIET = 700;
export const pinResting = (p, now = Date.now()) => (p.touches === 0 || now - p.user > 10000) && now - Math.max(p.user, p.scroll) > PIN_QUIET;
const pinSize = (element) => `${element.scrollHeight}:${element.clientHeight}`;
const pinTop = (element, top) => Math.max(0, Math.min(Math.round(top), Math.max(0, element.scrollHeight - element.clientHeight)));

// The dialogue sheet: a site's conversation, or (round 120, `party`) a conversation with a party member.
// Round 126: the character's lines are read aloud in the voice of its sheet (`speech.speaker`): each new line when
// it arrives, unless voices are off in Settings, and any line again from its 🔊. The voice stops when the player
// sends, starts the microphone or leaves.
// Round 144: with `road` ({ title, subtitle }) it is a conversation of Journathan Returns: the same sheet, with the
// road's way on under a finished conversation (RoadResolved).
function EncounterSheet({ state, site, sites, party = false, road = null, speech, height = null, onHeight = () => {}, throwRef = null, slashRef = null, practiceRef = null, onWind = null }) {
  const { encounter, assessment, language, isLoading, encounterLoading } = state;
  const scrollRef = useRef(null);
  const { speaker, listener } = speech;
  const voicesOn = state.display?.voices !== false;
  const lastLine = encounter?.transcript?.findLast((message) => message.role === 'npc') ?? null;
  const lineKey = lastLine ? `${encounter.id}:${encounter.transcript.length}:${lastLine.id}` : null; // a new line, not a revealed translation
  // Round 184: a target-language word of the narration is said in the language's plain voice when tapped.
  const sayWord = (word) => speaker.speak({ text: word, tag: language?.tag });
  // 2026-12-05: in minimalist mode a line is read by the hosted voice that read the narration (linePart).
  const speakLine = (message) => speaker.say([linePart(message.dialogue.native, language?.tag, encounter?.character?.voice, state.display, encounter?.character?.name)]);
  // Round 196: a new line comes with its narrative read first, by the narrator (unless switched off), and waits for a
  // travel passage still being read.
  const narrating = narratorOn(state.display);
  // Round 214 (a setting, on unless switched off; it replaces round 203's game): the wait for a reply is breathed
  // through. From the moment an answer is sent the panel's text fades, the panel turns more see-through and a slow
  // breath is drawn over it (BreathGame.jsx). The reply that arrives under it waits: it is shown, read aloud and
  // followed only once the breathing has ended, on a breath out. The first time in a game, its card (intros.js) is
  // shown first ('telling').
  // Round 227: Settings' "While you wait" also offers round 203's game ('invaders': WaitGame.jsx, one life); the
  // same rules hold for it: the reply waits under it and is shown once it has gone. It has no card.
  // Round 228: and Word Pop ('pop': WordPop.jsx), the default, played with the Spellbook's words; with too few of them
  // the meditation is played instead.
  // Round 238 (the owner): the first Word Pop of a game is told first too, by its card ("Word Hockey"), in the same
  // frame as the meditation's ('pop-telling').
  // 2026-12-05 (the owner): and the 3D Word Pop ('throw': WordThrow.jsx, scene/wordThrow.js), an experiment switched on in
  // Settings, played in a duel at the character itself; where it cannot be (too few words, nobody to throw at), Word Pop.
  // 2026-12-05 (the owner): and Word Slash ('slash': WordSlash.jsx, scene/wordSlash.js), a choice of "While you wait",
  // played in a duel; without one, or where it cannot be, Word Pop.
  const [breath, setBreath] = useState(null); // null | 'telling' | 'breathing' | 'invaders' | 'pop-telling' | 'pop' | 'throw-telling' | 'throw' | 'slash-telling' | 'slash' | 'monk-telling' | 'monk'
  useEffect(() => { setBreath(null); }, [encounter?.id]);
  // Round 218: switched off in Settings while it runs, it ends at once and the reply is shown.
  // 2026-12-06 (the owner): the games are the class's; nothing in Settings switches them off or picks another. The
  // store's `breathing` switch is kept for the tests of the flow; choosing a class turns it on (gameStore.js).
  const breathingWanted = state.display?.breathing !== false;
  useEffect(() => { if (!breathingWanted) setBreath(null); }, [breathingWanted]);
  // Round 228: Word Pop's words are asked for as each line arrives, so the game opens at once when the answer goes.
  useEffect(() => {
    if (lineKey && breathingWanted) state.prefetchWaitWords?.(); // every wait is a game of words now (2026-12-06)
  }, [lineKey]);
  const breathEntry = introAhead(state, 'breath_wait');
  const popEntry = introAhead(state, 'pop_wait');
  const toldRef = useRef(null); // the card while it is shown (the store stops offering it once it is told)
  const tellOr = (event, game) => {
    const entry = introAhead(state, event);
    if (!entry) { setBreath(game); return; }
    toldRef.current = entry;
    setBreath(`${game}-telling`);
    state.tellIntro?.(event);
  };
  const startBreath = () => {
    if (!breathingWanted) return;
    // 2026-12-06 (the owner): the mini games are the class's, and there is no other choice: in a duel the Knight plays
    // Word Slash and the Ninja Word Pop 3D; without a duel (or where it cannot be played) Word Pop. A follower of the
    // void is a duel too, whose hearts never change.
    const mode = classEntry(state.heroClass).game;
    // 2026-12-11 (the owner): the Monk breathes (BreathGame), told first by its card; a perfect breath fills half a heart.
    if (mode === 'breath') { tellOr('monk_wait', 'monk'); return; }
    // 2026-12-10 (the owner): the first Word Slash and the first Word Pop 3D of a game are told first, by their cards.
    if (mode === 'throw' && encounter?.duel && throwRef?.current) { tellOr('throw_wait', 'throw'); return; }
    if (mode === 'slash' && encounter?.duel && slashRef?.current) { tellOr('slash_wait', 'slash'); return; }
    // Word Pop: its first game is told first, by its card ("Word Hockey").
    if (popEntry) { toldRef.current = popEntry; setBreath('pop-telling'); state.tellIntro?.('pop_wait'); return; }
    setBreath('pop');
  };
  const meditate = () => {
    toldRef.current = breathEntry;
    setBreath(breathEntry ? 'telling' : 'breathing');
    if (breathEntry) state.tellIntro?.('breath_wait');
  };
  // A request that fails ends the breathing as a reply does; its message waits with it (the screen shows none while
  // `breathingNow` is set).
  // 2026-12-06 (the owner): the answer's exchange is no longer played after the reply (it looked as if the wait game had
  // cost the hearts): the reply's text comes back at once, and the hearts pinned at the top of the panel tell what the
  // turn cost (PinnedHearts). `settling` is set while a wait game's hits and wounds are with the server, so the hearts
  // show the whole turn's count at once.
  const [settling, setSettling] = useState(false);
  const settle = async (work) => { setSettling(true); try { await work(); } finally { setSettling(false); } };
  // 2026-12-06 (the owner), later: the answer's exchange is back, after the wait game. Once the reply is in, the game is
  // over and its hits and wounds are with the server, "Turn Results" flashes (TURN_RESULTS_MS, TurnResults), then the
  // exchange is played in the 3D view while the panel stays away (`fighting`, for duelLength's seconds): the block or
  // the dodge (an answer), or the blow that gets through; the strike or the throw after a question, a critical as one;
  // the fall. Then the panel comes back and the hearts the turn cost blink (PinnedHearts).
  const fightBeat = fightPendingOf(state);
  const fightReady = !breath && !isLoading && !settling && fightBeat !== null;
  const [fightPhase, setFightPhase] = useState(null); // null | 'results' | 'fight'
  const fightSeconds = duelLength(exchangeOf(assessment?.duel), classEntry(state.heroClass).weapon);
  useEffect(() => {
    if (!fightReady) return undefined;
    setFightPhase('results');
    // 2026-12-07 (the owner): whether this turn's answer asked a question, counted once its exchange has been played.
    const asked = assessment?.duel?.asked === true;
    let fightTimer = null;
    const resultsTimer = setTimeout(() => {
      setFightPhase('fight');
      state.startFight?.(fightBeat);
      fightTimer = setTimeout(() => { state.endFight?.(fightBeat); state.noteTurnQuestion?.(asked); }, fightSeconds * 1000);
    }, TURN_RESULTS_MS);
    return () => { clearTimeout(resultsTimer); clearTimeout(fightTimer); setFightPhase(null); state.endFight?.(fightBeat); };
  }, [fightReady, fightBeat]);
  // 2026-12-11 (the owner): the Monk's turns have no exchange of blows; whether one asked a question is counted once its
  // breathing is over and its reply shown (the nudge to ask one, QuestionNudge).
  const notedRef = useRef(null);
  useEffect(() => {
    const id = state.beat?.id ?? null;
    if (id === null || notedRef.current === id || !assessment?.duel?.harmony || breath || isLoading || settling) return;
    notedRef.current = id;
    state.noteTurnQuestion?.(assessment.duel.asked === true);
  }, [state.beat?.id, assessment, breath, isLoading, settling]);
  // 2026-12-06 (the owner): the panel stays away from the game's end: while the game's hits and wounds are with the
  // server (`settling`) too, so it does not show for a moment before "Turn Results".
  const fighting = !breath && fightBeat !== null; // from the game's end to the exchange's
  const breathingNow = breath === 'breathing' || breath === 'monk' || breath === 'invaders' || breath === 'pop' || breath === 'throw' || breath === 'slash' || fighting;
  useEffect(() => { state.setBreathingNow?.(breathingNow); return () => state.setBreathingNow?.(false); }, [breathingNow]);
  const shownKeyRef = useRef(lineKey);
  if (!breath && !fighting) shownKeyRef.current = lineKey;
  const shownKey = shownKeyRef.current;
  useEffect(() => () => speaker.stop(), [speaker]);
  const resolved = encounter?.state === 'resolved';
  // 2026-12-11 (the owner): the Monk's meeting in harmony: hearts that fill, nobody beaten, no exchange of blows.
  const harmonyOn = classEntry(state.heroClass).harmony === true && Boolean(encounter?.duel) && !encounter.duel.void;
  // Round 257: an encounter played as Word Pop (the demo's spoken conversations used up, or the model unavailable).
  const pop = encounter?.pop ?? null;
  // 2026-12-06 (the owner): in the demo the encounter is the class's game (DemoRound), after a screen of its new words;
  // Word Hockey where the 3D game cannot be played (`popFallback`). Only the demo's: the model's fallback stays Word Hockey.
  const [popFallback, setPopFallback] = useState(null); // the encounter whose class game could not be played
  const classGame = classEntry(state.heroClass).game;
  const demoClass = Boolean(pop) && pop.reason === 'demo' && popFallback !== encounter.id
    && Boolean(practiceRef?.current) && ((classGame === 'slash' && slashRef?.current) || (classGame === 'throw' && throwRef?.current));
  const demoGame = demoClass && encounter.state === 'ongoing';
  // 2026-12-06 (the owner): a duel with no hearts left on the player's side is lost; it is started again (BeatenNote).
  const beaten = Boolean(encounter?.duel) && !pop && !harmonyOn && encounter.state === 'ongoing' && encounter.duel.hearts.player.left === 0;
  // Round 242: a gate of the curriculum is always strict, with its own hearts (none left, it goes on all the same).
  const gate = encounter?.gate === true;
  const chatting = resolved && state.chatKey !== null && state.chatKey === chatKeyOf(encounter); // round 174
  const name = encounter?.character?.name ?? (party || road ? null : site?.characterName) ?? 'them';
  const atGoal = !party && !road && site?.id === state.dungeon.goal;
  // 2026-12-10 (the owner): the rules once stood under the objectives in small grey type. They are a card now, shown
  // once at the first conversation (how to answer) and once at the first duel (how a blow is blocked and struck).
  const rules = encounter?.state === 'ongoing' && !pop && !encounter.duel?.void && !isLoading
    ? rulesCard({
      answer: !introTold(state, 'answer_rules'),
      duel: Boolean(encounter.duel) && !introTold(state, harmonyOn ? 'harmony_rules' : 'duel_rules'),
      ninja: classEntry(state.heroClass).weapon === 'shuriken',
      monk: harmonyOn,
      languageName: language?.name ?? 'the language you are learning',
      name: name.split(' ')[0],
    })
    : null;
  // 2026-12-11 (the owner): the card is up as the conversation opens, before the character is heard.
  const rulesOpen = Boolean(rules) && !breath && !fighting && fightBeat === null;
  // 2026-12-12 (the owner): some players did not scroll down to the objective box and did not know what to answer. The
  // box the player writes in keeps its room but shows only once the objective box has come into view (its heading on
  // screen, not the bottom of the text), in each conversation. After OBJECTIVE_NUDGE_MS without it (the rules card
  // closed), an arrow bobs in the bottom right corner, pointing down; a tap on it scrolls to the box.
  const [objectiveSeen, setObjectiveSeen] = useState(null); // the conversation whose objective box has been in view
  const awaitingObjective = Boolean(encounter) && !pop && objectiveSeen !== encounter.id;
  const [nudgeDown, setNudgeDown] = useState(false);
  useEffect(() => {
    setNudgeDown(false);
    if (!awaitingObjective || rulesOpen) return undefined;
    const timer = setTimeout(() => setNudgeDown(true), OBJECTIVE_NUDGE_MS);
    return () => clearTimeout(timer);
  }, [awaitingObjective, rulesOpen, encounter?.id]);
  const toObjective = () => {
    const element = scrollRef.current;
    const card = element?.querySelector('section.objective-card');
    if (!card) return;
    const top = card.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop - 8;
    element.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  };
  // Round 235 (the owner): a reply in an open conversation is read aloud only once the player has scrolled the text
  // to its bottom. After an answer the panel brings the correction to its top (below), and a voice starting then
  // talks over the box being read. A line that opens a conversation, or a text with nothing below the view, is read
  // at once.
  // 2026-12-11 (the owner): nothing is read while the rules card is up; the line is read once it is closed.
  const voicedRef = useRef({ id: null, line: null }); // the line read last, and its conversation
  useEffect(() => {
    if (!voicesOn) { speaker.stop(); return undefined; }
    if (!lastLine || !speaker.supported || rulesOpen) return undefined;
    const read = () => {
      voicedRef.current = { id: encounter?.id, line: shownKey };
      const told = narrating && narratedLine(encounter, lastLine, state.display) ? narrativeParts(lastLine.narrative, lastLine.narrativeWords, language?.tag) : [];
      speaker.say([...told, linePart(lastLine.dialogue.native, language?.tag, encounter?.character?.voice, state.display, encounter?.character?.name)], { after: true });
    };
    const element = scrollRef.current;
    const reply = voicedRef.current.id === encounter?.id && voicedRef.current.line !== shownKey;
    if (!reply || !element || atBottom(element)) { read(); return undefined; }
    const check = () => { if (atBottom(element)) { element.removeEventListener('scroll', check); read(); } };
    element.addEventListener('scroll', check, { passive: true });
    return () => element.removeEventListener('scroll', check);
  }, [voicesOn, shownKey, language?.tag, rulesOpen]);
  // The ways on wait for the server's word that the site is cleared (the run is read again after the last answer).
  const cleared = Boolean(sites[site?.id]?.cleared);
  // A conversation opens at its top (the objective, the briefing, the first line), or at its end when it is resumed
  // part-way. After that the text is the player's own to scroll (round 138): an answer, a verdict or a reply coming
  // in never moves it, wherever it is.
  const fresh = encounter?.committedPlayerTurns === 0 && !assessment && !isLoading;
  const freshRef = useRef(fresh);
  freshRef.current = fresh;
  // Round 140: the text's position is the player's alone. Something other than the player (a reply arriving, a change
  // of height, the browser keeping a focused box in view) must not move it.
  // 2026-12-06 (the owner: "it jitters and doesn't scroll"): every scroll the browser reports is kept, late or not. On
  // an iPhone the scroll runs outside the page, and the page hears of it late when it is busy (the 3D view, a render);
  // the old pin wrote the text back after a timer and fought the finger and the momentum. The text is put back only
  // when it is at rest (no finger on it, nothing scrolled for PIN_QUIET ms) and its size changed or a box took focus.
  const pin = useRef({ top: 0, touches: 0, user: 0, scroll: 0, focus: 0, size: '' });
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const p = pin.current;
    const touch = (event) => { p.touches = event.touches?.length ?? 0; p.user = Date.now(); };
    const user = () => { p.user = Date.now(); };
    const focus = () => { p.focus = Date.now(); };
    const events = [['touchstart', touch], ['touchmove', touch], ['touchend', touch], ['touchcancel', touch], ['wheel', user], ['keydown', user], ['pointerdown', user], ['pointerup', user], ['pointercancel', user], ['focusin', focus]];
    for (const [name, handler] of events) element.addEventListener(name, handler, { passive: true });
    const onScroll = () => {
      const rest = pinResting(p);
      p.scroll = Date.now();
      const caused = pinSize(element) !== p.size || Date.now() - p.focus < 500;
      if (rest && caused && Math.abs(element.scrollTop - p.top) > 1) { element.scrollTop = p.top; p.size = pinSize(element); }
      else p.top = pinTop(element, element.scrollTop); // a drag, its momentum, the bounce at an end
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      for (const [name, handler] of events) element.removeEventListener(name, handler);
      element.removeEventListener('scroll', onScroll);
    };
  }, []);
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const p = pin.current;
    const size = pinSize(element);
    const changed = size !== p.size;
    p.size = size;
    if (changed && pinResting(p) && Math.abs(element.scrollTop - p.top) > 1) element.scrollTop = p.top;
    else p.top = pinTop(element, element.scrollTop);
  }); // after every render: a change of size at rest does not move the text; otherwise its position is the player's
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = freshRef.current ? 0 : element.scrollHeight;
    pin.current.top = pinTop(element, element.scrollTop); // as far as the text allows
    pin.current.size = pinSize(element);
  }, [encounter?.id]);
  // Round 190: with "Follow the reply" on in Settings (the default), a new line of the character in an open conversation is brought to
  // the top of the panel when it arrives (not on opening, and not when its translation is revealed).
  const follow = state.display?.follow !== false;
  const seenRef = useRef({ id: encounter?.id, line: shownKey });
  useLayoutEffect(() => {
    const seen = seenRef.current;
    seenRef.current = { id: encounter?.id, line: shownKey };
    const element = scrollRef.current;
    if (!follow || !element || !shownKey || seen.id !== encounter?.id || seen.line === shownKey) return;
    // 2026-12-05 (the owner): the player's own scroll wins. A reply that arrives under a finger, or just after one,
    // does not move the text (it jumped to the reply and the finger's scroll was lost). The text stays where it is.
    if (!pinResting(pin.current)) return;
    const reply = [...element.querySelectorAll('.npc-message')].at(-1);
    if (!reply) return;
    // Round 221 (the owner): the correction of the player's answer is the first thing to read after the breathing, so
    // it is brought to the top of the panel, with the reply under it. Without one (a turn not assessed), the reply's
    // top. (Round 198 put the player's answer at the top when the whole turn fit.)
    const place = (node) => node.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop - 8;
    // The objective's bar is pinned over the top of the text once its card is scrolled past, so the box stops under it.
    const correction = element.querySelector('.after-answer');
    const top = correction && place(correction) < place(reply) ? place(correction) - BAR_ROOM : place(reply);
    element.scrollTop = Math.max(0, top);
    pin.current.top = pinTop(element, element.scrollTop); // as far as the text allows
    pin.current.size = pinSize(element);
  }, [shownKey, encounter?.id, follow]);
  return (
    <section className={`sheet${breath === 'breathing' || breath === 'monk' ? ' breathing' : ''}${breath === 'pop' || (pop && !resolved && !demoGame) ? ' popping' : ''}${breath === 'throw' || breath === 'slash' || demoGame ? ' throwing' : ''}${fighting ? ' fighting' : ''}`} aria-label={party ? `${name}, your party` : road ? road.title : site?.name ?? 'Conversation'} style={height === null ? undefined : { '--sheet-h': `${height}px` }}>
      {/* Round 132: the panel drags from the top bar's edge down to this strip alone. */}
      <SheetHandle height={height} onHeight={onHeight} />
      <header className="sheet-header">
        {!party && !road && <SiteNumber index={state.siteIndex} />}
        <span className="site-text"><strong>{party ? name : road ? road.title : site?.name}</strong><small>{party ? 'your party' : road ? road.subtitle : name}</small></span>
        {!resolved && !road?.led && ( /* round 255: the follower who leads the player down is not left, nor started over */
          <span className="sheet-actions">
            <button type="button" className="text-button" onClick={party ? state.restartParty : road ? state.restartRoadConversation : state.restartSite} disabled={isLoading || encounterLoading}>Start over</button>
            <button type="button" className="text-button" onClick={party ? state.leaveParty : road ? state.leaveRoadConversation : state.leaveConversation} disabled={isLoading || encounterLoading}>{party ? 'Leave for now' : 'Leave'}</button>
          </span>
        )}
      </header>
      {/* 2026-12-06 (the owner): both sides' hearts, pinned to the top of the panel; a turn's losses blink, then show. */}
      {harmonyOn && !pop && <HarmonyHearts duel={encounter.duel} name={name} encounterId={encounter.id} ongoing={encounter.state === 'ongoing'} hold={Boolean(breath) || isLoading || settling} />}
      {encounter?.duel && !pop && !harmonyOn && <PinnedHearts duel={encounter.duel} name={name} encounterId={encounter.id} ongoing={encounter.state === 'ongoing'} hold={Boolean(breath) || isLoading || settling || fighting || fightBeat !== null} />}
      <div className="sheet-scroll" ref={scrollRef}>
        {encounter?.demo && !pop && <p className="demo-note">Demo: {encounter.demo.left} of {encounter.demo.limit} spoken conversations left after this one.</p>}
        {pop ? <PopNote pop={demoClass ? { ...pop, reason: 'demoGame' } : pop} name={name} resolved={resolved} failed={Boolean(state.error) && !isLoading} onRetry={() => state.finishPop({ popped: pop.goal })} /> : <DialoguePanel encounter={encounter} language={language} minimalist={minimalistOn(state.display)} isLoading={isLoading} onHelp={state.revealHelp} onSpeak={speaker.supported ? speakLine : null} onSayWord={voicesOn && speaker.supported ? sayWord : null} beginner={gate || state.display?.beginner !== false} light={!gate && state.display?.light === true} onObjectiveSeen={setObjectiveSeen}
          wordReveal={state.display?.wordReveal !== false} afterAnswer={assessment && (
            <section className="assessment-banner" aria-live="polite">
              {/* Round 153: a light turn is not an assessment: what was understood, and what of the objectives it covered. */}
              {/* The summary repeats the correction card and the objective lines below it; it stands alone only when they are absent. */}
              {!assessment.correction && !assessment.objectiveResults.some((result) => !assessment.light || result.passed) && <><strong>{assessment.light ? 'Understood' : 'Assessment'}</strong><p>{assessment.overallFeedback}</p></>}
              {assessment.correction && <CorrectionCard key={encounter?.version} correction={assessment.correction} language={language} speaker={speaker} listener={listener} onUse={resolved || gate || assessment.light ? null : state.setDraft} />}
              {assessment.objectiveResults.filter((result) => !assessment.light || result.passed).map((result) => <p key={result.objectiveId}>{result.corrected ? '✎' : result.passed ? '✓' : '→'} {result.feedback}</p>)}
              {/* Round 242: the gate passed: a bonus for the hearts kept, more for all of them. */}
              {assessment.heartBonus && <p className="heart-bonus">{assessment.heartBonus.full ? `All hearts kept: +${assessment.heartBonus.xp} XP bonus` : assessment.heartBonus.hearts > 0 ? `${assessment.heartBonus.hearts} of ${assessment.heartBonus.of} hearts kept: +${assessment.heartBonus.xp} XP bonus` : 'Passed with no hearts left: no bonus this time'}</p>}
              {state.xpGained > 0 && <p className="xp-line">+{state.xpGained} XP{state.levelUp ? ` · Level ${state.levelUp}` : ''}</p>}
            </section>
          )} />}
        {/* Round 159 (issue #7): what the character utters once the conversation is over, told by the narrator. */}
        {resolved && !chatting && encounter.revelation && (
          <section className="revelation" aria-label={`What ${name} utters`}>
            <Narration narration={encounter.revelation} />
          </section>
        )}
        {resolved && !chatting && party && (
          <section className="victory-banner" role="status">
            <p className="narrative">{encounter.resolvedMessage ?? `${name} has said what there was to say.`}</p>
            <button type="button" className="primary-button big-button" onClick={state.leaveParty}>Back to the temple</button>
          </section>
        )}
        {resolved && !chatting && road && <section className="victory-banner road-banner"><RoadResolved state={state} encounter={encounter} /></section>}
        {resolved && !chatting && !party && !road && (
          <section className="victory-banner" role="status">
            <p className="narrative">{encounter.resolvedMessage ?? `${name} lets you pass.`}</p>
            {encounter.character?.saveable && <PartyOffer key={encounter.id} state={state} encounter={encounter} />}
            {atGoal && <button type="button" className="primary-button big-button" onClick={state.leaveTemple}>Leave the temple</button>}
            {!atGoal && cleared && <WaysOn state={state} sites={sites} site={site} />}
          </section>
        )}
        {/* Round 174: after the end, the player may go on talking; nothing more is counted. */}
        {resolved && !pop && !encounter.demo && (chatting
          ? (
            <p className="chat-note" role="status">Chatting on with {name}. The conversation is complete: nothing more is counted.{' '}
              <button type="button" className="text-button" onClick={state.stopChatting} disabled={isLoading}>Done chatting</button>
            </p>
          )
          : <button type="button" className="secondary-button chat-on" onClick={state.keepChatting} disabled={isLoading}>Keep chatting with {name} and you might learn a secret</button>)}
      </div>
      {/* Round 174: a complete conversation can go on as a chat that changes nothing. */}
      {/* 2026-12-06 (the owner): a player out of hearts is beaten and starts the conversation again. */}
      {beaten && !fighting && fightBeat === null && <BeatenNote name={name} weapon={classEntry(state.heroClass).weapon} disabled={isLoading || encounterLoading} onRestart={party ? state.restartParty : road ? state.restartRoadConversation : state.restartSite} />}
      {(!resolved || chatting) && !pop && !beaten && (
        <InputBar value={state.draft} onChange={state.setDraft} onSend={(text) => { speaker.stop(); if (String(text ?? '').trim()) startBreath(); state.sendMessage(text); }} name={name} loading={isLoading} disabled={isLoading || encounterLoading || !encounter}
          listener={listener} language={language} onListen={() => speaker.stop()} waiting={awaitingObjective} />
      )}
      {awaitingObjective && nudgeDown && (
        <button type="button" className="objective-nudge" onClick={toObjective} aria-label="Scroll down to the objective" title="Scroll down to the objective">↓</button>
      )}
      {breath === 'telling' && toldRef.current && <BreathIntro entry={toldRef.current} onBegin={() => setBreath('breathing')} />}
      {breath === 'pop-telling' && toldRef.current && <BreathIntro entry={toldRef.current} onBegin={() => setBreath('pop')} />}
      {breath === 'throw-telling' && toldRef.current && createPortal(<BreathIntro entry={toldRef.current} onBegin={() => setBreath('throw')} fixed />, document.body)}
      {breath === 'slash-telling' && toldRef.current && createPortal(<BreathIntro entry={toldRef.current} onBegin={() => setBreath('slash')} fixed />, document.body)}
      {breath === 'breathing' && <BreathGame ready={!isLoading} load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped} onDone={() => setBreath(null)} />}
      {breath === 'monk-telling' && toldRef.current && createPortal(<BreathIntro entry={toldRef.current} onBegin={() => setBreath('monk')} fixed />, document.body)}
      {breath === 'monk' && <BreathGame ready={!isLoading} load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped} onDone={(score) => { setBreath(null); if (score?.perfect > 0 && harmonyOn) settle(async () => { await state.duelHit?.('breath'); }); }} />}
      {breath === 'invaders' && <WaitGame ready={!isLoading} name={name} onDone={() => setBreath(null)} />}
      {demoGame && <DemoRound key={encounter.id} pop={pop} game={classGame} weapon={classEntry(state.heroClass).weapon} name={name} cards={state.spellbook?.cards ?? []} view={practiceRef.current} slash={slashRef.current} thrown={throwRef.current}
        loadMore={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped} onWind={onWind} classic={state.display?.classicGames === true} onFinish={(score) => state.finishPop(score)} onFallback={() => setPopFallback(encounter.id)}
        intro={introAhead(state, classGame === 'slash' ? 'slash_wait' : 'throw_wait')} onTold={() => state.tellIntro?.(classGame === 'slash' ? 'slash_wait' : 'throw_wait')} />}
      {pop && !resolved && !demoGame && <WordPop key={encounter.id} goal={pop.goal} note={(POP_NOTES[pop.reason] ?? POP_NOTES.offline)(name)} ready={false} name={name} load={() => pop.words} seen={state.popSeen} onPop={state.markPopped} onDone={(score) => state.finishPop(score)} onEmpty={() => state.finishPop({ popped: pop.goal })} />}
      {breath === 'throw' && <WordThrow game={throwRef?.current} classic={state.display?.classicGames === true} ready={!isLoading} name={name} load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped}
        onDone={(score) => { setBreath(null); settle(async () => { if (score?.wounds > 0) await state.duelWound?.(); if (score?.hits > 0) await state.duelHit?.(); }); }} onFail={() => setBreath('pop')} />}
      {breath === 'slash' && <WordSlash game={slashRef?.current} classic={state.display?.classicGames === true} ready={!isLoading} name={name} onWind={onWind} languageName={state.language?.name ?? 'the language'} load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped}
        onDone={(score) => { setBreath(null); settle(async () => { if (score?.wounds > 0) await state.duelWound?.(); if (score?.hits > 0) await state.duelHit?.('slash'); }); }} onFail={() => setBreath('pop')} />}
      {breath === 'pop' && <WordPop ready={!isLoading} name={name} load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped} onDone={() => setBreath(null)} onEmpty={meditate} />}
      {fightPhase === 'results' && fighting && createPortal(<TurnResults />, document.body)}
      {state.questionNudge && !fighting && !breath && createPortal(<QuestionNudge monk={classEntry(state.heroClass).harmony === true} onDone={state.dismissQuestionNudge} />, document.body)}
      {rulesOpen && createPortal(<RulesCard card={rules} onDone={() => { for (const event of rules.events) state.tellIntro?.(event); }} />, document.body)}
    </section>
  );
}

// 2026-12-06 (the owner): the exchange a turn's duel result plays. A duel won by the wait game's last hit (duelHit) is
// still won by a blow: the strike, then the fall, then the death stance.
function exchangeOf(duel) {
  if (!duel) return {};
  return duel.won ? { ...duel, struck: true } : duel;
}

/**
 * 2026-12-05 (the owner): the beat whose exchange of the duel is still to be seen (its id), or null: a verdict of a duel
 * (not Word Pop) that the page has not yet played in full (`foughtBeat`). 2026-12-06: back, played after the wait game.
 */
export function fightPendingOf(state) {
  const id = state.beat?.id ?? null;
  if (id === null || id === state.foughtBeat) return null;
  if (!state.encounter?.duel || state.encounter.pop || !state.assessment?.duel) return null;
  if (state.assessment.duel.harmony) return null; // 2026-12-11 (the owner): the Monk's meeting has no exchange of blows
  return id;
}

// 2026-12-06 (the owner): how long "Turn Results" is shown before the exchange is played, in ms.
export const TURN_RESULTS_MS = 1200;

/** 2026-12-06 (the owner): "Turn Results", flashed over the view after the wait game. Later the same day: the heading
 *  alone, with no lines under it. */
export function TurnResults() {
  return (
    <div className="turn-results" role="status" aria-live="polite">
      <strong>Turn Results</strong>
    </div>
  );
}

/** 2026-12-07 (the owner): after two duel turns in a row whose answers asked no question, once the second turn's
 *  exchange has been played: the player strikes only by asking the character a question. */
export function QuestionNudge({ onDone, monk = false }) {
  return (
    <div className="breath-intro question-nudge" role="dialog" aria-label="Ask a question">
      <div className="breath-intro-card">
        <p>{monk ? 'To fill their hearts, you must ask them a question back!' : 'In order to strike, you must ask them a question back!'}</p>
        <button type="button" className="primary-button big-button" onClick={onDone} autoFocus>OK</button>
      </div>
    </div>
  );
}

// 2026-12-11 (the owner): "critical" in the rules card glows yellow, as the primed critical does in the game.
const glowCritical = (line) => line.split(/(✦ Critical primed|[Cc]ritical)/).map((part, index) => (index % 2
  // eslint-disable-next-line react/no-array-index-key
  ? <span key={index} className="duel-primed rules-critical">{part}</span>
  : part));

/** 2026-12-10 (the owner): the rules of answering and of the duel, shown once (rulesCard in intros.js). */
export function RulesCard({ card, onDone }) {
  return (
    <div className="breath-intro first-card rules-card" role="dialog" aria-label={card.title}>
      <div className="breath-intro-card">
        <strong>{card.title}</strong>
        {card.sections.map((section) => (
          <section key={section.heading}>
            <h3>{section.heading}</h3>
            {section.lines.map((line) => <p key={line}>{glowCritical(line)}</p>)}
          </section>
        ))}
        {/* No autoFocus: the card can come up while the player types, and the typing stays in the reply box. */}
        <button type="button" className="primary-button big-button" onClick={onDone}>Got it</button>
      </div>
    </div>
  );
}

/** 2026-12-06 (the owner): no hearts left: the conversation is started again. */
function BeatenNote({ name, weapon = 'sword', disabled = false, onRestart }) {
  return (
    <section className="beaten-note" role="status">
      <p>{weapon === 'shuriken' ? `${name} caught you. You have no hearts left.` : `${name}'s blade got through. You have no hearts left.`}</p>
      <button type="button" className="primary-button big-button" onClick={onRestart} disabled={disabled}>Start the conversation again</button>
    </section>
  );
}

// Round 257: why this encounter is Word Pop, above the game; once it is played, the road's way on follows below.
const POP_NOTES = {
  demo: (name) => `The demo's spoken conversations are used up. ${name} plays Word Hockey with you instead: pop five words of this lesson to move on.`,
  demoGame: (name) => `The demo's spoken conversations are used up. Learn this lesson's words, then take them to ${name}: five right answers move you on.`,
  offline: (name) => `The characters have lost their voices for a while. Pop five words of this lesson with ${name} to move on.`,
};
function PopNote({ pop, name, resolved, failed = false, onRetry }) {
  return (
    <section className="pop-note" role="status">
      <p className="narrative">{resolved ? (pop.reason === 'demoGame' ? `${pop.goal} right answers. ${name} nods you on.` : `${pop.goal} words popped. ${name} nods you on.`) : (POP_NOTES[pop.reason] ?? POP_NOTES.offline)(name)}</p>
      {failed && !resolved && <button type="button" className="primary-button" onClick={onRetry}>Send the score again</button>}
    </section>
  );
}

function VictoryCard({ state }) {
  const { dungeon, spellbook, isLoading } = state;
  const words = spellbook.cards.length;
  return (
    <section className="card victory-card" role="status">
      <p className="eyebrow">{dungeon.name}</p>
      <h2>Dungeon cleared</h2>
      <p>{dungeon.sites.length === 1 ? `${dungeon.sites[0].characterName ?? 'The character'} lets you pass.` : `All ${dungeon.sites.length} let you pass.`}{words > 0 && ` Your Spellbook holds ${words} ${words === 1 ? 'entry' : 'words and phrases'}.`}</p>
      <div className="button-row">
        <button type="button" className="primary-button big-button" onClick={state.playAgain} disabled={isLoading}>Play again</button>
        <button type="button" className="secondary-button big-button" onClick={state.stay} disabled={isLoading}>{dungeon.id === 'micromort_mountain' ? 'Stay on the mountain' : 'Stay in the temple'}</button>
        <button type="button" className="secondary-button big-button" onClick={state.openSpellbook}>Spellbook</button>
      </div>
    </section>
  );
}

// Round 216: the breathing played over the walk to the next site, with the same rules as the wait for a reply (at
// least three breaths, more while the conversation there is still being written, always ending on a breath out). It
// starts with the walk; the conversation opens once it has ended (roadSlice.js `roadBreathed`). The first time in a
// game, its card is shown first.
function RoadBreath({ state }) {
  // Round 227: chosen when the walk starts. Round 231: it is played only when "While you wait" is Meditation or Space
  // Invaders (roadSlice.js `walkBreathed`); Word Pop leaves the walk alone.
  const [invaders] = useState(() => state.display?.waitMode === 'invaders');
  const entry = invaders ? null : introAhead(state, 'breath_wait');
  const toldRef = useRef(entry);
  const [stage, setStage] = useState(entry ? 'telling' : 'breathing');
  useEffect(() => { if (entry) state.tellIntro?.('breath_wait'); }, []);
  useEffect(() => { state.setBreathingNow?.(true); return () => state.setBreathingNow?.(false); }, []);
  const ready = (state.roadArrived && !state.encounterLoading) || Boolean(state.roadError);
  return (
    <div className="road-breath">
      {stage === 'telling' && toldRef.current && <BreathIntro entry={toldRef.current} onBegin={() => setStage('breathing')} />}
      {stage === 'breathing' && (invaders
        ? <WaitGame ready={ready} onDone={() => state.roadBreathed?.()} />
        : <BreathGame ready={ready} load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped} onDone={() => state.roadBreathed?.()} />)}
    </div>
  );
}

export default function DungeonScreen({ useStore, speech = browserSpeech(), ambience = browserAmbience(), titleMusic = browserTitleMusic() }) {
  const state = useStore();
  // Round 127: ambient music. Browsers let a page make sound only after a tap, so it starts at the first one. It
  // drops while a line is read aloud and is silent while the microphone listens.
  // Round 132: the conversation panel's height as the player dragged it, kept from one conversation to the next.
  const [sheetHeight, setSheetHeight] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false); // round 175
  // 2026-12-06 (the owner): the menu's Minigames: the list open, and the game being played (Minigames.jsx).
  const [minigamesOpen, setMinigamesOpen] = useState(false);
  const [practising, setPractising] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false); // the game guide (2026-12-06)
  const musicWanted = state.display?.music !== false;
  // Round 172: the Audio volumes. The ambience runs while either the music or the effects (the rain, the thunder)
  // can be heard; switching the music off silences its bus and leaves the effects.
  const volume = volumesOf(state.display?.volume);
  const audioWanted = volume.master > 0 && (musicWanted || volume.effects > 0);
  // The title music (titleMusic.js) loops on the title. Setting out fades it away over 30 seconds; the generated
  // chords stay silent until it has gone, then come in. Switching the music off on the title stops it quickly.
  // Round 187: the title music goes on while the road is being found (a server waking up can take a while); it fades
  // once the road is here and the game has begun.
  const onTitle = (state.mode !== 'road' && state.phase === 'attract') || (state.mode === 'road' && !state.road);
  const titleWanted = onTitle && musicWanted && volume.master > 0 && volume.music > 0 && titleMusic.supported;
  const [titleHold, setTitleHold] = useState(titleWanted);
  // The title's gate: 'checking' while the first play() is tried, 'blocked' when the browser wants a tap first (the
  // title then shows only "Tap to begin"), 'open' otherwise. Any touch or key on the title starts the music.
  const [titleGate, setTitleGate] = useState(titleWanted ? 'checking' : 'open');
  useEffect(() => { titleMusic.setVolume?.(volume.master * volume.music); }, [titleMusic, volume.master, volume.music]);
  useEffect(() => {
    if (titleWanted) {
      setTitleHold(true);
      titleMusic.play();
      let current = true;
      titleMusic.audible.then((heard) => { if (current) setTitleGate((gate) => (gate === 'checking' ? (heard ? 'open' : 'blocked') : gate)); });
      if (typeof window === 'undefined') return () => { current = false; };
      // The rest of the title comes in a moment after the tap, so the tap's own click (iOS sends it after touchend)
      // cannot land on the Journey button that takes the place of "Tap to begin".
      let opening = null;
      const begin = () => {
        if (!titleMusic.heard) titleMusic.play();
        opening ??= window.setTimeout(() => { if (current) setTitleGate('open'); }, GATE_DELAY);
      };
      for (const name of GESTURES) window.addEventListener(name, begin, { capture: true });
      return () => {
        current = false;
        window.clearTimeout(opening);
        for (const name of GESTURES) window.removeEventListener(name, begin, { capture: true });
      };
    }
    setTitleGate('open');
    if (!titleMusic.playing) { setTitleHold(false); return undefined; }
    const seconds = onTitle ? AMBIENCE_HANDOVER : TITLE_MUSIC.fadeOut;
    titleMusic.fadeOut(seconds);
    const timer = setTimeout(() => setTitleHold(false), seconds * 1000);
    return () => clearTimeout(timer);
    // onTitle is read only when titleWanted changes
  }, [titleWanted, titleMusic]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    ambience.setVolumes?.({ master: volume.master, music: musicWanted && !titleHold ? volume.music : 0, effects: volume.effects }, { ease: titleHold ? 0.05 : 2 });
  }, [ambience, musicWanted, titleHold, volume.master, volume.music, volume.effects]);
  useEffect(() => { if (speech.speaker) speech.speaker.volume = volume.voice * volume.master; }, [speech, volume.voice, volume.master]);
  // Round 218: the world event is heard without words. Whatever is being read when it opens (the last line of the
  // conversation before it, its narration, a clip still coming) is stopped and dropped, not resumed afterwards, and the
  // microphone is closed.
  const eventOpen = state.mode === 'road' && state.roadEventOpen;
  useEffect(() => {
    if (!eventOpen) return;
    speech.speaker?.stop?.();
    if (speech.listener?.listening) speech.listener.stop?.();
  }, [eventOpen, speech]);
  useEffect(() => {
    if (!audioWanted || !ambience.supported || typeof window === 'undefined') return undefined;
    // Round 184: any touch or key starts it (not only a click), and later ones wake a context iOS suspended or
    // interrupted (a call, Siri, another app's sound).
    const begin = () => { if (ambience.running) ambience.resume?.(); else ambience.start(); };
    for (const name of GESTURES) window.addEventListener(name, begin, { capture: true });
    const watch = window.setInterval(() => ambience.setLevel(speech.listener.listening ? 'mute' : speech.speaker.speaking ? 'duck' : 'full'), 400);
    return () => {
      for (const name of GESTURES) window.removeEventListener(name, begin, { capture: true });
      window.clearInterval(watch);
      ambience.stop();
    };
  }, [audioWanted, ambience, speech]);
  // Round 126: iOS Safari lets a page speak on its own only after it has spoken from inside a tap. The first tap does.
  const voicesWanted = state.display?.voices !== false;
  useEffect(() => {
    if (!voicesWanted || !speech.speaker.supported || typeof window === 'undefined') return undefined;
    const prime = () => speech.speaker.prime();
    window.addEventListener('click', prime, { once: true, capture: true });
    return () => window.removeEventListener('click', prime, { capture: true });
  }, [voicesWanted, speech]);
  // Round 146: on the road the rain is heard under the music, as heavy as it falls; elsewhere it is dry.
  // Round 204: the legacy dungeons have the road's sky and its rain, by the same seed, wherever they are entered from.
  const skySeed = state.road?.seed ?? state.titleSeed ?? null;
  const roadWeather = useWeather(skySeed);
  const rainNow = roadWeather?.rain ?? 0;
  useEffect(() => { ambience.setRain?.(audioWanted ? rainNow : 0); }, [ambience, audioWanted, rainNow]);
  const { initialize, dungeon, phase, siteIndex, progress } = state;
  useEffect(() => { initialize(); }, [initialize]);
  // Round 218: the old places' level is fetched a while after the road is up, so a gate entered later never asks for
  // a chunk a deploy has since replaced (DungeonView.jsx).
  const roadUp = state.mode === 'road' && Boolean(state.road);
  useEffect(() => {
    if (!roadUp || typeof window === 'undefined' || !(window.WebGL2RenderingContext || window.WebGLRenderingContext)) return undefined;
    const timer = setTimeout(() => { preloadLevel().catch(() => {}); }, 5000);
    return () => clearTimeout(timer);
  }, [roadUp]);
  const hudRef = useRef(null);
  const dockRef = useRef(null);
  const insets = useInsets(hudRef, dockRef);
  const sites = siteStatesOf(state);
  const cleared = dungeon.sites.filter((entry) => sites[entry.id]?.cleared).map((entry) => entry.id);
  const site = dungeon.sites[siteIndex];
  const inEncounter = phase === 'encounter';
  const atSite = !['attract', 'world', 'overview', 'victory', 'party'].includes(phase);
  const inParty_ = phase === 'party';
  // Round 144: on the road the phases are the road's own.
  const onRoad = state.mode === 'road';
  const roadTalking = onRoad && state.roadPhase === 'encounter';
  const roadEncounter = roadTalking && state.encounter?.road ? state.encounter : null;
  // Round 160 (issue #8): on the road a unit's gate stands in a legacy dungeon. While the player stands at that
  // dungeon's node the level behind the road's panels is the dungeon's own, at its first site (loaded only now: the
  // dungeon's host is its own chunk). The gate's keeper is a character without a model, so the site shows its beacon.
  // Round 185: a gate of streamlined mode has a conversation at each of several of the dungeon's sites (`siteId`).
  const legacyId = onRoad ? state.road?.here?.dungeon?.id ?? null : null;
  // 2026-12-05 (the owner): the country the dungeon is entered from, whose look Ta Prohm and Angkor Wat take.
  const legacyBiome = onRoad ? (state.road?.here?.cover === 'snow' ? 'snow' : state.road?.here?.biome ?? null) : null;
  const legacySite = onRoad ? state.road?.here?.dungeon?.siteId ?? null : null;
  // Round 249: an easter egg's character has a figure of its own (Eduardo, or Bambieshart fallen), which stands there.
  const legacyFigure = onRoad ? state.road?.here?.dungeon?.figure ?? null : null;
  // Round 259: a special character may lie somewhere of its own near the site (`spot`: Bambieshart by the barrels at
  // Micromort's festival): the site is moved there for this visit, facing its own way, and the way in goes on to it.
  const legacySpotKey = onRoad ? JSON.stringify(state.road?.here?.dungeon?.spot ?? null) : 'null';
  // Round 259: the site of the legacy dungeon the player has walked the camera to on its map (PlaceMap), for this stay
  // at the road's site only; the conversation stays at the road's site (`home`).
  const legacyKey = legacyId ? `${legacyId}|${legacySite}` : null;
  const [placeWalk, setPlaceWalk] = useState(null); // { key, siteId }
  // 2026-12-05 (the owner): the duel in the 3D view: on in a conversation (not Word Pop), the swords drawn while it goes
  // on, each answer's exchange played once (by the verdict's beat), the character beaten once the duel is won. A blow
  // that gets through flashes the screen red once (`wounds` counts them).
  const [wounds, setWounds] = useState(0);
  // 2026-12-11 (the owner): the Monk draws no weapon, and the character none: the view shows no duel.
  const duelEncounter = state.encounter && !state.encounter.pop && state.encounter.duel && classEntry(state.heroClass).harmony !== true ? state.encounter : null;
  // 2026-12-06 (the owner), later: the answer's exchange is played again, after the wait game and "Turn Results" (the
  // sheet's fight, fightPendingOf): the lunge, the block or the dodge or the blow that gets through, the strike or the
  // throw, the fall. While it waits the character neither strikes nor falls; while it is fought the weapons stay
  // drawn, though the duel is already won. A primed critical shows on the player's blade.
  const weapon = classEntry(state.heroClass).weapon; // 2026-12-06 (the owner): the class's weapon
  const lastDuel = state.assessment?.duel ?? null;
  const fightNow = state.fightBeat !== null && state.fightBeat !== undefined && state.fightBeat === state.beat?.id;
  const fightHeld = !fightNow && fightPendingOf(state) !== null;
  const duelView = useMemo(() => (duelEncounter ? {
    on: true, weapon, active: duelEncounter.state === 'ongoing' || fightNow,
    down: duelEncounter.state === 'resolved' && duelEncounter.duel.hearts.foe.left === 0 && !fightHeld,
    primed: duelEncounter.state === 'ongoing' && duelEncounter.duel.primed === true, pending: fightHeld,
    void: duelEncounter.duel.void === true, // 2026-12-06 (the owner): a follower of the void: a black cloud, and no harm
    ...(lastDuel && fightNow ? { beatId: state.beat?.id ?? null, deflected: lastDuel.deflected !== false, struck: lastDuel.struck === true || lastDuel.won === true, won: lastDuel.won === true, critical: lastDuel.critical === true } : {}),
  } : null), [duelEncounter?.id, duelEncounter?.state, duelEncounter?.duel?.hearts.foe.left, duelEncounter?.duel?.primed, duelEncounter?.duel?.void, weapon, lastDuel, state.beat?.id, fightNow, fightHeld]);
  // 2026-12-05 (the owner): the duel's sounds, on the Effects volume.
  const onDuelSound = (kind, delay) => { if (audioWanted && volume.effects > 0) ambience.clash?.(kind, delay); };
  // 2026-12-06 (the owner): Word Slash's rising wind while the character winds up; null stops it.
  const onWind = (windows) => { ambience.windup?.(windows && audioWanted && volume.effects > 0 ? windows : null); };
  const onWound = () => setWounds((count) => count + 1);
  const throwRef = useRef(null); // 2026-12-05: the view's 3D Word Pop (scene/wordThrow.js), for the conversation's sheet
  const slashRef = useRef(null); // 2026-12-05: and its Word Slash (scene/wordSlash.js)
  const practiceRef = useRef(null); // 2026-12-06: the view itself, for the menu's Minigames (setPractice, canPractise)
  const lookedAt = placeWalk && placeWalk.key === legacyKey ? placeWalk.siteId : null;
  const legacy = useMemo(() => {
    const bundle = legacyId ? state.legacy?.[legacyId] : null;
    if (!bundle) return null;
    const at = bundle.sites.findIndex((entry) => entry.id === legacySite);
    const home = at >= 0 ? at : Math.max(0, bundle.sites.findIndex((entry) => entry.id === bundle.start));
    const looked = lookedAt ? bundle.sites.findIndex((entry) => entry.id === lookedAt) : -1;
    const startIndex = looked >= 0 ? looked : home;
    const spot = JSON.parse(legacySpotKey);
    const spotted = spot ? withSpot(bundle, bundle.sites[home].id, spot) : bundle;
    return {
      // 2026-12-06 (the owner): the level's own figures are the old assets: no site shows one. The road's character
      // stands at the home site (the keeper, or a special character's figure); the other sites keep their beacons.
      dungeon: { ...spotted, sites: spotted.sites.map((entry, index) => ({ ...entry, figure: index === home ? legacyFigure : null })) },
      home,
      startIndex,
      // Round 253: where a special character stands, it is the only figure in the level: the other sites are hidden
      // (on the road that hides only their figures), so Eduardo leaves the ledge when the camera walks up to the
      // festival, and no Bambieshart stands deeper in The Kiln while he lies at its gate. The level builds its figures
      // once, so each site keeps its own and the fog says which is seen.
      sites: Object.fromEntries(bundle.sites.map((entry, index) => [entry.id, { state: index === startIndex ? 'current' : legacyFigure && index !== home ? 'hidden' : 'visited', cleared: false, reachable: false }])),
    };
  }, [legacyId, legacySite, legacyFigure, legacySpotKey, lookedAt, state.legacy]);
  // 2026-12-06 (the owner): between the road and a legacy dungeon the screen is black (roadSlice.js roadVeil) until the
  // view of the place the player is now in has been drawn.
  const placeKey = legacy ? `dungeon:${legacyId}` : 'road';
  const [drawnPlace, setDrawnPlace] = useState(null);
  useEffect(() => { if (state.roadVeil === 'closed' && drawnPlace === placeKey) state.liftRoadVeil(); }, [state.roadVeil, drawnPlace, placeKey]);
  // The owner (2026-12-05): the gate's keeper stands at the gate's site as the road's characters do, a mannequin dressed
  // by its name (or cloaked, with the switch on); it had the beacon of a character without a model. A special character
  // (legacyFigure) keeps its own figure. The keeper stays after the conversation, until the player walks on.
  const keeperNow = legacy && !legacyFigure ? state.road?.current?.character ?? null : null;
  const keeperSeen = useRef(null);
  if (!legacy || legacyFigure) keeperSeen.current = null;
  else if (keeperNow?.name) keeperSeen.current = { key: legacyKey, name: keeperNow.name, hue: keeperNow.hue ?? null };
  else if (keeperSeen.current?.key !== legacyKey) keeperSeen.current = null;
  const legacyKeeper = keeperSeen.current && legacy
    ? { site: legacy.dungeon.sites[legacy.home].id, name: keeperSeen.current.name, hue: keeperSeen.current.hue, cloaks: state.display?.cloaks === true } : null;
  // Round 191: the legacy dungeon's camera on rails, as the dungeon mode had it. It enters on foot, from outside the
  // gate, and from one of the gate's encounters to the next it walks the path between their sites at eye height
  // (director.walk), through the gate passages, in place of a drop from the sky to each. `legacyTrail` remembers the
  // site the camera stood at before this one in the same dungeon.
  // Round 259: a move the road did not make (a walk on the place's map, or back from one to talk) is walked too.
  const legacyTrail = useRef({ id: null, index: null, from: null, walked: false });
  if (!legacy) legacyTrail.current = { id: null, index: null, from: null, walked: false };
  else if (legacyTrail.current.id !== legacyId) legacyTrail.current = { id: legacyId, index: legacy.startIndex, from: null, walked: false };
  else if (legacyTrail.current.index !== legacy.startIndex) legacyTrail.current = { id: legacyId, index: legacy.startIndex, from: legacyTrail.current.index, walked: state.roadPhase !== 'travel' };
  const legacyFrom = legacyTrail.current.from;
  // A walk the road did not make ends as the road's own phase once the camera is there (a conversation steps in again).
  const [, settleWalk] = useState(0);
  const onLegacyArrive = (mode) => {
    if (legacyTrail.current.walked) { legacyTrail.current.walked = false; settleWalk((n) => n + 1); }
    state.onRoadArrived(mode);
  };
  const legacyPhase = legacyTrail.current.walked && legacyFrom !== null ? 'walk' : { hub: 'enter', travel: legacyFrom !== null ? 'walk' : 'enter', encounter: 'encounter' }[state.roadPhase] ?? 'enter';
  // Once the player talks (or the road moves on) the camera goes back to the conversation's site.
  useEffect(() => { if (placeWalk && state.roadPhase !== 'hub') setPlaceWalk(null); }, [placeWalk, state.roadPhase]);
  // Round 243: a follower of the void waits where the player stands and has not come up yet: nothing is said of it.
  // Its coming is played as soon as the camera is at the site (after a pull at once: roadSlice.js endRoadEvent), with
  // the level alone on the screen; once it is up, a line says so while its first words are still being written.
  const followerKey = onRoad ? voidKey(state.road) : null;
  const followerComing = followerKey !== null && state.roadRisen !== followerKey;
  const apparitionNow = onRoad && state.roadPhase === 'apparition';
  const shellPhase = onRoad ? ({ hub: 'site', travel: 'walk', encounter: 'encounter', apparition: followerComing ? 'apparition' : 'walk', descent: 'apparition', ascent: 'apparition', finale: 'apparition' }[state.roadPhase] ?? 'site') : phase; // round 255: the descent and the rise have nothing written over them; round 256: nor the finale
  useEffect(() => {
    if (followerComing && state.roadPhase === 'hub' && state.roadArrived && state.roadWelcomed && !state.roadEventOpen && !state.roadLoading) state.roadAppear?.();
  }, [followerComing, followerKey, state.roadPhase, state.roadArrived, state.roadWelcomed, state.roadEventOpen, state.roadLoading]);
  // Round 255: the conversation below waits where the player stands (a reload after the follower led them down): the
  // view opens on the crack, and the conversation there with it.
  const belowWaiting = onRoad && state.road?.current?.part === 'hollow' && !state.roadBelow;
  useEffect(() => {
    if (belowWaiting && state.roadPhase === 'hub' && state.roadArrived && state.roadWelcomed && !state.roadEventOpen && !state.roadLoading) state.roadDescend?.({ skip: true });
  }, [belowWaiting, state.roadPhase, state.roadArrived, state.roadWelcomed, state.roadEventOpen, state.roadLoading]);
  // Round 256: the final conversation waits where the player stands (a reload after the flight): the view opens on
  // the broken road, and the conversation there with it.
  const finaleWaiting = onRoad && state.road?.current?.part === 'road' && !state.roadFinale;
  useEffect(() => {
    if (finaleWaiting && state.roadPhase === 'hub' && state.roadArrived && state.roadWelcomed && !state.roadEventOpen && !state.roadLoading) state.roadFinaleStart?.({ skip: true });
  }, [finaleWaiting, state.roadPhase, state.roadArrived, state.roadWelcomed, state.roadEventOpen, state.roadLoading]);
  // Round 255: from the follower who leads the player down until they are back up there is no map and no way out.
  // Round 256: nor from the finale's follower until the game is over.
  const led = onRoad && (Boolean(state.road?.current?.descent) || Boolean(state.road?.current?.finale) || Boolean(state.roadBelow) || Boolean(state.roadFinale));
  const returnLabel = onRoad ? (roadTalking ? `Back to ${state.encounter?.character?.name ?? 'the conversation'}` : 'Back to the road')
    : inEncounter || inParty_ ? `Back to ${state.encounter?.character?.name ?? 'the conversation'}` : 'Back to the temple';
  // A site conversation under way that the store holds (the player left it for the site's card): Talk waits for it.
  const held = !inParty_ && state.encounter?.state === 'ongoing' ? state.encounter : null;
  const canTalk = ['attract', 'world', 'overview', 'site', 'victory'].includes(phase) || (inEncounter && state.encounter?.state === 'resolved');
  // Meanings stay hidden while a conversation is open or opening, whatever the snapshot says (round 017; review 1, R1.4).
  const conversing = state.encounter?.state === 'ongoing' || state.encounterLoading;
  const spellbook = conversing && !state.spellbook.inEncounter ? { ...state.spellbook, inEncounter: true } : state.spellbook;

  // Round 175: the title screen shows the road's landscape from above the clouds, and stays up after its button is
  // pressed until the road is here; the camera then zooms down into it.
  const atTitle = !onRoad && phase === 'attract';
  // Round 218: on the title, a newer build on the site is loaded (viewport.js updateIfNewer).
  const titleIdle = atTitle && !state.journeyStarting;
  useEffect(() => {
    if (!titleIdle || typeof document === 'undefined') return undefined;
    const check = () => { if (document.visibilityState !== 'hidden') updateIfNewer({ build: BUILD_ID }).catch(() => {}); };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [titleIdle]);
  const titleShown = atTitle || (onRoad && !state.road);
  const titleSite = titleShown ? (state.road?.at ?? state.titleAt ?? '') : null;
  // Round 175: the map is always at hand. On the road it opens over whatever is on the screen, a conversation too;
  // in a place of the world map it is the place's own map (a conversation under way is left for it, and waits).
  const dungeonMap = !onRoad && !['attract', 'world', 'overview', 'victory'].includes(phase) && !inParty_;
  // Round 259: inside a legacy dungeon on the road the Map is the place's own map, as in the dungeon mode: a conversation
  // under way is left for a walk on it, and waits (the road's map is one button away on it).
  const placeMapNow = onRoad && legacy && !state.roadTravelling && (state.roadPhase === 'hub' || (state.roadPhase === 'encounter' && state.roadArrived));
  const walkOnPlace = (siteId) => {
    if (state.roadPhase === 'encounter') { if (state.encounter?.state === 'resolved') state.toRoadHub(); else state.leaveRoadConversation(); }
    setPlaceWalk({ key: legacyKey, siteId });
    state.closeRoadPanel();
  };
  const openMapNow = onRoad ? (state.road && !led ? () => state.openRoadPanel(placeMapNow ? 'place' : 'map') : null)
    : dungeonMap ? () => { if (inEncounter && state.encounter?.state === 'ongoing') state.leaveConversation(); state.openMap(); } : null;
  const mapName = onRoad ? 'Map' : 'Map of the place';
  // What the menu's way out of a conversation does: the conversation waits, unfinished, where it was left.
  const ongoing = state.encounter?.state === 'ongoing';
  const leave = roadTalking && ongoing && !led ? ['Leave the conversation', state.leaveRoadConversation] // round 255: not the follower who leads
    : !onRoad && inEncounter && ongoing ? ['Leave the conversation', state.leaveConversation]
    : inParty_ && ongoing ? ['Leave the conversation', state.leaveParty] : [null, null];
  const descending = onRoad && Boolean(state.road) && state.roadArrival === 'arrive' && !state.roadArrived && !state.roadError;
  const badge = state.spellbook.dueCount ?? 0;
  const panelBack = roadTalking ? `Back to ${state.encounter?.character?.name ?? 'the conversation'}` : 'Back to the road';

  return (
    <div className={`app-shell phase-${atTitle ? 'title' : shellPhase}${titleShown ? ' at-title' : ''}${onRoad ? ' on-road' : ''}${state.settingsOpen ? ' settings-open' : ''}${practising ? ' practising' : ''}`} style={{ '--panel-alpha': state.display?.panelOpacity ?? 0.45 }}>
      {onRoad && legacy
        ? <DungeonView dungeon={legacy.dungeon} phase={legacyPhase} siteIndex={legacy.startIndex} walkFrom={legacyFrom} sites={legacy.sites} insets={insets} onArrive={onLegacyArrive}
          closed={state.closedObjectives} resolved={state.encounter?.state === 'resolved'} beat={state.beat} tilt={state.display?.tiltLook === true} glitch={state.display?.glitch === true} seed={skySeed} biome={legacyBiome} keeper={legacyKeeper} onReady={() => setDrawnPlace(placeKey)} duel={duelView} onWound={onWound} onDuelSound={onDuelSound} throwRef={throwRef} slashRef={slashRef} practiceRef={practiceRef} onThunder={() => { if (audioWanted) ambience.thunder?.(); }} />
        : onRoad || atTitle
        ? <RoadView road={state.road} seed={state.titleSeed} titlePulled={state.titlePulled} title={titleSite} shown={state.roadShown} arrival={state.roadArrival} from={state.roadFrom} talking={roadTalking || apparitionNow || (state.roadPhase === 'hub' && Boolean(state.road?.current))} insets={insets} onArrive={state.onRoadArrived} onThunder={() => { if (audioWanted) ambience.thunder?.(); }}
          closed={state.closedObjectives} resolved={state.encounter?.state === 'resolved'} beat={state.beat} tilt={state.display?.tiltLook === true}
          veiled={followerComing} apparition={apparitionNow ? state.roadApparition : null} onRisen={state.onRoadRisen}
          below={['descent', 'ascent'].includes(state.roadBelow) ? state.roadBelow : null} belowSkip={state.roadBelowSkip} onDescended={state.onRoadDescended} onAscended={state.onRoadAscended}
          finale={['flight', 'fading'].includes(state.roadFinale) ? state.roadFinale : state.roadFinale === 'ended' ? 'ended' : null} finaleSkip={state.roadFinaleSkip} finaleWalk={state.road?.finale?.walk ?? null}
          onFinaleLine={state.onRoadFinaleLine} onFinaleLanded={state.onRoadFinaleLanded} onFinaleEnded={state.onRoadFinaleEnded} onReady={() => setDrawnPlace(placeKey)} cloaks={state.display?.cloaks === true} duel={duelView} onWound={onWound} onDuelSound={onDuelSound} throwRef={throwRef} slashRef={slashRef} practiceRef={practiceRef} />
        : <DungeonView dungeon={dungeon} phase={phase} siteIndex={siteIndex} walkFrom={state.walkFrom} sites={sites} insets={insets} onArrive={state.onCameraArrived}
          closed={state.closedObjectives} resolved={state.encounter?.state === 'resolved'} beat={state.beat} tilt={state.display?.tiltLook === true} glitch={state.display?.glitch === true} seed={skySeed} duel={duelView} onWound={onWound} onDuelSound={onDuelSound} throwRef={throwRef} slashRef={slashRef} practiceRef={practiceRef} onThunder={() => { if (audioWanted) ambience.thunder?.(); }} />}
      {onRoad && state.roadVeil && <div className={`place-veil ${state.roadVeil}`} style={{ '--veil-down': `${VEIL.down}ms`, '--veil-up': `${VEIL.up}ms` }} aria-hidden="true" />}
      {wounds > 0 && <div key={wounds} className="duel-wound" aria-hidden="true" />}

      <header className="hud" ref={hudRef}>
        {/* 2026-12-06 (the owner): the game is Journathan Returns, as the road is; on the road the place's line would say it again. */}
        {!atTitle && <div className="hud-title"><strong>Journathan Returns</strong>{!onRoad && <span>{dungeon.name}</span>}</div>}
        {!atTitle && <LevelChip progression={state.progression} />}
        {!onRoad && !atTitle && phase !== 'world' && (
          <ol className="pips" aria-label={`${cleared.length} of ${dungeon.sites.length} sites cleared`}>
            {dungeon.sites.map((entry, index) => (
              <li key={entry.id} className={cleared.includes(entry.id) ? 'done' : (atSite && index === siteIndex ? 'current' : undefined)} />
            ))}
          </ol>
        )}
        {/* Round 175: the same two buttons everywhere: the map (when there is one to show) and the menu. */}
        <nav aria-label="Menu">
          {onRoad && <CurriculumChip state={state} />}
          {openMapNow && <button type="button" className="secondary-button map-button" onClick={openMapNow} disabled={!onRoad && (state.isLoading || state.travelling)}>Map</button>}
          <button type="button" className="secondary-button menu-button" onClick={() => setMenuOpen(true)} aria-label={`Menu${badge > 0 ? `, ${badge} new` : ''}`} aria-haspopup="true">
            <span aria-hidden="true">☰</span> Menu{badge > 0 && <span className="due-badge" aria-hidden="true">{badge}</span>}
          </button>
        </nav>
      </header>

      {state.error && !state.breathingNow && <div className="error-banner" role="alert"><span>{state.error}</span><button type="button" onClick={state.clearError} aria-label="Dismiss error">×</button></div>}

      <div className="dock" ref={dockRef}>
        {/* Round 175: while the camera comes down from the sky into the road, a line says where to; the site's card
            comes when it is there (on a phone the card would hide the whole descent). */}
        {onRoad && state.roadPhase === 'hub' && (descending ? <section className="caption" role="status"><span>Coming down to {state.road.here.name}…</span></section>
          : state.road && !state.roadWelcomed ? <WelcomeCard onClose={state.dismissWelcome} language={state.language} />
          : (followerComing || belowWaiting || finaleWaiting) && !state.roadError ? null /* round 243: its coming is played first, with nothing written; round 255: so is the way below; round 256: and the road at the end */ : <HubCard state={state} />)}
        {onRoad && state.roadPhase === 'finale' && <FinaleCaption state={state} />}
        {apparitionNow && !followerComing && <section className="caption" role="status"><span>{state.roadError ?? 'Someone is about to speak…'}</span></section>}
        {onRoad && state.roadPhase === 'travel' && <RoadCaption state={state} />}
        {onRoad && state.roadPhase === 'travel' && state.roadBreathing && <RoadBreath state={state} />}
        {roadTalking && <EncounterSheet state={state} site={null} sites={{}} speech={speech} height={sheetHeight} onHeight={setSheetHeight} throwRef={throwRef} slashRef={slashRef} practiceRef={practiceRef} onWind={onWind}
          road={{ led, title: roadEncounter?.road.title ?? 'A conversation', subtitle: roadEncounter?.road.place ?? '' }} />}
        {atTitle && <TitleScreen state={state} gate={titleGate} />}
        {!onRoad && phase === 'world' && <WorldCard state={state} cleared={cleared} />}
        {!onRoad && phase === 'overview' && <OverviewCard state={state} sites={sites} />}
        {!onRoad && (phase === 'approach' || phase === 'walk') && <TravelCaption state={state} site={site} />}
        {!onRoad && inEncounter && <EncounterSheet state={state} site={site} sites={sites} speech={speech} height={sheetHeight} onHeight={setSheetHeight} throwRef={throwRef} slashRef={slashRef} practiceRef={practiceRef} onWind={onWind} />}
        {!onRoad && phase === 'site' && site && <SiteCard state={state} sites={sites} site={site} />}
        {!onRoad && inParty_ && <EncounterSheet state={state} site={site} sites={sites} party speech={speech} height={sheetHeight} onHeight={setSheetHeight} />}
        {!onRoad && phase === 'victory' && <VictoryCard state={state} />}
      </div>

      {onRoad && state.roadPanel && state.road && state.view === 'dialogue' && (
        <div className="overlay road-overlay">
          {state.roadPanel === 'map' && <RoadMap state={state} onClose={state.closeRoadPanel} closeLabel={panelBack} />}
          {state.roadPanel === 'place' && legacy && <PlaceMap dungeon={legacy.dungeon} sites={legacy.sites} here={legacy.startIndex} home={legacy.home} closeLabel={panelBack}
            onWalk={walkOnPlace} onRoadMap={() => state.openRoadPanel('map')} onClose={state.closeRoadPanel} />}
          {state.roadPanel === 'curriculum' && <CurriculumPanel state={state} onClose={state.closeRoadPanel} closeLabel={panelBack} />}
        </div>
      )}

      {state.view !== 'dialogue' && (
        <div className="overlay">
          {state.view === 'party' && <PartyPanel party={state.party} sites={dungeon.sites} held={held} starting={state.partyStarting} canTalk={canTalk} isLoading={state.isLoading || state.travelling} onTalk={state.talkTo} onReturn={state.returnToDialogue} returnLabel={returnLabel} />}
          {state.view === 'spellbook' && <Spellbook spellbook={spellbook} language={state.language} isLoading={state.isLoading} onReview={state.startReview} onReturn={state.returnToDialogue} returnLabel={returnLabel} />}
          {state.view === 'review' && <ReviewPanel
            key={state.reviewChallenge?.id ?? 'result'}
            challenge={state.reviewChallenge} result={state.reviewResult} language={state.language} isLoading={state.isLoading}
            onSubmit={state.submitReview} onReveal={state.revealReviewAnswer}
            onContinue={() => state.startReview()} onReturn={state.returnToDialogue} returnLabel={returnLabel}
          />}
        </div>
      )}

      {/* Round 213 (issue #23): the world event of a pull, over everything: the map and nothing else. */}
      {onRoad && state.roadEventOpen && state.road?.event && <PullEvent road={state.road} walk={state.roadEventWalk} onDone={state.endRoadEvent} />}

      {state.classesOpen && <ClassSheet picked={classEntry(state.heroClass).id} onPick={state.setHeroClass} onClose={state.closeClasses} />}
      {menuOpen && <GameMenu state={state} onClose={() => setMenuOpen(false)} onMap={openMapNow} mapLabel={mapName} leave={leave[0]} onLeave={leave[1]} onGuide={() => setGuideOpen(true)} onMinigames={() => setMinigamesOpen(true)} />}
      {minigamesOpen && <MinigamesSheet can3D={Boolean(practiceRef.current?.canPractise)} onPick={(id) => { setMinigamesOpen(false); setPractising(id); }} onClose={() => setMinigamesOpen(false)} />}
      {practising && <Practice id={practising} classic={state.display?.classicGames === true} name={(roadTalking || inEncounter) && state.encounter?.character?.name ? state.encounter.character.name : 'your opponent'} view={practiceRef.current} slash={slashRef.current} thrown={throwRef.current}
        load={state.loadWaitWords} seen={state.popSeen} onPop={state.markPopped} onWind={onWind} onStop={() => setPractising(null)} />}
      {guideOpen && <GameGuide onClose={() => setGuideOpen(false)} />}

      {state.slotsOpen && <SaveSlots slots={state.saveSlots} languages={state.languages} onSwitch={state.switchSlot} onDelete={state.deleteSlot} onClose={state.closeSlots} onJoin={state.joinRun} />}
      {state.settingsOpen && <SettingsSheet settings={state.settings} onSave={state.saveSettings} onClose={state.closeSettings} panelOpacity={state.display?.panelOpacity} onPanelOpacity={state.setPanelOpacity} tiltLook={state.display?.tiltLook === true} onTiltLook={state.setTiltLook}
        light={state.display?.light === true} onLight={state.setLight}
        follow={state.display?.follow !== false} onFollow={state.setFollow} wordReveal={state.display?.wordReveal !== false} onWordReveal={state.setWordReveal} minimalist={state.display?.minimalist !== false} onMinimalist={state.setMinimalist} absurdist={state.display?.absurdist === true} onAbsurdist={state.setAbsurdist} glitch={state.display?.glitch === true} onGlitch={state.setGlitch} cloaks={state.display?.cloaks === true} onCloaks={state.setCloaks} classicGames={state.display?.classicGames === true} onClassicGames={state.setClassicGames}
        dev={state.display?.dev === true} onDev={state.setDev} curriculum={state.curriculum} onJump={state.devJump} jumping={state.devJumping} spacing={state.road?.spacing ?? 1} onSpacing={state.devSpacing}
        streamlined={state.display?.streamlined !== false} onStreamlined={state.setStreamlined}
        immersion={state.display?.immersion} onImmersion={state.setImmersion} immersionAuto={state.display?.immersionAuto !== false} onImmersionAuto={state.setImmersionAuto} languageName={state.language?.name}
        music={musicWanted} onMusic={(on) => { state.setMusic(on); if (on) ambience.start(); }} musicSupported={ambience.supported}
        volume={volume} onVolume={(channel, value) => { state.setVolume(channel, value); if (value > 0) ambience.start(); }}
        voices={state.display?.voices !== false} onVoices={state.setVoices} narrator={state.display?.narrator !== false} onNarrator={state.setNarrator} narratorVoice={state.display?.narratorVoice} onNarratorVoice={state.setNarratorVoice} speechSupport={{ speak: speech.speaker.supported, listen: speech.listener.supported }}
        savedAt={state.savedAt} onExportCopy={state.exportCopy} onImportCopy={state.importCopy} saveStore={state.saveStore} onLinkDevice={state.linkDevice} />}
    </div>
  );
}
