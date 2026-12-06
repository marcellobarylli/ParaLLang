// Round 144: Journathan Returns on the server: the learner's place on the endless graph, what each site ahead offers,
// the conversation at the site they stand at, and what a finished conversation does to the curriculum. These are
// methods of LearningService (learning-service.js assigns them to its prototype); they live here so that the road
// can be read in one place.
//
// The save holds, under `road`:
//
//   seed      the landscape's seed (each learner has their own)
//   step      conversations finished on the road
//   at        the site the learner stands at ("i,j")
//   trail     the sites visited, oldest first, the last ROAD.trail of them; an older site falls out of the trail
//             and is wilderness again
//   cleared   the sites whose conversation was finished, in the order they were finished: the learner's own
//             country, which the frontier borders and a pull lowers (round 215: the last ROAD.walk of them; 300 before)
//   current   the conversation waiting at `at`: { node, step, activity }, or null once it is finished
//   progress  the curriculum's marks (pacing.js)
//   log       the last ROAD.log conversations, newest first, for the journal
//   narration the id of the narrator's passage for the last arrival (round 156), or null
//   walk      every site walked to, in order, the start first (round 161): the whole journey, as node ids alone,
//             since the graph is the same graph every time it is read. The last ROAD.walk of them; `hops` counts
//             every walk made, also those that have fallen out of the list
//   dungeon   the id of the legacy dungeon the learner stands in (round 160: a unit's gate is in one), or null
//   dungeonSite  (round 185) the site of that dungeon the learner stands at, or null for its start
//   ruins     (round 259) the legacy dungeons whose gate the learner has passed, first time only: [{ dungeon, node,
//             step }] (`node` the road's site of the gate's last conversation). The road's view shows Ta Prohm near it
//   streamlined  (round 173) false when the learner switched streamlined mode off; absent or true, it is on: each
//             unit is one conversation, finishing it completes the unit, and every site offers the next unit
//   pulled    (round 213, issue #23) the pulls, oldest first: [{ step, depth, sites, from, to }]. At each change of
//             stage (round 243: `from` 'A1.1' `to` 'A1.2', and so on; round 213 had it at a change of level, 'A1' to
//             'A2') the sites finished since the pull before sink `depth` metres, and those of the earlier pulls sink
//             again (pulls.js). The land's heights follow; the graph does not move
//   pullsSeen how many of the pulls the learner has watched happen (the world event on the map). The land they are
//             shown is pulled only by those; the next one is the road's `event` until it is seen
//
// Round 243: once a pull is seen, a follower of the void comes up out of the ground where the learner stands
// (seeRoadEvent): `current` becomes a conversation of kind 'void' at `at`, { kind, pull, picks }, a review's objectives
// asked for by an authored figure who speaks of what is under the world (content/world/void.yaml). It is put there
// every time and is never one of the pacing's choices.
//
// Round 245: the follower of the boids, a birdwatcher (content/world/boids.yaml). At each hop, by a chance of 0.1, he
// takes an ordinary site of the frontier (not the rails' and not a gate's): its offer becomes { kind: 'boids', meeting:
// 1 }. Finishing that conversation keeps `boidwatcher: { met }` in the road (`met`: the hops then), and he takes no
// site by chance again; exactly 10 hops after it (the hop that makes `hops` met + 10) he waits at whichever site is
// walked to: every site of the frontier offers his second meeting for that one hop. Then never again.
//
// Rules: the learner may walk to any site next to a site whose conversation they finished that is not itself one
// of those (the frontier; round 143's rule that everything out of the fog is reachable from anywhere, and round
// 215's that only a finished conversation opens ways on: frontierOf). The pacing's recommended conversation waits at
// the "rails" site, the others at the rest of the frontier, so the map is a choice between kinds of conversation and
// "on rails" is the pacing's own order.

import { randomInt } from 'node:crypto';
import { AppError, conflictError, validationError } from '../errors.js';
import { isDue, levelFor } from '../language-engine.js';
import { assertLearnerId } from '../learning-storage.js';
import { BIOMES, hash, createTerrain } from './terrain.js';
import { GRAPH, graphFor, parseNodeId, spacingOf } from './graph.js';
import { placeName } from './characters.js';
import { ROAD_PLACE, buildRoadDefinition, describeActivity, isDescent, isFinale, isLed, legacyDungeonFor, legacyGateFor, objectivesOf } from './encounters.js';
import { entriesFor, selectPassage } from '../narration.js';
import { PACING, composeCheckpoint, composeGatePart, composeLevelGatePart, composeReview, composeUnit, emptyProgress, finished, jumpProgress, nextGate, overview, plan, position, record, scoreOf, stageAt, stageLabel, stageRose, streamlineProgress } from './pacing.js';
import { PULL, pullKey, withPulls } from './pulls.js';
import { eggDefinition, eggDungeon, eggFinished, eggPart, eggSites, eggSpot, eggsOf, isMountain, settleEggs } from './eggs.js';

// Round 256: what the last stitching is said to lead to: the level after the curriculum's last.
export const FINALE_LEVEL = 'B2';
export const ROAD = Object.freeze({ ...ROAD_PLACE, trail: 300, frontierFrom: 40, log: 30, shownTrail: 80, definitions: 200, walk: 20000, finaleWalk: 4000, pulls: 12, through: 8 });

// Round 213: the pulls of a road, and how many of them the learner has watched.
const pulledOf = (road) => (Array.isArray(road?.pulled) ? road.pulled : []);
const pullsSeenOf = (road) => Math.min(pulledOf(road).length, Math.max(0, Number.isSafeInteger(road?.pullsSeen) ? road.pullsSeen : 0));
const pullView = ({ step, depth, sites, from = null, to = null, finale = false }) => ({ step, depth, sites: [...sites], from, to, ...(finale ? { finale: true } : {}) }); // `finale`: round 256
/**
 * Round 213: the pull that a change of level makes of a road. Round 215: of the sites whose conversation was
 * finished (`cleared`) that no earlier pull named, in the order they were finished; a site only walked to is not
 * pulled. (The earlier ones sink again with it: pulls.js counts a site's pulls from its own on.)
 */
export function nextPull(road, { step, from, to }) {
  const taken = new Set(pulledOf(road).flatMap((entry) => entry.sites));
  const sites = [];
  for (const id of road.cleared ?? []) if (!taken.has(id)) { taken.add(id); sites.push(id); }
  return { step, depth: PULL.depth, sites: sites.slice(-PULL.sites), from, to };
}

/** Round 255: whether a pull is the stitching from A2 to B1, after which the follower leads the player below. */
export const descentPull = (pull) => /^A2(\.|$)/.test(pull?.from ?? '') && /^B1(\.|$)/.test(pull?.to ?? '');
/** Round 256: whether a pull is the last stitching, made by the B2 test (the conversation that finishes the curriculum). */
export const finalePull = (pull) => pull?.finale === true;

/**
 * Round 255: objectives for a follower's review when composeReview finds none (no lesson marked done): one from each
 * of the last lessons before the learner's unit, so that a follower always comes. [] only for a curriculum with no
 * lesson before the learner at all.
 */
export function followerPicks(curriculum, progress) {
  const at = curriculum.units.findIndex((unit) => unit.id === position(curriculum, progress).unit?.id);
  const lessons = (at < 0 ? curriculum.units : curriculum.units.slice(0, Math.max(1, at))).flatMap((unit) => unit.lessons).filter((lesson) => lesson.objectives.length);
  return lessons.slice(-PACING.reviewObjectives).map((lesson) => [lesson.id, lesson.objectives[0].id]);
}

/** Round 255: a surface conversation's lines as the one under the ground is told them (the handoff), newest last. */
export function handoffOf(session, speaker) {
  const lines = (session.transcript ?? []).map((item) => (item.role === 'player'
    ? { speaker: 'player', line: String(item.text ?? '').slice(0, 400) }
    : { speaker, line: String(item.dialogue?.native ?? '').slice(0, 600), translation: String(item.dialogue?.translation ?? '').slice(0, 600) }));
  return { lines: lines.filter((line) => line.line).slice(-HANDOFF.lines) };
}
export const HANDOFF = Object.freeze({ lines: 24 });

// Round 245: the follower of the boids: his chance of taking a site at each hop, and the hops to his second meeting.
export const BOIDWATCHER = Object.freeze({ chance: 0.1, again: 10 });

/**
 * Round 245: where the follower of the boids waits among the sites of the frontier at this hop, and at which
 * meeting: { sites: [id...], meeting } or null. `offers` is offersFor's map (a gate's site is never his, nor the
 * rails' at the first meeting). Deterministic: the road's seed and its hops decide.
 */
export function boidwatcherOffer(road, frontier, rails, offers) {
  if (road.current?.activity?.kind === 'boids') return null; // he is here already
  const met = road.boidwatcher?.met;
  if (Number.isSafeInteger(met)) {
    // The walk that makes the hops met + 10 arrives at him, wherever it goes.
    return road.hops + 1 === met + BOIDWATCHER.again && frontier.length ? { sites: frontier.map((entry) => entry.id), meeting: 2 } : null;
  }
  if (hash(road.hops * 31 + 7, road.step * 13 + 5, road.seed + 4545) >= BOIDWATCHER.chance) return null;
  const ordinary = frontier.filter((entry) => entry.id !== rails && !['gate', 'checkpoint', 'egg'].includes(offers.get(entry.id)?.kind));
  if (!ordinary.length) return null;
  const pick = ordinary[Math.floor(hash(road.hops * 17 + 3, road.step * 29 + 11, road.seed + 4546) * ordinary.length)];
  return { sites: [pick.id], meeting: 1 };
}

const clone = (value) => structuredClone(value);
const graphOf = (seed, spacing = 1) => graphFor(seed, createTerrain, spacing); // round 255: a road's spacing (road.spacing)
// Round 255: what a road or a session keeps of its spacing: nothing at 1x (the players' land, as before the setting).
const spaced = (spacing) => (spacingOf(spacing) === 1 ? {} : { spacing: spacingOf(spacing) });
/** Round 175: a seed a client proposes for a new road, if it is one the server would have drawn itself (1 to 2^31 - 1). */
export const proposedSeed = (value) => {
  const seed = typeof value === 'string' && /^\d{1,10}$/.test(value) ? Number(value) : value;
  return Number.isInteger(seed) && seed >= 1 && seed <= 2 ** 31 - 1 ? seed : null;
};

/** Round 173: whether a road is in streamlined mode (on unless switched off). */
export const isStreamlined = (road) => road?.streamlined !== false;
const modeOf = (road) => ({ streamlined: isStreamlined(road) });

/** A road that has not been walked: the learner stands at the start with the first lesson waiting. */
export function freshRoad(seed, curriculum, streamlined = true, spacing = GRAPH.defaultSpacing) {
  const graph = graphOf(seed, spacing);
  const road = { seed, step: 0, at: graph.start, trail: [graph.start], cleared: [], current: null, progress: emptyProgress(), log: [], walk: [graph.start], hops: 0, streamlined, ...spaced(spacing) };
  const [first] = plan(curriculum, road.progress, 0, modeOf(road));
  road.current = first ? { node: graph.start, step: 0, activity: commit(curriculum, road.progress, 0, first, () => false) } : null;
  return road;
}

/**
 * Round 255: a road moved over to another spacing of its graph (the developer's setting), and the save's special
 * characters with it: { road, eggs }. Every site the road names (where the learner stands, the trail, the cleared
 * sites, the walk, the conversation waiting, the log, the pulls) becomes the site of the new graph nearest to it; two
 * that become one are kept once. The pulls are drawn again on the new sites, each site in the first pull that names
 * it. The curriculum, the steps and the pulls watched are untouched.
 */
export function respaceRoad(road, eggs, spacing) {
  const [before, after] = [graphOf(road.seed, road.spacing), graphOf(road.seed, spacing)];
  const moved = new Map();
  const move = (id) => {
    if (!moved.has(id)) { const node = before.node(id); moved.set(id, (node && after.nearest(node.x, node.z)?.id) ?? after.start); }
    return moved.get(id);
  };
  const lastOnce = (ids) => { const out = ids.map(move); return out.filter((id, n) => out.lastIndexOf(id) === n); };
  const walk = Array.isArray(road.walk) ? road.walk.map(move).filter((id, n, all) => n === 0 || all[n - 1] !== id) : undefined;
  const taken = new Set();
  const pulled = Array.isArray(road.pulled) ? road.pulled.map((entry) => ({ ...entry, sites: entry.sites.map(move).filter((id) => !taken.has(id) && taken.add(id)) })) : undefined;
  const { spacing: unused, ...rest } = road;
  const next = {
    ...rest, ...spaced(spacing), at: move(road.at), trail: lastOnce(road.trail), cleared: lastOnce(road.cleared),
    ...(walk ? { walk } : {}), ...(pulled ? { pulled } : {}),
    current: road.current ? { ...road.current, node: move(road.current.node) } : null,
    log: road.log.map((entry) => (entry.node ? { ...entry, node: move(entry.node) } : entry)),
    ...(Array.isArray(road.ruins) ? { ruins: road.ruins.map((ruin) => ({ ...ruin, node: move(ruin.node) })) } : {}), // round 259
  };
  if (!eggs) return { road: next, eggs };
  const movedEggs = Object.fromEntries(Object.entries(eggs).map(([id, state]) => [id, state?.node && state.seed === road.seed ? { ...state, node: move(state.node) } : state]));
  return { road: next, eggs: movedEggs };
}

/**
 * Round 173: a road as streamlined mode reads it. A unit that one finished conversation covered is complete, and a
 * conversation waiting here that is not the next unit's is replaced by it. Deterministic (a unit conversation needs
 * no clock), so the session started from it and the finish that records it agree. A road not streamlined is unchanged.
 */
export function streamline(curriculum, road) {
  if (!isStreamlined(road)) return road;
  const progress = streamlineProgress(curriculum, road.progress, road.step);
  let { current } = road;
  if (current && !['void', 'boids', 'egg'].includes(current.activity.kind)) { // round 243: the follower's conversation is nobody's to replace; round 245: nor the boidwatcher's; round 249: nor an easter egg's
    const [first] = plan(curriculum, progress, road.step, { streamlined: true });
    const same = current.activity.kind === first?.kind && (first.kind === 'gate'
      ? current.activity.gateId === first.gateId && current.activity.part === first.part
      : current.activity.unitId === first.unitId);
    if (first?.kind === 'unit' && !same) current = { ...current, activity: commit(curriculum, progress, road.step, first, () => false) };
    // Round 185: a gate is played in its dungeon, so a conversation waiting out here gives way to the walk there.
    if (first?.kind === 'gate' && !same) current = null;
  }
  return progress === road.progress && current === road.current ? road : { ...road, progress, current };
}

// An activity as it is fixed when the learner arrives: a review and a checkpoint get their objectives then.
function commit(curriculum, progress, step, activity, isDueObjective) {
  const { why, ...kept } = activity;
  if (activity.kind === 'review' || activity.kind === 'boids') return { ...kept, picks: composeReview(curriculum, progress, step, isDueObjective) }; // round 245: the boidwatcher's too
  if (activity.kind === 'checkpoint') return { ...kept, picks: composeCheckpoint(curriculum, progress, activity.unitId) };
  if (activity.kind === 'unit') return { ...kept, picks: composeUnit(curriculum, activity.unitId) };
  if (activity.kind === 'gate') return { ...kept, picks: activity.partUnitIds ? composeLevelGatePart(curriculum, activity.partUnitIds) : composeGatePart(curriculum, activity.unitId) }; // rounds 185, 243
  return kept;
}

/**
 * The sites the learner may walk to, nearest first: [{ id, from }], `from` being the site of their own country each
 * is joined to.
 *
 * Round 215: the learner's country is the sites whose conversation they finished (`cleared`). Only those open ways
 * on: a site walked to and left with its conversation unfinished opens nothing, and stays a site of the frontier,
 * to come back to. So a walk to a new site and away again changes nothing but where the learner stands. The site
 * they stand at counts too when nobody waits there (a road just made whose first conversation is a gate's, a
 * developer's jump), or they could never set out.
 */
export function frontierOf(graph, road, { sunk = null } = {}) {
  const own = new Set(road.cleared);
  if (!road.current) own.add(road.at);
  const collectAll = (under) => {
    const seen = new Set();
    const passed = new Set(); // sunk sites the frontier reached through
    const out = [];
    const collect = (sites) => {
      for (const start of sites) {
        // Round 247: a site the pulls have sunk is not walked to; the frontier reaches through it (and through the
        // sunk sites beyond it, ROAD.through of them deep) to the first sites that stand on dry ground.
        const queue = [[start, 0]];
        while (queue.length) {
          const [from, depth] = queue.shift();
          for (const id of graph.neighbours(from)) {
            if (own.has(id) || id === road.at || seen.has(id) || passed.has(id)) continue;
            if (under && under(id)) {
              passed.add(id);
              if (depth < ROAD.through) queue.push([id, depth + 1]);
              continue;
            }
            seen.add(id);
            out.push({ id, from });
          }
        }
      }
    };
    const recent = road.cleared.slice(-ROAD.frontierFrom).reverse().filter((id) => id !== road.at);
    collect([...(own.has(road.at) ? [road.at] : []), ...recent]);
    // A walk can box itself in: every site near the learner already theirs. Then all of their country is searched. It
    // always has a site ahead: its site furthest north-east keeps a forced way further north or east.
    if (!out.length) collect([...road.cleared].reverse());
    return out;
  };
  const dry = collectAll(sunk);
  // Should everything within reach be sunk, the sunk sites are the way on after all: a walk is never boxed in.
  return dry.length || !sunk ? dry : collectAll(null);
}

// Round 247: the land of a road with the pulls its learner has watched, kept for a while by seed and pulls (a pull's
// field is solved once): what the frontier asks whether a site is sunk.
const pulledLands = new Map();
function seenLand(road) {
  const pulled = pulledOf(road).slice(0, pullsSeenOf(road));
  if (!pulled.length) return null;
  const key = `${road.seed}@${spacingOf(road.spacing)}#${pullKey(pulled)}`;
  if (!pulledLands.has(key)) {
    if (pulledLands.size >= 24) pulledLands.delete(pulledLands.keys().next().value);
    const graph = graphOf(road.seed, road.spacing);
    pulledLands.set(key, withPulls(graph.terrain, graph, pulled));
  }
  return pulledLands.get(key);
}
/**
 * Round 247: whether a site is sunk on the land the learner has been shown: its ground under the sea there
 * (`drowned`), or in the abyss. Null for a road with no pull watched (nothing is sunk). A sunk site is not walked to.
 */
export function sunkOn(road) {
  const land = seenLand(road);
  if (!land) return null;
  return (id) => { const node = land.graph.node(id); return Boolean(node && (node.drowned || node.abyss)); };
}

/**
 * Round 259: the one site ahead where a legacy dungeon's gate stands: a site not walked to before (not on the trail
 * nor the journey), outside the villages and towns, off the mountains and the chasm plateaus. Should none be all of
 * those, the conditions give way from the last: first the plateaus and mountains, then the walking, then the villages.
 * A hashed pick among those left, fixed while the learner stands where they are.
 */
export function gateSiteOf(graph, road, sites) {
  const walked = new Set([...(road.walk ?? []), ...(road.trail ?? []), ...(road.cleared ?? []), road.at]);
  const node = (id) => graph.node(id) ?? {};
  const tests = [
    (id) => !node(id).town,
    (id) => !walked.has(id),
    (id) => !isMountain(node(id)) && !node(id).plateau,
  ];
  for (let keep = tests.length; keep >= 0; keep -= 1) {
    const left = sites.filter(({ id }) => tests.slice(0, keep).every((test) => test(id)));
    if (!left.length) continue;
    return left
      .map(({ id }) => { const [ni, nj] = parseNodeId(id); return { id, order: hash(ni * 13 + road.step, nj * 5 - road.step, road.seed + 919) }; })
      .sort((a, b) => a.order - b.order)[0].id;
  }
  return sites[0]?.id ?? null;
}

/**
 * What waits at each site of the frontier, and which site the rails take: { rails, offers: Map(id -> activity) }.
 * The rails site is a hashed pick among the sites next to the learner (a random walk that the seed fixes), or the
 * nearest frontier site when the learner stands at a dead end. It holds the pacing's first choice (round 259: a gate's
 * at the one site gateSiteOf picks).
 */
export function offersFor(graph, road, curriculum, { boidwatcher = false, eggs = new Map() } = {}) {
  const frontier = frontierOf(graph, road, { sunk: sunkOn(road) }); // round 247: no walk into sunk country
  // Round 249: a site ahead where a special character stands (eggs.js) offers its part, and is never the rails' site;
  // round 253: but a `lead` part (the festival after Eduardo) is: Continue goes there.
  const egged = new Map(frontier.filter((entry) => eggs.has(entry.id)).map((entry) => [entry.id, eggs.get(entry.id)]));
  const lead = [...egged].find(([, activity]) => activity.lead)?.[0] ?? null;
  const plain = frontier.filter((entry) => !egged.has(entry.id));
  const options = plan(curriculum, road.progress, road.step, modeOf(road));
  if (!plain.length || !options.length) return { frontier, rails: lead, offers: egged };
  const [i, j] = parseNodeId(road.at);
  const next = plain.filter((entry) => entry.from === road.at);
  const pickRails = (among) => among
    .map((entry) => { const [ni, nj] = parseNodeId(entry.id); return { entry, order: hash(ni * 7 + i + road.step, nj * 11 - j - road.step, road.seed + 777) }; })
    .sort((a, b) => a.order - b.order)[0]?.entry.id ?? null;
  // Round 160: a unit's gate stands in a legacy dungeon, and a dungeon is one place: the gate is offered at one site.
  // Round 259 (the owner): one site of the sites ahead not walked to before, outside the villages and towns, off the
  // mountains and the chasm plateaus (gateSiteOf); the player in the gate's dungeon already finds its next part on the
  // rails' site, as before. The rails take the gate when it is the pacing's first choice, but the web's way on never
  // enters a gate by Continue: it is chosen on the map (Road.jsx WayOn). The other sites offer the pacing's other
  // choices; when the gate is all there is (streamlined), a review.
  const gate = options.find((option) => option.kind === 'checkpoint' || option.kind === 'gate') ?? null;
  const rest = options.filter((option) => option !== gate);
  if (gate && !rest.length && composeReview(curriculum, road.progress, road.step).length) rest.push({ kind: 'review', why: 'Earlier words, mixed, while the gate waits.' });
  const offers = new Map();
  let rails;
  if (gate && rest.length) {
    const gateSite = road.dungeon ? pickRails(next.length ? next : plain.slice(0, 1)) : gateSiteOf(graph, road, plain);
    offers.set(gateSite, gate);
    const others = plain.filter((entry) => entry.id !== gateSite);
    rails = options[0] === gate || !others.length ? gateSite : pickRails(others.filter((entry) => entry.from === road.at).length ? others.filter((entry) => entry.from === road.at) : others.slice(0, 1));
    let turn = 0;
    for (const { id } of others) offers.set(id, id === rails ? options[0] : rest[turn++ % rest.length]);
  } else {
    rails = pickRails(next.length ? next : plain.slice(0, 1));
    offers.set(rails, options[0]);
    let turn = 0;
    for (const { id } of plain) if (id !== rails) offers.set(id, options[++turn % options.length]);
  }
  for (const [id, egg] of egged) offers.set(id, egg);
  // Round 249: his first coming takes no egg's site; his second takes every site ahead, an egg's too (it waits a walk),
  // but for a lead part's, which the rails go to.
  // Round 245: the follower of the boids, when the pack has him and there is something to review with him.
  const boids = boidwatcher && composeReview(curriculum, road.progress, road.step).length ? boidwatcherOffer(road, frontier, rails, offers) : null;
  for (const id of boids?.sites ?? []) if (id !== lead) offers.set(id, { kind: 'boids', meeting: boids.meeting, why: boids.meeting === 1 ? 'Somebody is looking at the sky.' : 'He said he would be here.' });
  return { frontier, rails: lead ?? rails, offers };
}

/**
 * Round 145: what a save says of its learner in a few lines, for the top of the file written to GitHub
 * (github-saves.js): the level, the Spellbook's size, the dungeons' runs and, above all, where the learner is in the
 * curriculum. `line` is the one-line form (it is the commit's message).
 */
export function saveSummary(content, envelope) {
  const xp = envelope.progression?.xp ?? 0;
  const cards = Object.keys(envelope.spellbook?.words ?? {}).length + Object.keys(envelope.spellbook?.phrases ?? {}).length;
  const base = {
    level: levelFor(xp), xp, spellbookCards: cards,
    dungeons: Object.fromEntries(Object.entries(envelope.dungeons ?? {}).map(([id, run]) => [id, { run: run.run, cleared: run.cleared.length }])),
  };
  const road = envelope.road;
  const curriculum = road ? content.curriculum : null;
  if (!curriculum) return { line: `level ${base.level}, ${cards} Spellbook cards`, ...base, curriculum: null };
  const view = overview(curriculum, road.progress);
  const units = view.stages.flatMap((stage) => stage.units.map((unit) => ({
    id: unit.id, title: unit.title, cefr: stage.cefr, state: unit.state,
    lessonsDone: unit.lessons.filter((lesson) => lesson.done > 0).length, lessons: unit.lessons.length, gate: unit.checkpoint.passed,
  })));
  const number = view.position ? units.findIndex((unit) => unit.id === view.position.unitId) + 1 : null;
  const line = view.complete
    ? `curriculum finished (${units.length} units), ${road.step} conversations`
    : `${view.position.cefr}, unit ${number} of ${units.length} (${view.position.unitTitle}), ${view.totals.lessonsDone} of ${view.totals.lessonsTotal} lessons, ${road.step} conversations`;
  return {
    line, ...base,
    curriculum: {
      complete: view.complete, conversations: road.step,
      position: view.position ? { ...view.position, unitNumber: number, unitsTotal: units.length } : null,
      totals: view.totals, successRate: view.successRate, units,
    },
  };
}

export const roadMethods = {
  curriculum() {
    const { curriculum } = this.content;
    if (!curriculum) throw new AppError(`${ROAD.name} is not open in ${this.content.language.name} yet.`, { status: 404, code: 'NO_CURRICULUM' });
    return curriculum;
  },

  // The road of a save, made whole: a learner who never set foot on it gets a new one (not saved until they move or talk).
  roadOf(envelope) {
    const curriculum = this.curriculum();
    const stored = envelope.road;
    if (!stored) return freshRoad(this.roadSeed(), curriculum);
    return streamline(curriculum, this.wholeRoad(stored));
  },

  // A stored road made whole, before streamlined mode reads it.
  wholeRoad(stored) {
    const curriculum = this.curriculum();
    const graph = graphOf(stored.seed, stored.spacing);
    // Content may have changed under a save: a site that no longer exists, a lesson that was removed.
    const at = graph.node(stored.at) ? stored.at : graph.start;
    const road = { ...clone(stored), at, trail: stored.trail.includes(at) ? [...stored.trail] : [...stored.trail, at] };
    // Round 161: a road from before the walk was kept has its trail for one (the sites visited, each once, in order).
    if (!Array.isArray(road.walk)) road.walk = [...road.trail];
    if (road.walk.at(-1) !== at) road.walk = [...road.walk, at];
    if (!Number.isSafeInteger(road.hops)) road.hops = road.walk.length - 1;
    if (road.current && (road.current.node !== at || (road.current.activity.kind !== 'egg' && !objectivesOf(curriculum, road.current.activity).length))) road.current = null; // round 249: an egg's objectives are its encounter's
    // Round 255: a follower waiting from before this round, after the stitching from A2 to B1, is the descent's.
    const waiting = road.current?.activity;
    if (waiting?.kind === 'void' && !waiting.part && waiting.descent !== true && descentPull(pulledOf(road)[(waiting.pull ?? 0) - 1])) road.current = { ...road.current, activity: { ...waiting, descent: true } };
    return road;
  },

  isDueObjective(envelope) {
    const now = this.clock();
    return (objective) => objective.target_vocabulary_ids.some((id) => {
      const item = this.findItem(envelope, id);
      return Boolean(item) && this.isCurrent(item) && isDue(item.schedule, now);
    });
  },

  roadDefinition(session) {
    this.roadDefinitions ??= new Map();
    const key = JSON.stringify(session);
    let definition = this.roadDefinitions.get(key);
    if (!definition && session.activity.kind === 'egg') {
      // Round 249: a special character's conversation is an authored encounter, set on the road (eggs.js).
      definition = eggDefinition(this.content, { activity: session.activity, seed: session.seed, siteName: placeName(session.seed, graphOf(session.seed, session.spacing).node(session.node)), roadName: ROAD.name });
      this.roadDefinitions.set(key, definition);
    }
    if (!definition) {
      const curriculum = this.curriculum();
      definition = buildRoadDefinition({
        curriculum, language: this.content.language, seed: session.seed, node: graphOf(session.seed, session.spacing).node(session.node),
        step: session.step, activity: session.activity, currentUnitId: session.unitId,
        knowledge: this.content.knowledge, // round 155
        followerLines: this.content.followerLines, // round 255
        dungeons: this.content.dungeons, // round 160
        followers: this.content.followers, // round 243
        boidwatcher: this.content.boidwatcher, // round 245
      });
      this.roadDefinitions.set(key, definition);
      if (this.roadDefinitions.size > ROAD.definitions) this.roadDefinitions.delete(this.roadDefinitions.keys().next().value);
    }
    return definition;
  },

  // What a session of the conversation waiting at the learner's site holds (plain data: sessions are cloned).
  roadSession(road, curriculum) {
    return { seed: road.seed, ...spaced(road.spacing), node: road.current.node, step: road.current.step, activity: road.current.activity, unitId: position(curriculum, road.progress).unit?.id ?? null }; // `spacing`: round 255
  },

  // Round 249: the save's easter eggs (eggs.js), settled against the sites ahead of `road`: { eggs, sites }, `sites`
  // the egg activities by site. Pure, so a read shows what the next write keeps.
  roadEggs(envelope, road, graph = graphOf(road.seed, road.spacing), curriculum = this.curriculum()) {
    const before = eggsOf(envelope.eggs);
    const { frontier, rails } = offersFor(graph, road, curriculum, { boidwatcher: Boolean(this.content.boidwatcher), eggs: eggSites(before, road.seed) });
    const known = (part) => this.content.encounters.has(part.encounterId);
    const eggs = settleEggs(before, { seed: road.seed, at: road.at, frontier, rails, node: graph.node, known, step: road.step }); // `step`: round 259
    const sites = new Map([...eggSites(eggs, road.seed)].filter(([, activity]) => known(eggPart(activity).part)));
    return { eggs, sites };
  },

  // Round 249: what the map and the site card say of a special character's part, in the shape of a curriculum offer;
  // `mark` is its sign on the map (round 253).
  eggOffer(road, node, activity) {
    const { id, number, part } = eggPart(activity);
    const { character } = this.content.encounters.get(part.encounterId);
    const dungeon = eggDungeon(this.content.dungeons, activity);
    return {
      kind: 'egg', egg: id, part: number, mark: part.mark, title: part.title, unitId: null, unitTitle: null, cefr: null, why: null,
      dungeon: dungeon ? { id: dungeon.id, name: dungeon.name, siteName: dungeon.site.name } : null,
      // `look`: the figure the road draws for the character (the owner, 2026-12-01: Celery Man's own), else a stand-in.
      character: { name: character.name, role: character.species, description: part.appearance ?? character.appearance, hue: part.hue, look: part.look ?? null },
    };
  },

  // Round 256: the finale's lines and the journey, for the page (roadView's `finale`). `walk` is the journey's sites,
  // the start first, with no site twice in a row, at most ROAD.finaleWalk of them (evenly thinned, its ends kept).
  finaleView(road) {
    const lines = this.content.followerLines ?? {};
    const walk = road.walk.filter((id, n) => id !== road.walk[n - 1]);
    const most = ROAD.finaleWalk;
    // Codex critique 2, finding 8: the first two sites exact, so the broken road below is the first way walked.
    const thinned = walk.length <= most ? walk : [walk[0], ...Array.from({ length: most - 2 }, (unused, n) => walk[1 + Math.floor((n * (walk.length - 2)) / (most - 2))]), walk.at(-1)];
    return { back: lines.back ?? null, began: lines.began ?? null, narration: this.toldView('finale_road'), walk: thinned };
  },

  roadView(envelope, road = this.roadOf(envelope)) {
    const curriculum = this.curriculum();
    const graph = graphOf(road.seed, road.spacing);
    const currentUnitId = position(curriculum, road.progress).unit?.id ?? null;
    const site = (id) => { const node = graph.node(id); return { id, name: placeName(road.seed, node), cover: node.cover, biome: node.biome, biomeName: BIOMES[node.biome] ? `${node.plateau ? 'Chasm Plateau · ' : ''}${BIOMES[node.biome].name}` : null, at: [Math.round(node.x * 10) / 10, Math.round(node.z * 10) / 10],
      town: node.town ? { kind: node.town.kind, name: node.town.name } : null }; }; // `town`: round 246, a crossing of a village or a town
    const offer = (node, step, activity) => {
      if (activity.kind === 'egg') return this.eggOffer(road, node, activity); // round 249
      const { unit, stage, title, character, dungeon, prop } = describeActivity({ curriculum, seed: road.seed, node, step, activity, currentUnitId, dungeons: this.content.dungeons, followers: this.content.followers, boidwatcher: this.content.boidwatcher });
      return {
        kind: activity.kind, title, unitId: unit.id, unitTitle: unit.title, cefr: stage.cefr, why: activity.why ?? null,
        // Round 160: a gate stands in a legacy dungeon: walking to its site enters that dungeon.
        dungeon: dungeon ? { id: dungeon.id, name: dungeon.name, siteName: dungeon.site.name } : null,
        character: { name: character.name, role: character.species, description: character.appearance, hue: character.hue },
        ...(prop ? { prop } : {}), // the owner (2026-12-05): the thing the character stands beside (road/props.js)
        // Round 255: a follower's pull, and whether it is the descent's conversation and which of its two.
        ...(activity.kind === 'void' ? { pull: activity.pull ?? null, descent: isDescent(activity), finale: isFinale(activity), part: activity.part ?? null } : {}), // `finale`: round 256
      };
    };
    const { frontier, rails, offers } = offersFor(graph, road, curriculum, { boidwatcher: Boolean(this.content.boidwatcher), eggs: this.roadEggs(envelope, road, graph, curriculum).sites });
    return {
      road: {
        id: ROAD.id, name: ROAD.name, seed: road.seed, step: road.step, at: road.at,
        spacing: spacingOf(road.spacing), // round 255: the graph's spacing (a developer's setting; the client's land reads it)
        // Round 160: `here.dungeon` while the learner stands in a legacy dungeon (the site they walked to held a gate).
        here: { ...site(road.at), dungeon: this.standingIn(road) },
        // And how far the unit's gate is: the conversations it takes at least, and the dungeon it stands in.
        gate: this.gateAhead(curriculum, road),
        streamlined: isStreamlined(road), // round 173
        // Round 213 (issue #23): the pulls the learner has watched (the land shown is pulled by these), and the one
        // they have not: the world event the client plays on the map before the way on, then reports seen.
        pulled: pulledOf(road).slice(0, pullsSeenOf(road)).map(pullView),
        event: pullsSeenOf(road) < pulledOf(road).length ? { kind: 'pull', number: pullsSeenOf(road) + 1, pull: pullView(pulledOf(road)[pullsSeenOf(road)]) } : null,
        hops: road.hops, // round 161: how many walks the journey is; the walk itself is asked for apart (getRoadWalk)
        current: road.current ? offer(graph.node(road.current.node), road.current.step, road.current.activity) : null,
        // Round 256: while the finale's meeting is current, what the page plays after its "Follow me": the follower's
        // two lines in flight, the narrator's passage as the road is found, and the journey to fly back over.
        ...(isFinale(road.current?.activity) ? { finale: this.finaleView(road) } : {}),
        trail: road.trail.slice(-ROAD.shownTrail), cleared: road.cleared.slice(-ROAD.shownTrail),
        ruins: road.ruins ?? [], // round 259: the dungeons passed, each by the site of its gate
        narration: this.toldView(road.narration ?? null), // round 156: what the narrator said of the last arrival
        frontier: frontier.map(({ id, from }) => ({
          ...site(id), from, way: graph.edge(from, id).kind, recommended: id === rails,
          offer: offer(graph.node(id), road.step, offers.get(id)),
        })),
        rails,
        log: road.log,
      },
      curriculum: overview(curriculum, road.progress),
      progression: this.progression(envelope),
      guidebook: this.guidebookNote(envelope), // round 157
    };
  },

  // Round 175: `seed` is the landscape the title screen already shows a new player (it is drawn before the server
  // answers). It is taken only by the first look, which creates the road; a road that exists keeps its own.
  async getRoad(learnerId, { seed = null } = {}) {
    const envelope = await this.loadEnvelope(learnerId);
    if (envelope.road) return this.roadView(envelope);
    // The first look creates the road, so that the seed (and with it the landscape) is fixed from then on.
    return this.serialized(learnerId, async () => {
      const latest = await this.loadEnvelope(learnerId);
      if (latest.road) return this.roadView(latest);
      const staged = clone(latest);
      staged.road = this.setOut(staged, freshRoad(proposedSeed(seed) ?? this.roadSeed(), this.curriculum()));
      await this.storage.save(staged);
      return this.roadView(staged);
    });
  },

  // Round 160: the legacy dungeon the learner stands in ({ id, name, siteName }), or null.
  standingIn(road) {
    const dungeon = road.dungeon ? this.content.dungeons?.get(road.dungeon) : null;
    if (!dungeon) return null;
    // Round 185: a gate of streamlined mode has its conversations at several of the dungeon's sites.
    const first = dungeon.sites.find((candidate) => candidate.id === (road.dungeonSite ?? dungeon.start)) ?? dungeon.sites.find((candidate) => candidate.id === dungeon.start) ?? dungeon.sites[0];
    // Round 249: an easter egg's character has a figure of its own, which stands at the site (else its beacon).
    // Round 259: and where it stands there, when its part says (Bambieshart by the festival's barrels).
    const spot = road.dungeonFigure ? eggSpot(dungeon.id, first.id, road.dungeonFigure) : null;
    return { id: dungeon.id, name: dungeon.name, siteName: first.name, siteId: first.id, ...(road.dungeonFigure ? { figure: road.dungeonFigure } : {}), ...(spot ? { spot } : {}) };
  },

  // Round 160: the gate of the unit the learner is in: { unitTitle, hops, dungeon }. `hops` is the fewest
  // conversations before the gate can be offered: the unit's lessons still to do and the pause before a gate
  // (pacing.js); reviews and repairs on the way add to it. Null once the curriculum is finished.
  gateAhead(curriculum, road) {
    const { unit, complete } = position(curriculum, road.progress);
    if (complete || !unit) return null;
    // Round 173: in streamlined mode the unit is complete with its one conversation. Round 185: its gates come after
    // every PACING.gateEvery units, in a legacy dungeon.
    if (isStreamlined(road)) {
      const gate = nextGate(curriculum, road.progress);
      const dungeon = gate ? legacyGateFor(this.content.dungeons, curriculum, gate.gateId) : null;
      return { unitId: unit.id, unitTitle: unit.title, hops: gate?.hops ?? 1, dungeon: dungeon ? { id: dungeon.id, name: dungeon.name } : null };
    }
    const pending = unit.lessons.filter((lesson) => !(road.progress.lessons?.[lesson.id]?.done > 0)).length;
    const dungeon = legacyDungeonFor(this.content.dungeons, curriculum, unit.id);
    return { unitId: unit.id, unitTitle: unit.title, hops: pending + (pending > 0 ? PACING.checkpointGap : 0), dungeon: dungeon ? { id: dungeon.id, name: dungeon.name } : null };
  },

  // Round 156: the narrator's passage for the first step on a new road (told once to a learner; null after that).
  setOut(envelope, road) {
    return { ...road, narration: this.tell(envelope, { event: 'road_enter' })?.id ?? null };
  },

  // Round 161 (issue #9): the whole journey: every site walked to, in order, as node ids. Asked for apart from the
  // road's view, which is sent after every answer and walk and would carry it each time.
  // Round 163 (issue #13): asking for it is the map's "Show Journey so far". Once the journey is a hundred walks
  // long the narrator remarks on it (a written passage, told each time it is shown), and the first time that
  // enters a guidebook entry; only then is anything written.
  async getRoadWalk(learnerId) {
    const envelope = await this.loadEnvelope(learnerId);
    const view = (from) => {
      const road = this.roadOf(from);
      const event = { event: 'journey_shown', hops: road.hops };
      const passage = selectPassage(this.content.passages ?? [], event, { told: from.told ?? {} });
      return { road, passage };
    };
    const answer = (from, { road, passage }) => ({
      walk: { seed: road.seed, nodes: road.walk, hops: road.hops, kept: road.walk.length },
      narration: passage ? this.toldView(passage.id) : null,
      guidebook: this.guidebookNote(from),
    });
    const first = view(envelope);
    const fresh = first.passage && (!Object.hasOwn(envelope.told ?? {}, first.passage.id) || entriesFor(this.content.guide ?? [], { event: 'journey_remarked' }, envelope.guidebook ?? {}).length > 0);
    if (!fresh) return answer(envelope, first);
    return this.serialized(learnerId, async () => {
      const staged = clone(await this.loadEnvelope(learnerId));
      const again = view(staged);
      if (again.passage) {
        this.tell(staged, { event: 'journey_shown', hops: again.road.hops });
        this.enterGuide(staged, { event: 'journey_remarked' });
        await this.storage.save(staged);
      }
      return answer(staged, again);
    });
  },

  // A walk to a site of the frontier. The conversation the pacing put there is fixed on arrival. While the road's own
  // conversation is under way the move is refused, unless `leave` is true, which drops that conversation.
  async moveOnRoad(learnerId, request) {
    assertLearnerId(learnerId);
    return this.serialized(learnerId, async () => {
      const envelope = await this.loadEnvelope(learnerId);
      const curriculum = this.curriculum();
      const road = this.roadOf(envelope);
      const graph = graphOf(road.seed, road.spacing);
      const nodeId = request?.nodeId;
      if (typeof nodeId !== 'string' || !graph.node(nodeId)) throw validationError('Unknown site.');
      if (nodeId === road.at) return this.roadView(envelope, road);
      const { eggs, sites } = this.roadEggs(envelope, road, graph, curriculum); // round 249
      const { frontier, offers } = offersFor(graph, road, curriculum, { boidwatcher: Boolean(this.content.boidwatcher), eggs: sites });
      if (!frontier.some((entry) => entry.id === nodeId)) {
        throw conflictError(`You can't get to ${placeName(road.seed, graph.node(nodeId))} from here.`, 'NOT_ADJACENT');
      }
      // Round 255: the follower of the descent is not left, from its surface conversation until the one under the
      // ground is finished (the map does not offer it either).
      if (isLed(road.current?.activity)) { // round 256: nor the finale's
        const name = describeActivity({ curriculum, seed: road.seed, node: graph.node(road.current.node), step: road.current.step, activity: road.current.activity, currentUnitId: position(curriculum, road.progress).unit?.id ?? null, followers: this.content.followers }).character.name;
        throw conflictError(`${name} has not finished with you.`, 'FOLLOWER_LEADS');
      }
      const active = this.encounters.get(learnerId);
      const own = Boolean(active?.road);
      if (own && active.state === 'ongoing' && request?.leave !== true) {
        throw conflictError(`Finish your conversation with ${this.definition(active).character.name} first.`, 'CONVERSATION_UNDER_WAY');
      }
      const staged = clone(envelope);
      const activity = commit(curriculum, road.progress, road.step, offers.get(nodeId), this.isDueObjective(envelope));
      // Round 249: the special characters as the learner saw them, kept, and one more walk on their clock.
      staged.eggs = { ...eggs, walks: eggs.walks + 1 };
      const egg = activity.kind === 'egg' ? eggDungeon(this.content.dungeons, activity) : null;
      // Round 156: the narrator's passage for the arrival: by the kind of way taken and the country arrived in.
      const [ni, nj] = parseNodeId(nodeId);
      // Round 160: a gate's site is a legacy dungeon's node; the learner is in that dungeon until they walk on.
      const entered = activity.kind === 'checkpoint' ? legacyDungeonFor(this.content.dungeons, curriculum, activity.unitId)
        : activity.kind === 'gate' ? legacyGateFor(this.content.dungeons, curriculum, activity.gateId, activity.part) // round 185
          : egg; // round 249
      const arrival = { event: 'road_arrive', ...(entered ? { dungeon: entered.id } : {}), way: graph.edge(frontier.find((entry) => entry.id === nodeId).from, nodeId).kind, cover: graph.node(nodeId).cover, biome: graph.node(nodeId).biome, kind: activity.kind, // `kind`: round 157
        ...(graph.node(nodeId).town && !entered ? { town: graph.node(nodeId).town.kind } : {}), // round 246: into a village or a town
        // Round 158: the stage of the curriculum the learner is in, and the conversations finished: a passage with a
        // harder untranslatable text waits for its stage, and one may wait for a number of conversations.
        cefr: curriculum.stages.find((stage) => stage.id === position(curriculum, road.progress).unit?.stageId)?.cefr ?? curriculum.stages.at(-1).cefr, step: road.step };
      staged.road = {
        ...road, at: nodeId,
        trail: [...road.trail.filter((id) => id !== nodeId), nodeId].slice(-ROAD.trail),
        current: { node: nodeId, step: road.step, activity },
        walk: [...road.walk, nodeId].slice(-ROAD.walk), hops: road.hops + 1, // round 161: the whole journey
        dungeon: entered?.id ?? null,
        dungeonSite: entered?.site.id ?? null, // round 185
        dungeonFigure: egg?.figure ?? null, // round 249
        narration: this.tell(staged, arrival, hash(ni * 13 + road.step, nj * 17 - road.step, road.seed + 1212))?.id ?? null,
      };
      await this.storage.save(staged);
      if (own) this.encounters.delete(learnerId);
      return this.roadView(staged);
    });
  },

  // The conversation waiting at the site the learner stands at. The road's own conversation resumes (a reload);
  // another conversation under way is never replaced without `restart`.
  async _startRoad(learnerId, restart, immersion = null) {
    let envelope = await this.loadEnvelope(learnerId);
    const curriculum = this.curriculum();
    const road = this.roadOf(envelope);
    if (!envelope.road) {
      envelope = clone(envelope);
      envelope.road = this.setOut(envelope, road);
      await this.storage.save(envelope);
    }
    if (!road.current) throw conflictError('Nobody is waiting here any more. Walk on.', 'NOTHING_HERE');
    const session = this.roadSession(road, curriculum);
    const definition = this.roadDefinition(session);
    const active = this.encounters.get(learnerId);
    // The same conversation by what it is made from (a definition may have been built again meanwhile).
    const ownSession = Boolean(active?.road) && JSON.stringify(active.road) === JSON.stringify(session);
    if (!restart && ownSession && active.state === 'ongoing') {
      return { encounter: this.serializeEncounter(active), spellbook: this.spellbookSnapshot(envelope) };
    }
    if (!restart && !ownSession && active?.state === 'ongoing') {
      throw conflictError(`Finish your conversation with ${this.definition(active).character.name} first.`, 'CONVERSATION_UNDER_WAY');
    }
    return this.openSession(learnerId, envelope, definition, { road: session, immersion });
  },

  // A road conversation resolved: its score goes to the curriculum's marks, the step counts up, the site is cleared
  // and nobody waits there any more. Called inside the turn's own save, so a replayed attempt records nothing twice.
  finishRoad(envelope, session) {
    const stored = envelope.road;
    if (!stored?.current || stored.current.node !== session.road.node || stored.current.step !== session.road.step) return null;
    const curriculum = this.curriculum();
    // Round 249: the eggs as the learner saw them are kept before the road changes; a finished egg is marked.
    const { eggs } = this.roadEggs(envelope, streamline(curriculum, this.wholeRoad(stored)), graphOf(stored.seed, stored.spacing), curriculum);
    const finishing = session.road.activity ?? stored.current.activity;
    envelope.eggs = finishing.kind === 'egg' ? eggFinished(eggs, finishing) : eggs;
    const definition = this.roadDefinition(session.road);
    const total = definition.encounter.objectives.length;
    // Round 242: in a gate an objective that cost a heart before it was met counts as corrected.
    const corrected = new Set([...(session.correctedObjectiveIds ?? []), ...(session.slippedObjectiveIds ?? [])]);
    // Round 154: a light exchange may end with an objective never met; it is neither corrected nor hinted, it is missed.
    const passed = new Set(session.passedObjectiveIds ?? []);
    const missed = definition.encounter.objectives.filter((objective) => !passed.has(objective.id)).length;
    const hinted = definition.encounter.objectives.filter((objective) => passed.has(objective.id) && !corrected.has(objective.id) && (session.reveals?.[objective.id] ?? []).length > 0).length;
    const score = scoreOf({ total, corrected: corrected.size, hinted, missed });
    // Round 173: the conversation's own activity is recorded (in streamlined mode the one waiting may have been
    // replaced by the unit's while an older conversation was under way). Streamlined, a unit that the conversation
    // covered is complete.
    const activity = session.road.activity ?? stored.current.activity;
    const streamlined = isStreamlined(stored);
    const was = streamlined ? streamlineProgress(curriculum, stored.progress, stored.step) : stored.progress;
    const before = position(curriculum, was);
    const step = stored.step + 1;
    // Round 249: an easter egg is off the curriculum: the conversation counts on the road and marks nothing.
    const egg = activity.kind === 'egg';
    const recorded = egg ? was : record(was, activity, score, step);
    const progress = streamlined ? streamlineProgress(curriculum, recorded, step) : recorded;
    const after = position(curriculum, progress);
    // Round 213 (issue #23): the conversation that takes the learner on pulls the land down at the sites of the walk:
    // written in this same save, shown by the client on the map. Round 243 (the owner): at every change of stage
    // (A1.1 to A1.2, A1.2 to A2.1, and so on), not only at a change of level.
    const stages = { from: stageAt(curriculum, was, { streamlined }), to: stageAt(curriculum, progress, { streamlined }) };
    const levels = { from: stageLabel(curriculum, stages.from), to: stageLabel(curriculum, stages.to) };
    const cleared = [...stored.cleared.filter((id) => id !== session.road.node), session.road.node].slice(-ROAD.walk);
    // Round 256 (the owner): the B2 test, the conversation that finishes the curriculum, is the last stitching. Its
    // stage does not change (the last stage is the last), so it is a pull of its own, from that stage to B2. Codex
    // critique 2, finding 3: whatever finished it (Streamlined turned off before the last gate finishes it with no
    // conversation), the first conversation after it, not a follower's, makes the pull, once.
    const ending = !egg && activity.kind !== 'void' && finished(curriculum, progress, { streamlined }) && !pulledOf(stored).some(finalePull);
    const pull = stageRose(curriculum, stages.from, stages.to) ? nextPull({ ...stored, cleared }, { step, ...levels })
      : ending ? { ...nextPull({ ...stored, cleared }, { step, from: levels.to, to: FINALE_LEVEL }), finale: true } : null;
    const result = {
      ...(pull ? { worldEvent: { kind: 'pull', number: pulledOf(stored).length + 1, from: pull.from, to: pull.to, ...(pull.finale ? { finale: true } : {}) } } : {}),
      kind: activity.kind, title: definition.road.title, score: Math.round(score * 100) / 100,
      ...(egg ? { egg: eggPart(activity)?.id ?? activity.egg, line: eggPart(activity)?.part.result ?? null } : {}), // round 249; `line`, round 253
      ...(activity.kind === 'checkpoint' ? { passed: score >= PACING.checkpointPass, needed: PACING.checkpointPass } : {}),
      ...(activity.kind === 'gate' ? { part: (activity.part ?? 0) + 1, of: activity.parts ?? activity.unitIds?.length ?? 1 } : {}), // rounds 185, 243
      ...(before.unit && after.unit?.id !== before.unit.id ? { opened: after.unit ? { unitId: after.unit.id, unitTitle: after.unit.title } : { complete: true } } : {}),
    };
    // Round 245: the follower of the boids met: he comes once more exactly BOIDWATCHER.again hops from here.
    const boids = activity.kind !== 'boids' ? {}
      : (activity.meeting ?? 1) === 1 ? { boidwatcher: stored.boidwatcher ?? { met: stored.hops } }
        : { boidwatcher: { ...stored.boidwatcher, done: true } };
    // Round 259 (the owner): a legacy dungeon's gate passed (its last part finished, or its checkpoint passed) is kept
    // once, with the site: the road's view puts the place in the land near it from then on.
    const passedDungeon = definition.road.dungeon?.id ?? null;
    const gateDone = activity.kind === 'gate' ? (activity.part ?? 0) + 1 >= (activity.parts ?? activity.unitIds?.length ?? 1)
      : activity.kind === 'checkpoint' && score >= PACING.checkpointPass;
    const ruins = passedDungeon && gateDone && !(stored.ruins ?? []).some((ruin) => ruin.dungeon === passedDungeon)
      ? { ruins: [...(stored.ruins ?? []), { dungeon: passedDungeon, node: session.road.node, step }] } : {};
    envelope.road = {
      ...stored, step, progress, current: null, ...boids, ...ruins,
      ...(pull ? { pulled: [...pulledOf(stored), pull].slice(-ROAD.pulls), pullsSeen: Math.min(pullsSeenOf(stored), ROAD.pulls - 1) } : {}),
      cleared,
      log: [{
        step, node: session.road.node, place: definition.road.place, kind: activity.kind, title: definition.road.title,
        unitTitle: definition.road.unitTitle, character: definition.character.name, role: definition.character.species,
        score: result.score, at: new Date(this.clock()).toISOString(),
      }, ...stored.log].slice(0, ROAD.log),
    };
    // Round 255: the descent's surface conversation finished, the follower leads the learner below: the conversation
    // under the ground is current at once, at the same site, with the lines just said (the handoff). Its own end lets
    // the learner go. `descent` tells the page which of the two has ended ('follow', 'rise').
    // Round 256: the finale's the same way: its surface conversation finished, the follower takes the player up and
    // back to where the journey began, and the final conversation, on the road there, is current at once. `finale`
    // tells the page which has ended ('follow', 'end').
    const led = isDescent(activity) ? { key: 'descent', below: 'hollow', ended: 'rise' } : isFinale(activity) ? { key: 'finale', below: 'road', ended: 'end' } : null;
    if (led) {
      result[led.key] = activity.part === led.below ? led.ended : 'follow';
      if (activity.part !== led.below) {
        const reviewed = composeReview(curriculum, progress, step, this.isDueObjective(envelope));
        const picks = reviewed.length ? reviewed : followerPicks(curriculum, progress);
        if (picks.length) envelope.road.current = { node: session.road.node, step, activity: { kind: 'void', pull: activity.pull, part: led.below, picks, handoff: handoffOf(session, definition.character.name) } };
      }
    }
    return result;
  },

  // A new road: another landscape, and the walk starts again. The curriculum's marks are kept unless `forget` is true.
  async resetRoad(learnerId, request) {
    assertLearnerId(learnerId);
    return this.serialized(learnerId, async () => {
      const envelope = await this.loadEnvelope(learnerId);
      const curriculum = this.curriculum();
      const staged = clone(envelope);
      const fresh = freshRoad(this.roadSeed(), curriculum, isStreamlined(envelope.road), envelope.road?.spacing); // round 255: at the same spacing
      if (request?.forget !== true && envelope.road) {
        fresh.progress = isStreamlined(fresh) ? streamlineProgress(curriculum, envelope.road.progress, envelope.road.step) : envelope.road.progress;
        fresh.step = envelope.road.step;
        fresh.log = envelope.road.log;
        const [first] = plan(curriculum, fresh.progress, fresh.step, modeOf(fresh));
        fresh.current = first ? { node: fresh.at, step: fresh.step, activity: commit(curriculum, fresh.progress, fresh.step, first, this.isDueObjective(envelope)) } : null;
      }
      staged.road = this.setOut(staged, fresh);
      await this.storage.save(staged);
      if (this.encounters.get(learnerId)?.road) this.encounters.delete(learnerId);
      return this.roadView(staged);
    });
  },

  // Round 173: streamlined mode on or off (Settings). Stored on the road; switching it on completes every unit that a
  // finished conversation covered, and the conversation waiting here becomes the next unit's.
  async setRoadMode(learnerId, request) {
    assertLearnerId(learnerId);
    if (typeof request?.streamlined !== 'boolean') throw validationError('streamlined must be true or false.');
    return this.serialized(learnerId, async () => {
      const envelope = await this.loadEnvelope(learnerId);
      const curriculum = this.curriculum();
      const staged = clone(envelope);
      const road = envelope.road ? this.wholeRoad(envelope.road) : freshRoad(this.roadSeed(), curriculum, request.streamlined);
      staged.road = streamline(curriculum, { ...road, streamlined: request.streamlined });
      // Switched off, a unit conversation waiting here becomes the pacing's own choice.
      if (!request.streamlined && ['unit', 'gate'].includes(staged.road.current?.activity.kind)) { // round 185: a gate too
        const [first] = plan(curriculum, road.progress, road.step);
        staged.road.current = first ? { ...road.current, activity: commit(curriculum, road.progress, road.step, first, this.isDueObjective(envelope)) } : null;
      }
      if (!envelope.road) staged.road = this.setOut(staged, staged.road);
      await this.storage.save(staged);
      return this.roadView(staged);
    });
  },

  // Round 255: the graph's spacing (Settings, "Developer"): 1, 2 or 2.5 times GRAPH.cell. The road is moved over to
  // it (respaceRoad); a conversation under way on the road is dropped, and the one waiting starts again where the
  // learner now stands.
  async setRoadSpacing(learnerId, request) {
    assertLearnerId(learnerId);
    const spacing = Number(request?.spacing);
    if (!GRAPH.spacings.includes(spacing)) throw validationError(`spacing must be one of ${GRAPH.spacings.join(', ')}.`);
    return this.serialized(learnerId, async () => {
      const envelope = await this.loadEnvelope(learnerId);
      const curriculum = this.curriculum();
      const staged = clone(envelope);
      if (!envelope.road) staged.road = this.setOut(staged, freshRoad(this.roadSeed(), curriculum, true, spacing));
      else {
        const road = this.wholeRoad(envelope.road);
        if (spacingOf(road.spacing) === spacing) return this.roadView(envelope);
        const moved = respaceRoad(road, envelope.eggs, spacing);
        staged.road = moved.road;
        if (moved.eggs) staged.eggs = moved.eggs;
      }
      await this.storage.save(staged);
      if (this.encounters.get(learnerId)?.road) this.encounters.delete(learnerId);
      return this.roadView(staged);
    });
  },

  // Round 213 (issue #23): the client has played the world event numbered `number` (the pull, on the map). From then
  // on the land the learner is shown is the pulled one.
  async seeRoadEvent(learnerId, request) {
    assertLearnerId(learnerId);
    const number = request?.number;
    if (!Number.isSafeInteger(number) || number < 1) throw validationError('number must be the event\'s number.');
    return this.serialized(learnerId, async () => {
      const envelope = await this.loadEnvelope(learnerId);
      const stored = envelope.road;
      if (!stored || number <= pullsSeenOf(stored) || number > pulledOf(stored).length) return this.roadView(envelope);
      const staged = clone(envelope);
      staged.road = { ...stored, pullsSeen: number, ...this.followerAfter(envelope, stored, number) };
      await this.storage.save(staged);
      return this.roadView(staged);
    });
  },

  // Round 243: what a watched pull puts at the learner's site: a follower of the void, who comes up out of the ground
  // there. The conversation is a review's (objectives of lessons already finished). The learner is out of any old
  // place they stood in: the follower meets them on the road. Round 255 (the owner: a follower after every stitching,
  // with a probability of 1): it always comes. A conversation waiting at the site (never started: a pull is watched
  // before the way on) gives way to it, and a road whose review finds nothing takes followerPicks. Only a pack
  // without content/world/void.yaml has nobody. After the stitching from A2 to B1 it is the descent's (`descent`).
  followerAfter(envelope, stored, number) {
    if (!this.content.followers) return {};
    const curriculum = this.curriculum();
    const road = this.roadOf({ ...envelope, road: stored });
    const reviewed = composeReview(curriculum, road.progress, road.step, this.isDueObjective(envelope));
    const picks = reviewed.length ? reviewed : followerPicks(curriculum, road.progress);
    if (!picks.length) return {};
    const descent = descentPull(pulledOf(stored)[number - 1]);
    const finale = finalePull(pulledOf(stored)[number - 1]); // round 256
    return { current: { node: road.at, step: road.step, activity: { kind: 'void', pull: number, picks, ...(descent ? { descent: true } : {}), ...(finale ? { finale: true } : {}) } }, dungeon: null, dungeonSite: null, narration: null };
  },

  // Round 213: the developer's jump (Settings, "Developer"): the learner is put down at a unit of the curriculum,
  // every unit before it complete, where they stand on the road. `gate` puts them before the gate that closes the
  // unit instead (streamlined: its last conversation, or with `first` its first, round 251). `unpull` forgets the pulls, so that one can be watched again.
  // Nothing is pulled by a jump itself: a pull comes of the conversation that crosses a level.
  async jumpRoad(learnerId, request) {
    assertLearnerId(learnerId);
    const curriculum = this.curriculum();
    const index = curriculum.units.findIndex((unit) => unit.id === request?.unitId);
    if (index < 0) throw validationError('Unknown unit.');
    const gate = request.gate === true;
    const fromStart = gate && request.first === true; // round 251: before the gate's first conversation, not its last
    return this.serialized(learnerId, async () => {
      const envelope = await this.loadEnvelope(learnerId);
      const staged = clone(envelope);
      const road = envelope.road ? this.wholeRoad(envelope.road) : freshRoad(this.roadSeed(), curriculum);
      const streamlined = isStreamlined(road);
      if (gate && streamlined && (index + 1) % PACING.gateEvery !== 0) throw validationError('No gate closes that unit.');
      const progress = jumpProgress(curriculum, road.progress, { index, gate, first: fromStart, streamlined, step: road.step });
      const next = { ...road, progress, current: null, dungeon: null, dungeonSite: null, narration: null };
      if (request.unpull === true) { delete next.pulled; delete next.pullsSeen; }
      // A unit's conversation waits where the learner stands; a gate is in an old place, a walk away.
      const [first] = plan(curriculum, progress, next.step, modeOf(next));
      if (first && !['gate', 'checkpoint'].includes(first.kind)) next.current = { node: next.at, step: next.step, activity: commit(curriculum, progress, next.step, first, this.isDueObjective(envelope)) };
      staged.road = next;
      await this.storage.save(staged);
      if (this.encounters.get(learnerId)?.road) this.encounters.delete(learnerId);
      return this.roadView(staged);
    });
  },

  roadSeed() { return this.seedSource ? this.seedSource() : randomInt(1, 2 ** 31 - 1); },

  // The whole game state of a learner, for a copy outside the server (the hosted server loses its files on a
  // restart). Without the receipts of past answers: they only stop an answer from counting twice on this server.
  async exportSave(learnerId) {
    const envelope = await this.loadEnvelope(learnerId);
    const save = clone(envelope);
    save.spellbook.processedAssessments = {};
    return { save, language: this.content.language.code, exportedAt: new Date(this.clock()).toISOString() };
  },

  // Puts a copy back. Refused when the server holds a save for that learner, unless `replace` is true.
  async restoreSave(request) {
    const save = request?.save;
    if (!save || typeof save !== 'object' || Array.isArray(save)) throw validationError('A save is required.');
    if (request.language && request.language !== this.content.language.code) {
      throw conflictError(`That save is for another language (${request.language}); this server teaches ${this.content.language.name}.`, 'WRONG_LANGUAGE');
    }
    const learnerId = assertLearnerId(save.learnerId);
    return this.serialized(learnerId, async () => {
      let existing = null;
      try { existing = await this.storage.load(learnerId); } catch { existing = 'unreadable'; }
      if (existing && request.replace !== true) throw conflictError('The server already holds a save for this learner.', 'SAVE_EXISTS');
      const staged = clone(save);
      if (staged.spellbook && typeof staged.spellbook === 'object') staged.spellbook.processedAssessments = {};
      try { await this.storage.save(staged); }
      catch (error) {
        if (error.code === 'SAVE_UNREADABLE') throw validationError('That save cannot be read by this server.');
        throw error;
      }
      this.encounters.delete(learnerId);
      this.reviewChallenges.delete(learnerId);
      return { restored: true, learnerId, language: this.content.language };
    });
  },
};
