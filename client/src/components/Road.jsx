import { useEffect, useMemo, useRef, useState } from 'react';
import { landOf } from '../land.js';
import { currentWeather, onWeatherPin } from '../scene/weatherClock.js';
import { ROAD_MAP, createMapView, renderMap } from '../roadMap.js';
import { MUSHROOM_PIXELS, mushroomPaths } from '../mushroomMark.js';
import { ROAD_NAME } from '../atlas.js';
import Narration, { hasNarration } from './Narration.jsx';
import { narratorOn, useReadPassage } from '../narratorVoice.js';
import { GuideNote } from './Guidebook.jsx';
import OdysseyChart from './OdysseyChart.jsx';

// Round 144: what the dock and the overlays show on The Journey 2. The server's view of the road (`state.road`)
// says where the player is, who waits there and what each site ahead offers; the curriculum with the player's marks
// is `state.curriculum`. Nothing here decides anything: a button asks the store, the store asks the server.
//
// The characters have no models: a character is its description, shown in words (the owner asked for placeholders).

export const KIND = Object.freeze({
  lesson: { label: 'New', mark: 'N', what: 'New words' },
  unit: { label: 'Unit', mark: 'U', what: 'The whole unit in one conversation' }, // round 173: streamlined mode
  review: { label: 'Review', mark: 'R', what: 'Earlier words, mixed' },
  repair: { label: 'Again', mark: 'A', what: 'A lesson again' },
  checkpoint: { label: 'Gate', mark: 'G', what: 'The gate of the unit, without hints' },
  // Round 185: streamlined mode's gate, after every three units: one conversation for each, in an old place.
  gate: { label: 'Gate', mark: 'G', what: 'The gate of the last three units, one conversation for each' },
  // Round 243: after a pull, someone who came up out of the ground where the player stood.
  void: { label: 'From below', mark: '●', what: 'Someone who came up out of the ground' },
  // Round 245: the follower of the boids, a birdwatcher; on the map his sign shows a bird (BirdMark).
  boids: { label: 'Boidwatching', mark: 'B', what: 'Somebody looking at the sky' },
  // Round 249: a special character (server/src/road/eggs.js): Micromort Mountain, Bambieshart, Celery Man. Off the
  // curriculum; its sign on the map is its own (EggMark).
  egg: { label: 'Odd', mark: '?', what: 'Somebody who is not in the curriculum' },
});
/** Round 246: "Village of Nether Wattle" or "Town of Gristlewick": the settlement a site is a crossing of, or null. */
export function townLine(town) {
  return town?.name ? `${town.kind === 'town' ? 'Town' : 'Village'} of ${town.name}` : null;
}

/** Round 245: the follower of the boids' mark on the map: a small bird, perched, facing right, in the sign. */
function BirdMark() {
  return (
    <g className="bird" aria-hidden="true">
      <ellipse cx="-0.25" cy="-5.75" rx="1.65" ry="1.05" />
      <circle cx="1.05" cy="-7.05" r="0.78" />
      <polygon points="1.7,-7.35 2.55,-7.0 1.7,-6.75" />
      <polygon points="-1.6,-6.0 -2.55,-6.85 -2.35,-5.45" />
      <path className="wing" d="M-1.3,-6.0 Q-0.2,-6.9 0.9,-5.9" />
      <line x1="-0.3" y1="-4.75" x2="-0.45" y2="-3.7" /><line x1="0.35" y1="-4.75" x2="0.25" y2="-3.7" />
    </g>
  );
}
/** Round 160: " · Ta Prohm in 3 conversations or more": how far the unit's gate is, and the dungeon it stands in. */
export function gateLine(gate) {
  if (!gate?.dungeon) return '';
  return gate.hops > 0 ? ` · ${gate.dungeon.name} in ${gate.hops} ${gate.hops === 1 ? 'conversation' : 'conversations'} or more` : ` · ${gate.dungeon.name} is near`;
}
const WAY = Object.freeze({ path: 'a path', ford: 'a ford through water', pass: 'a steep pass', ferry: 'a ferry across the water', street: 'a street' }); // `street`: round 246
const percent = (value) => `${Math.round((value ?? 0) * 100)} %`;
const firstName = (character) => character?.name?.split(' ')[0] ?? 'them';

/** "A1 · unit 3 of 12 · Where you are from", or what stands in for it when the curriculum is finished. */
export function positionLine(curriculum) {
  if (!curriculum) return '';
  if (curriculum.complete || !curriculum.position) return 'The curriculum is finished: the road goes on as review';
  const units = curriculum.stages.flatMap((stage) => stage.units);
  const index = units.findIndex((unit) => unit.id === curriculum.position.unitId);
  return `${curriculum.position.cefr} · unit ${index + 1} of ${units.length} · ${curriculum.position.unitTitle}`;
}

// Round 146: the time of day and the weather of the road of `seed`, as the level shows them (the same clock and seed).
// Looked at again every few seconds.
export function useWeather(seed, now = () => Date.now()) {
  const [weather, setWeather] = useState(() => (seed === null || seed === undefined ? null : currentWeather(seed, now())));
  useEffect(() => {
    if (seed === null || seed === undefined) { setWeather(null); return undefined; }
    const look = () => setWeather(currentWeather(seed, now()));
    look();
    const timer = setInterval(look, 4000);
    const stop = onWeatherPin(look);
    return () => { clearInterval(timer); stop(); };
  }, [seed]);
  return weather;
}
const SKY_MARK = { clear: '☀', 'grey skies': '☁', 'light rain': '☂', 'heavy rain': '☂', 'a storm': '⚡' };
// Round 229: a conversation being written ahead, behind the hub, does not hold the player up.
const busyLoading = (state) => state.encounterLoading && !(state.roadAhead && !state.roadTalkWanted);

function WeatherLine({ seed }) {
  const weather = useWeather(seed);
  if (!weather) return null;
  const mark = weather.part === 'night' && weather.sky === 'clear' ? '☾' : SKY_MARK[weather.sky];
  return <p className="weather-line" aria-label={`The weather: ${weather.label}`}><span aria-hidden="true">{mark}</span> {weather.label}</p>;
}

function OfferLine({ offer }) {
  return (
    <span className="site-text">
      <strong><span className={`kind-tag kind-${offer.kind}`}>{KIND[offer.kind].label}</span> {offer.title}</strong>
      <small>{offer.character.name}, {offer.character.role}{offer.unitTitle ? ` · ${offer.unitTitle}` : ''}{offer.dungeon ? ` · in ${offer.dungeon.name}` : ''}</small>
    </span>
  );
}

// The way on after a conversation, or at a site where nobody waits. Round 249 (the owner): the road is always on rails.
// Continue takes the pacing's choice; the second button opens the map, where any site ahead can be picked and walked
// to (round 252: worded "Choose next destination from map", the owner's words).
export const MAP_CHOICE = 'Choose next destination from map';
function WayOn({ state }) {
  const { road } = state;
  const next = road.frontier.find((site) => site.id === road.rails) ?? null;
  const busy = state.roadTravelling || busyLoading(state) || state.isLoading;
  // Round 213 (issue #23): a change of level has pulled the land. The way on leads to the map first, where it is seen.
  if (road.event) return <button type="button" className="primary-button big-button" onClick={state.playRoadEvent} disabled={busy || state.roadEventLoading}>{state.roadEventLoading ? 'One moment…' : 'Continue'}</button>;
  if (!road.frontier.length) return <p>The road ends here, which it is not supposed to do.</p>;
  // Round 259 (the owner): a gate into a legacy dungeon is entered from the map only, never by Continue; the way on
  // says where it stands. (Its next parts, once inside the dungeon, are Continue's as before.)
  const gate = road.frontier.find((site) => site.offer.dungeon && site.offer.dungeon.id !== road.here?.dungeon?.id) ?? null;
  const onwards = next && next !== gate;
  const seeMap = <button type="button" className={onwards ? 'secondary-button' : 'primary-button big-button'} onClick={() => state.openRoadPanel('map')} disabled={busy}>{MAP_CHOICE}</button>;
  const gateLine = gate ? <p className="next-line gate-line">The gate into <strong>{gate.offer.dungeon.name}</strong> stands beyond {gate.name}. Choose it on the map when you are ready.</p> : null;
  if (!onwards) return <>{gateLine}{seeMap}</>;
  return (
    <>
      {gateLine}
      <p className="next-line">Next: <strong>{next.offer.title}</strong> ({KIND[next.offer.kind].what.toLowerCase()}) with {next.offer.character.name}, {next.offer.character.role}, {next.offer.dungeon ? (next.offer.dungeon.id === road.here?.dungeon?.id ? `at ${next.offer.dungeon.siteName}` : `in ${next.offer.dungeon.name}, beyond ${next.name}`) : `at ${next.name}`}.</p>
      <div className="button-row way-on">
        {/* Round 160: the next site is a legacy dungeon's node: the way on enters the dungeon. */}
        <button type="button" className="primary-button big-button" onClick={state.roadContinue} disabled={busy}>{state.roadTravelling ? 'Setting off…' : next.offer.dungeon && next.offer.dungeon.id !== road.here?.dungeon?.id ? `Enter ${next.offer.dungeon.name}` : 'Continue'}</button>
        {seeMap}
      </div>
    </>
  );
}

/** The player stands at a site with no conversation open. */
// Round 180: the opening message. The camera has come down to the start of the journey and the first character
// stands there behind it; the arrival's card waits until it is closed. Round 224 (the owner): condensed, with one
// line on how a conversation goes, in the game's language.
export function WelcomeCard({ onClose, language }) {
  const target = language?.name ?? 'the language';
  return (
    <div className="welcome-backdrop">
      <section className="card welcome-card" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <p className="eyebrow">Before you set out</p>
        <h2 id="welcome-title">In the beginning was the Word</h2>
        <p>A language is learned best by living in it, so here you learn it by talking to the people of this world.</p>
        <p className="welcome-how">They will speak with you. Answer in as much {target} as you can; where a word escapes you, use English. You will be shown your answer in {target}, since you are still learning.</p>
        <p className="welcome-teaser">Listen closely: lately the words here mean more than they should, and something is pulling at the seams from your side.</p>
        <button type="button" className="primary-button big-button" onClick={onClose} autoFocus>Set out</button>
      </section>
    </div>
  );
}

export function HubCard({ state }) {
  const { road, curriculum, roadLoading, roadError, encounterLoading } = state;
  // Round 229: the conversation is started as soon as the hub is up. Round 233: and again once whatever held it back
  // has passed (on a reopened app the title has the road already, and the hub is up while it is read again).
  useEffect(() => { if (road?.current) state.roadPrepare?.(); }, [road?.at, road?.current?.id, state.roadPhase, roadLoading, state.learnerId, state.connection, encounterLoading, state.isLoading, state.roadTravelling]);
  if (!road) {
    return (
      <section className="card road-card" aria-label={ROAD_NAME}>
        <p className="eyebrow">{ROAD_NAME}</p>
        <h2>{roadLoading ? 'Finding the road…' : 'The road is not here'}</h2>
        {roadError && <div className="problem" role="alert"><p>{roadError}</p><button type="button" className="secondary-button" onClick={state.openSettings}>Open Settings</button></div>}
        <div className="button-row"><button type="button" className="text-button" onClick={state.toTitle}>Back to the title</button></div>
      </section>
    );
  }
  const waiting = road.current;
  // Round 229: the conversation starts being written as soon as the hub is up (roadPrepare); one started so, still
  // being written or waiting behind the hub, reads "Talk to"; pressed before it is written, it says it is coming.
  const ahead = state.roadAhead && !state.roadTalkWanted;
  const ready = state.roadReady === road.at;
  const held = state.encounter?.state === 'ongoing' && state.encounter.road?.node === road.at && !ready;
  const name = firstName(waiting?.character);
  const loading = encounterLoading && !ahead;
  const talkLabel = loading ? `${name} is getting ready to talk…` : held ? 'Back to the conversation' : `Talk to ${name}`;
  return (
    <section className="card road-card" aria-label={road.here.name}>
      <p className="eyebrow">{positionLine(curriculum)}</p>
      {/* Round 160: in a legacy dungeon the place is the dungeon's; on the road it has its biome beside its name. */}
      <h2>{road.here.dungeon ? `${road.here.dungeon.name}: ${road.here.dungeon.siteName}` : road.here.name}</h2>
      {/* Round 246: at a crossing of a village or a town, the settlement comes first: "Village of Nether Wattle · Jungle". */}
      {!road.here.dungeon && (road.here.biomeName || road.here.town) && <p className="biome-line">{[townLine(road.here.town), road.here.biomeName].filter(Boolean).join(' · ')}{gateLine(road.gate)}</p>}
      {!road.here.dungeon && <WeatherLine seed={road.seed} />}
      {/* Round 156: what the narrator said of the arrival here. */}
      <Narration narration={road.narration} />
      <GuideNote note={state.guideNote} onOpen={state.openGuidebook} />
      {waiting ? (
        <>
          <p className="who"><strong>{waiting.character.name}</strong>, {waiting.character.role}</p>
          <p className="description">{waiting.character.description}</p>
          <p className="what"><span className={`kind-tag kind-${waiting.kind}`}>{KIND[waiting.kind]?.label ?? waiting.kind}</span> {waiting.title}{waiting.unitTitle && waiting.kind !== 'void' && waiting.kind !== 'boids' && <small> · {waiting.unitTitle}</small>}</p>
          <button type="button" className="primary-button big-button" onClick={() => state.roadTalk()} disabled={loading || state.roadTravelling}>{talkLabel}</button>
        </>
      ) : (
        <>
          <p className="narrative">Nobody waits here now. Whoever stood here went down into the ground, and the ground has closed over.</p>
          <WayOn state={state} />
        </>
      )}
      {roadError && <p className="problem" role="alert">{roadError}</p>}
      {/* Round 175: the map, the curriculum and the ways out are in the top bar and its menu, as everywhere. */}
    </section>
  );
}

// Round 216: while the meditation or Space Invaders is played over the walk (RoadBreath, DungeonScreen.jsx), nothing
// is written or read. Round 234 (the owner): with nothing played over it (Word Pop, the default since round 231, or
// Nothing), the walk is told again as in round 166: the narrator's passage stays until the character is ready to
// talk, and what the game is doing ("On the way to…", "… is getting ready to talk…") is its last sentence.
export function RoadCaption({ state }) {
  const { road, roadArrived, encounterLoading, roadError, roadBreathing } = state;
  const told = !roadBreathing && !roadError;
  useReadPassage(told ? road?.narration : null, road?.at, { on: told && narratorOn(state.display), tag: state.language?.tag }); // round 196
  if (roadError) return <section className="caption caption-problem" role="alert"><span>{roadError}</span></section>;
  if (roadBreathing) return null;
  const text = roadArrived && encounterLoading ? `${firstName(road?.current?.character)} is getting ready to talk…` : road?.here?.dungeon ? `Entering ${road.here.dungeon.name}…` : `On the way to ${road?.here?.name ?? 'the next site'}…`;
  return <section className="caption" role="status">{hasNarration(road?.narration) ? <Narration narration={road.narration} after={text} /> : <span>{text}</span>}</section>;
}

/**
 * Round 256: what is written over the finale. In flight, the follower's two lines (in the language, its English under
 * it), each while the camera holds for it; as the road comes out of the dark, the narrator's passage (read aloud with
 * the narrator on); after the last words of the game, the end card, which answers the welcome card's "In the beginning
 * was the Word" and leads back to the road.
 */
export function FinaleCaption({ state }) {
  const { road, roadFinale, roadFinaleLine } = state;
  const finale = road?.finale ?? null;
  const told = roadFinale === 'flight' && roadFinaleLine === 'road' ? finale?.narration ?? null : null;
  useReadPassage(told, 'finale_road', { on: Boolean(told) && narratorOn(state.display), tag: state.language?.tag });
  if (roadFinale === 'ended') {
    return (
      <div className="welcome-backdrop finale-backdrop">
        <section className="card welcome-card finale-card" role="dialog" aria-modal="true" aria-labelledby="finale-title">
          <p className="eyebrow">The end of the road</p>
          <h2 id="finale-title">Returning is how the Way moves</h2>
          <p>You have finished what this road had to teach. You went far, and came back to where you began.</p>
          <p className="welcome-how">The road goes on, as roads do: old words, new people, and whatever grows in the dark. Walk it for as long as you like.</p>
          <button type="button" className="primary-button big-button" onClick={state.roadFinaleHome} autoFocus>Back to the road</button>
        </section>
      </div>
    );
  }
  if (roadFinale !== 'flight') return null;
  if (told) return <section className="caption finale-caption" role="status"><Narration narration={told} /></section>;
  const line = roadFinaleLine === 'back' || roadFinaleLine === 'began' ? finale?.[roadFinaleLine] : null;
  if (!line) return null;
  const name = road?.current?.character?.name ?? 'The follower';
  return (
    <section className="caption finale-caption finale-line" role="status">
      <p className="finale-words"><strong>{name}:</strong> <span lang={state.language?.tag} translate="no">{line.native}</span></p>
      <p className="finale-translation">{line.translation}</p>
    </section>
  );
}

/** Under a finished conversation: what it did to the curriculum, and the way on. */
export function RoadResolved({ state, encounter }) {
  const { road, roadResult: result } = state;
  const recorded = road && road.current === null; // the road has been read again after the last answer
  // Round 255: the follower that leads the player down, and back up, needs no way on: what follows comes by itself.
  if (result?.descent || result?.finale) return <p className="narrative">{encounter.resolvedMessage ?? `${encounter.character?.name ?? 'They'} waits.`}</p>;
  return (
    <>
      <p className="narrative">{encounter.resolvedMessage ?? `${encounter.character?.name ?? 'They'} lets you pass.`}</p>
      {result && result.kind !== 'void' && ( /* round 243: nothing is counted up after a follower of the void */
        <p className="road-result" role="status">
          {result.kind === 'checkpoint'
            ? (result.passed ? `Through the gate, with ${percent(result.score)}.` : `Not through the gate yet: ${percent(result.score)}, and it opens at ${percent(result.needed)}. A lesson again first, then another try with other questions.`)
            : result.kind === 'gate'
              ? (result.part < result.of ? `The gate, ${result.part} of ${result.of}: ${percent(result.score)} said cleanly. Further in, someone else is waiting.` : `Through the gate: all ${result.of} conversations, the last with ${percent(result.score)} said cleanly.`)
              : result.kind === 'egg' ? (result.line ?? 'Off the curriculum: nothing is marked.') // rounds 249, 253: the part's own line
              : `${KIND[result.kind].label}: ${percent(result.score)} said cleanly.`}
          {result.opened?.unitTitle && ` A new unit begins: ${result.opened.unitTitle}.`}
          {result.opened?.complete && ' That was the last unit of the curriculum. The road goes on as review.'}
        </p>
      )}
      {recorded ? <WayOn state={state} /> : <p className="next-line" role="status">Writing it down…</p>}
    </>
  );
}

/**
 * Rounds 249 and 253: the map's sign of a special character's part (`offer.mark`), its foot at (0, 0). Micromort
 * Mountain is a grey peak with snow and a pennant, and a glass of wine before it for the festival; Bambieshart a stooped
 * figure in brocade with a candle for a face, which wobbles, and the second time lies on its side, guttering; Celery
 * Man a little man in a silver suit with dark brown hair, dancing, and the second time fading in and out.
 */
export function EggMark({ mark }) {
  if (mark === 'mountain' || mark === 'festival') {
    return (
      <g className={`egg-mark egg-mountain${mark === 'festival' ? ' festival' : ''}`}>
        <polygon className="rock" points="-6,0 -2.2,-8 -0.8,-6.4 1.4,-11 6.2,0" />
        <polygon className="snow" points="-0.42,-7.2 1.4,-11 2.97,-7.4 2.1,-8.1 1.3,-7.3 0.5,-8" />
        <line className="pole" x1="1.4" y1="-11" x2="1.4" y2="-13.4" />
        <polygon className="pennant" points="1.4,-13.4 3.5,-12.8 1.4,-12.2" />
        {mark === 'festival' && (
          <g className="glass">
            <path className="bowl" d="M-4.6,-5.6 h3 l-0.35,1.9 a1.15,1.15 0 0 1 -2.3,0 Z" />
            <line className="glass-stem" x1="-3.1" y1="-2.6" x2="-3.1" y2="-0.9" />
            <line className="glass-foot" x1="-4" y1="-0.8" x2="-2.2" y2="-0.8" />
          </g>
        )}
      </g>
    );
  }
  if (mark === 'celery' || mark === 'celery-fading') {
    return (
      <g className={`egg-mark egg-celery${mark === 'celery-fading' ? ' fading' : ''}`}>
        <g className="dance">
          <line className="leg" x1="-0.8" y1="0" x2="-0.5" y2="-3.8" />
          <line className="leg" x1="0.9" y1="0" x2="0.5" y2="-3.8" />
          <rect className="suit" x="-1.7" y="-8.2" width="3.4" height="4.6" rx="0.5" />
          <path className="lapel" d="M-0.8,-8.2 L0,-6.4 L0.8,-8.2" />
          <line className="arm" x1="-1.6" y1="-7.6" x2="-3.4" y2="-10.2" />
          <line className="arm" x1="1.6" y1="-7.6" x2="3.2" y2="-6.2" />
          <circle className="face" cx="0" cy="-9.8" r="1.35" />
          <path className="hair" d="M-1.45,-10.1 C-1.5,-11.9 1.5,-11.9 1.45,-10.1 C0.9,-10.9 -0.4,-10.4 -1.45,-10.1 Z" />
        </g>
      </g>
    );
  }
  return (
    <g className={`egg-mark egg-wanderer${mark === 'wanderer-fallen' ? ' dying' : ''}`}>
      <g className="wobble">
        <line className="staff" x1="3" y1="0.2" x2="3.4" y2="-10.2" />
        <polygon className="coat" points="-2.6,0 -1.4,-6 1.4,-6 2.6,0" />
        <line className="band" x1="-2.3" y1="-1.2" x2="2.3" y2="-1.2" />
        <line className="band" x1="-1.8" y1="-4.1" x2="1.8" y2="-4.1" />
        <rect className="candle" x="-1.3" y="-9.6" width="2.6" height="3.8" rx="0.45" />
        <path className="drip" d="M0.5,-6.2 v1.5 a0.35,0.35 0 0 0 0.7,0 v-1.5 Z" />
        <circle className="eye" cx="-0.55" cy="-8.3" r="0.32" />
        <circle className="eye" cx="0.55" cy="-8.3" r="0.32" />
        <path className="flame" d="M0,-12.3 C0.95,-11 0.75,-9.9 0,-9.7 C-0.75,-9.9 -0.95,-11 0,-12.3 Z" />
      </g>
    </g>
  );
}

// A square lying on the ground as the map shows it: twice as wide as it is deep.
const MAP_TILE = (half) => `${-half},0 0,${-half * 0.58} ${half},0 0,${half * 0.58}`;

/**
 * The map: the landscape around the walk seen from far off and above at an angle (roadMap.js), so its hills and
 * lakes show, with the sites visited, the ways between them and each site ahead with what waits there. A tap picks
 * a site; "Walk here" goes.
 */
export function RoadMap({ state, onClose, closeLabel = 'Back to the road' }) {
  const { road } = state;
  // Round 213 (issue #23): the land with the pulls the player has watched.
  const land = useMemo(() => landOf(road.seed, road.pulled ?? [], road.spacing), [road.seed, road.pulled, road.spacing]); // `spacing`: round 255
  const { terrain, graph } = land;
  const canvasRef = useRef(null);
  const [picked, setPicked] = useState(road.rails ?? road.frontier[0]?.id ?? null);
  useEffect(() => { if (!road.frontier.some((site) => site.id === picked)) setPicked(road.rails ?? road.frontier[0]?.id ?? null); }, [road.frontier, road.rails, picked]);
  const sites = useMemo(() => {
    const point = (id) => graph.node(id);
    return { trail: road.trail.map(point).filter(Boolean), here: point(road.at), ahead: road.frontier.map((site) => point(site.id)) };
  }, [graph, road.trail, road.at, road.frontier]);
  // Round 161 (issue #9): "Show Journey so far". The whole walk, as the server keeps it, painted on the map; the frame
  // then holds all of it, from as far off as that takes. The walk is of this landscape (its seed) or it is not shown.
  const journey = state.journeyShown && state.journey?.seed === road.seed ? state.journey : null;
  const walked = useMemo(() => (journey ? journey.nodes.map((id) => graph.node(id)).filter(Boolean) : null), [journey, graph]);
  // The frame holds the last sites of the trail and every site ahead; the rest of the trail shows where it falls.
  const view = useMemo(() => (walked?.length
    ? createMapView([...walked, sites.here].filter(Boolean), { farthest: ROAD_MAP.journey })
    : createMapView([...sites.trail.slice(-ROAD_MAP.recent), ...sites.ahead, sites.here].filter(Boolean))), [sites, walked]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext?.('2d');
    if (!context) return;
    const picture = renderMap(terrain, view);
    Object.assign(canvas, { width: picture.width, height: picture.height });
    const image = context.createImageData(picture.width, picture.height);
    image.data.set(picture.data);
    context.putImageData(image, 0, 0);
  }, [terrain, view]);
  const place = (node) => view.project(node.x, node.z, node.y);
  const at = (node) => { const [x, y] = place(node); return `translate(${x.toFixed(2)} ${y.toFixed(2)})`; };
  // A way lies on the ground: every point of it is drawn at its own height.
  const line = (a, b) => (graph.pathPoints(a, b) ?? [[graph.node(a).x, graph.node(a).z], [graph.node(b).x, graph.node(b).z]])
    .map(([x, z]) => view.project(x, z, terrain.surfaceAt(x, z)).map((value) => value.toFixed(2)).join(',')).join(' '); // round 243: on the water, or the abyss
  // Round 239: the fairy rings that came up after the pulls, five times a tree's height on the map, in the frame or
  // standing up into it; the farther drawn first.
  const rings = useMemo(() => {
    const tall = (MUSHROOM_PIXELS * view.width) / ROAD_MAP.columns;
    const paths = mushroomPaths(tall);
    const shown = land.mushrooms.map((item) => ({ item, at: view.project(item.x, item.z, terrain.surfaceAt(item.x, item.z)) }))
      .filter(({ at: [x, y] }) => x > -tall && x < view.width + tall && y > 0 && y < view.height + tall)
      .sort((a, b) => a.at[1] - b.at[1]);
    return { paths, shown };
  }, [land, terrain, view]);
  const cleared = new Set(road.cleared);
  const chosen = road.frontier.find((site) => site.id === picked) ?? null;
  const busy = state.roadTravelling || busyLoading(state) || state.isLoading || state.roadPhase === 'travel';
  const leaving = state.roadPhase === 'encounter' && state.encounter?.state === 'ongoing';
  return (
    <main className="road-map-panel" aria-label="The map of the road">
      <div className="panel-heading">
        <div><h2>The map</h2><p>{road.here.name} · {road.step} {road.step === 1 ? 'conversation' : 'conversations'} so far</p></div>
        <button type="button" className="secondary-button" onClick={onClose}>{closeLabel}</button>
      </div>
      <div className="road-map" style={{ aspectRatio: `${view.width} / ${view.height}` }}>
        <canvas ref={canvasRef} width={ROAD_MAP.columns} height={Math.round((ROAD_MAP.columns * view.height) / view.width)} aria-hidden="true" />
        <svg viewBox={`0 0 ${view.width} ${view.height}`} role="img" aria-label={`A map with ${road.frontier.length} ${road.frontier.length === 1 ? 'site' : 'sites'} ahead`}>
          {!walked && sites.trail.slice(1).map((site, index) => <polyline key={`t${index}${site.id}`} className="map-way walked" points={line(sites.trail[index].id, site.id)} />)}
          {!walked && road.frontier.map((site) => <polyline key={`f${site.id}`} className={`map-way ahead way-${site.way}`} points={line(site.from, site.id)} />)}
          {rings.shown.length > 0 && (
            <g className="map-mushrooms" aria-hidden="true">
              {rings.shown.map(({ item, at: [x, y] }) => (
                <g key={`${item.ring}:${item.id}`} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
                  <path className="stem" d={rings.paths.stem} /><path className="cap" d={rings.paths.cap} /><path className="gills" d={rings.paths.gills} />
                </g>
              ))}
            </g>
          )}
          {/* Round 161: the journey: one line through every site walked to, in order, and a mark where it began. */}
          {walked && walked.length > 1 && <polyline className="map-journey-edge" points={walked.map((node) => place(node).map((value) => value.toFixed(2)).join(',')).join(' ')} />}
          {walked && walked.length > 1 && <polyline className="map-journey" points={walked.map((node) => place(node).map((value) => value.toFixed(2)).join(',')).join(' ')} />}
          {walked && walked[0] && <g className="map-journey-start" transform={at(walked[0])}><circle r="1.5" /><title>Where the journey began</title></g>}
          {!walked && sites.trail.filter((site) => site.id !== road.at).map((site, index) => <polygon key={`s${index}${site.id}`} className={`map-site ${cleared.has(site.id) ? 'cleared' : 'visited'}`} points={MAP_TILE(1.5)} transform={at(site)} />)}
          {sites.here && <g className="map-here" transform={at(sites.here)}><polygon className="ring" points={MAP_TILE(4.2)} /><polygon points={MAP_TILE(2.3)} /><line y2="-5" /><rect x="-1.1" y="-7.2" width="2.2" height="2.2" /></g>}
          {!walked && road.frontier.map((site, index) => sites.ahead[index] && (
            <g key={site.id} className={`map-ahead kind-${site.offer.kind}${site.offer.dungeon ? ' dungeon' : ''}${site.id === picked ? ' picked' : ''}${site.recommended ? ' rails' : ''}`} transform={at(sites.ahead[index])}
              role="button" tabIndex="0" aria-label={`${site.offer.dungeon ? `${site.offer.dungeon.name}, beyond ${site.name}` : site.name}: ${KIND[site.offer.kind].label}, ${site.offer.title}`} aria-pressed={site.id === picked}
              onClick={() => setPicked(site.id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setPicked(site.id); } }}>
              <rect className="hit" x={site.offer.egg ? -6.4 : -4.4} y={site.offer.egg ? -13.8 : -10.4} width={site.offer.egg ? 12.8 : 8.8} height={site.offer.egg ? 15.4 : 12} />
              <ellipse className="foot" rx="2" ry="1.1" />
              {/* Rounds 249, 253: a special character has a sign of its own (EggMark). */}
              {site.offer.egg ? <EggMark mark={site.offer.mark} /> : <line className="stem" y2="-3.2" />}
              {/* Round 160: a legacy dungeon's node is a gate with a stepped top, not a sign. */}
              {site.offer.egg ? null : site.offer.dungeon
                ? <polygon className="sign" points="-3.6,-3.2 -3.6,-8.4 -2,-8.4 -2,-10 -0.9,-10 -0.9,-11.4 0.9,-11.4 0.9,-10 2,-10 2,-8.4 3.6,-8.4 3.6,-3.2 1.3,-3.2 1.3,-6.2 -1.3,-6.2 -1.3,-3.2" />
                : <rect className="sign" x="-2.9" y="-9" width="5.8" height="5.8" />}
              {!site.offer.dungeon && !site.offer.egg && (site.offer.kind === 'boids' ? <BirdMark /> : <text y="-4.7">{KIND[site.offer.kind].mark}</text>)}
            </g>
          ))}
        </svg>
      </div>
      {/* Round 161 (issue #9): the whole walk so far, painted on the map. */}
      <div className="button-row journey-row">
        <button type="button" className="secondary-button" aria-pressed={state.journeyShown === true} onClick={state.toggleJourney} disabled={state.journeyLoading}>
          {state.journeyShown ? 'Hide the journey' : 'Show Journey so far'}
        </button>
        {state.journeyShown && <small role="status">{journey ? `${journey.hops} ${journey.hops === 1 ? 'walk' : 'walks'} from where you began${journey.kept <= journey.hops ? ` (the last ${journey.kept - 1} are kept)` : ''}.` : 'Reading the journey…'}</small>}
      </div>
      {/* Round 163 (issue #13): a journey of a hundred walks, shown whole: the narrator remarks on it, and shows the
          one other line like it. */}
      {journey && state.journeyRemark && (
        <aside className="journey-remark" aria-label="The narrator, on your journey">
          <Narration narration={state.journeyRemark} />
          <OdysseyChart />
        </aside>
      )}
      <p className="map-legend"><small>
        {road.streamlined && <><span className="kind-tag kind-unit">U</span> a whole unit in one conversation (streamlined, in Settings) · </>}<span className="kind-tag kind-lesson">N</span> new words · <span className="kind-tag kind-review">R</span> review · <span className="kind-tag kind-repair">A</span> a lesson again · <span className="kind-tag kind-checkpoint">G</span> {road.streamlined ? 'the gate of the last three units, three conversations (the gate that ends a level, A1 or A2, is five, over all its units, in Angkor Wat)' : 'the unit\'s gate'}, which stands in an old place (the stepped gate on the map).{road.gate?.dungeon ? ` The next is ${road.gate.dungeon.name}${road.gate.hops > 0 ? `, in ${road.gate.hops} ${road.gate.hops === 1 ? 'conversation' : 'conversations'} or more` : ', and it is near'}.` : ''}{road.frontier.some((site) => site.offer.kind === 'boids') ? ' The bird is somebody watching the boids.' : ''} The ringed sign is the pacing's choice; the small tiles are where you have been, and the white post is where you stand. Heights are drawn taller than they are.
      </small></p>
      {chosen && !walked && (
        <section className="map-choice" aria-live="polite">
          <OfferLine offer={chosen.offer} />
          <p className="description">{chosen.offer.character.description}</p>
          <small className="way-why">{chosen.offer.dungeon ? `${chosen.offer.dungeon.name}, beyond ${chosen.name}` : chosen.name}, by {WAY[chosen.way] ?? 'a way'}{chosen.offer.why ? ` · ${chosen.offer.why}` : ''}</small>
          {/* Round 175: from a conversation under way too: it is left unfinished, as Leave leaves it. */}
          <button type="button" className="primary-button big-button" onClick={() => state.roadTravel(chosen.id)} disabled={busy || state.roadEventLoading}>{leaving ? 'Leave the conversation and walk here' : chosen.offer.dungeon ? `Enter ${chosen.offer.dungeon.name}` : 'Walk here'}</button>
          {leaving && <small className="way-why">{state.encounter.character?.name ?? 'They'} will not have let you pass; the conversation can be had again later.</small>}
        </section>
      )}
    </main>
  );
}

/** Where the player is in the curriculum: every stage, unit and lesson with its marks, and how the pacing sees them. */
export function CurriculumPanel({ state, onClose, closeLabel = 'Back to the road' }) {
  const { curriculum, road, savedAt } = state;
  if (!curriculum) return null;
  const { totals } = curriculum;
  return (
    <main className="curriculum-panel" aria-label="The curriculum">
      <div className="panel-heading">
        <div><h2>The curriculum</h2><p>{positionLine(curriculum)}</p></div>
        <button type="button" className="secondary-button" onClick={onClose}>{closeLabel}</button>
      </div>
      <p className="curriculum-totals">
        {totals.lessonsDone} of {totals.lessonsTotal} lessons · {totals.unitsDone} of {totals.unitsTotal} units · {road?.step ?? 0} conversations.
        {curriculum.successRate !== null && ` Lately ${percent(curriculum.successRate)} said cleanly; the pacing aims at about ${percent(curriculum.target)}: lower, and reviews come more often; higher, and they thin out.`}
      </p>
      <p className="saved-line"><small>{savedAt ? `Saved on the server and copied to this browser at ${new Date(savedAt).toLocaleTimeString()}.` : 'Saved on the server after every answer.'}</small></p>
      {curriculum.stages.map((stage) => (
        <section className="stage" key={stage.id}>
          <h3><span className="cefr">{stage.cefr}</span> {stage.name}</h3>
          <p className="can-do">{stage.canDo}</p>
          <ol className="units">
            {stage.units.map((unit) => (
              <li key={unit.id} className={`unit unit-${unit.state}`}>
                <div className="unit-head">
                  <strong>{unit.title}</strong>
                  <span className="unit-state">{unit.state === 'done' ? 'done' : unit.state === 'current' ? 'you are here' : 'locked'}</span>
                </div>
                <small className="can-do">{unit.canDo}</small>
                <small className="grammar">{unit.grammar}</small>
                <ul className="lessons">
                  {unit.lessons.map((lesson) => (
                    <li key={lesson.id} className={lesson.done ? 'done' : undefined}>
                      <span aria-hidden="true">{lesson.done ? '✓' : '·'}</span> {lesson.title}
                      {lesson.done > 0 && <small> {percent(lesson.best)}{lesson.done > 1 ? ` · ${lesson.done} times` : ''}</small>}
                    </li>
                  ))}
                  <li className={unit.checkpoint.passed ? 'done gate' : 'gate'}>
                    <span aria-hidden="true">{unit.checkpoint.passed ? '✓' : '▸'}</span> The gate
                    {unit.checkpoint.tries > 0 && <small> {percent(unit.checkpoint.best)}{unit.checkpoint.passed ? '' : ` · ${unit.checkpoint.tries} ${unit.checkpoint.tries === 1 ? 'try' : 'tries'}`}</small>}
                  </li>
                </ul>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {road?.log?.length > 0 && (
        <section className="stage journal">
          <h3>The journal</h3>
          <ol className="journal-list">
            {road.log.map((entry) => (
              <li key={entry.step}><span className={`kind-tag kind-${entry.kind}`}>{KIND[entry.kind]?.label ?? entry.kind}</span> {entry.title} <small>· {entry.character}, {entry.role}, at {entry.place} · {percent(entry.score)}</small></li>
            ))}
          </ol>
        </section>
      )}
      <div className="button-row">
        <button type="button" className="secondary-button" onClick={() => state.newRoad()} disabled={state.roadLoading || (state.encounter?.state === 'ongoing' && state.roadReady !== road.at)}>A new landscape (the curriculum is kept)</button>
      </div>
    </main>
  );
}

/** The top bar's chip on the road: the stage and how far through it. */
export function CurriculumChip({ state }) {
  const { curriculum } = state;
  if (!curriculum) return null;
  const { totals } = curriculum;
  return (
    <button type="button" className="secondary-button curriculum-chip" onClick={() => state.openRoadPanel('curriculum')} aria-label={`The curriculum: ${positionLine(curriculum)}`}>
      {curriculum.position?.cefr ?? '★'} <span className="due-badge">{totals.unitsDone}/{totals.unitsTotal}</span>
    </button>
  );
}
