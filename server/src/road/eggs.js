// Round 249, made a framework in round 253: the road's special characters, once per save slot. A special character
// is a list of parts, each an authored encounter met at a site ahead: the first part comes when its finder says so
// (a chance after each walk, or the first site of mountain ground ahead), and each later part a number of walks after
// the part before it was finished (`after`), or at once, on the rails (`lead`). None is part of the curriculum:
// finishing one counts as a conversation on the road (the step, the cleared site, the journal) and marks nothing in
// the curriculum. A new special character is an entry in SPECIALS and its encounters (`road_only` in each pack).
//
//   micromort    the first site of mountain ground (highland or snow, the grey and the white of the map) that comes
//                into the sites ahead becomes Micromort Mountain, before the player can walk there: Eduardo on his
//                ledge with his ankle. Then at once, on the rails, the wine festival at the top of the same level: the
//                camera walks up the trail to it.
//   bambieshart  after each walk a chance in five, until he comes: the High Gate's encounter (the Brocade, the
//                mountain). From ten walks after it he is back, surely, collapsed against a wall in The Kiln, dying.
//   celery_man   after each walk a chance in five, until he comes: a man in a silver suit, giving a demonstration.
//                From ten walks after it he is back, surely, for the demonstration's end. Round 259 (the owner): not
//                before 20 conversations of the run are finished (`find.from`, the road's step), so the 21st at the
//                earliest.
//
// The state is kept on the save (`envelope.eggs`), not on the road, so a new landscape does not bring a finished one
// back: `walks`, the walks made on the road (the clock of `after`), and per special character
//
//   null                       not met; { part, seed, node, met? } placed at `node` on the landscape of `seed`;
//   { part, met }              gone after part `part`, finished at walk `met`;     { done: true } finished.
//
// A placed part that the player can no longer reach (a new landscape, or a site fallen out of the sites ahead) is
// placed again on the next site that qualifies. A part is never the rails' site, except a `lead` part, which is: on
// rails the player finds the others on the map (the owner's choice). Pure, like the rest of the road: the same save,
// road and frontier give the same state, so a read places them as the next write keeps them.

import { hash } from './terrain.js';
import { parseNodeId } from './graph.js';

/**
 * The special characters. Per part: `encounterId`, the map's `mark` and `title`, the stand-in figure's `hue`, the line
 * that stands for a score (`result`), and optionally the legacy `dungeon` it stands in with its `site` and `figure`,
 * a road `appearance` in place of the sheet's, `after` (walks after the part before) and `lead` (on the rails, at once).
 */
export const SPECIALS = Object.freeze({
  micromort: Object.freeze({
    // 2026-12-06 (the owner): the mountain is found only once the player has talked with Bambieshart once (`after`).
    find: Object.freeze({ ground: 'mountain', after: 'bambieshart' }),
    salt: 2440,
    parts: Object.freeze([
      Object.freeze({
        encounterId: 'micromort_eduardo', dungeon: 'micromort_mountain', site: 'ankle_ledge', figure: 'hiker', hue: 0.07, mark: 'mountain',
        title: 'Halfway up Micromort Mountain',
        result: 'Off the curriculum: nothing is marked. Eduardo is on his feet, more or less, and the festival is up the trail.',
      }),
      Object.freeze({
        encounterId: 'micromort_wine_festival', dungeon: 'micromort_mountain', site: 'wine_festival', figure: 'hiker', hue: 0.07, mark: 'festival',
        title: 'The festival at the top', after: 0, lead: true,
        appearance: 'Eduardo, at the end of a long table in the snow, his bad foot up on a barrel and a bobble hat on the foot. Around him a festival of people who have read the risk table: marquees, bunting that glows a little, a bonfire, and wine that nobody has poured for him yet.',
        result: 'Off the curriculum: nothing is marked. The festival has its toast, and the mountain has one more person who has read the risk table.',
      }),
    ]),
  }),
  bambieshart: Object.freeze({
    find: Object.freeze({ chance: 0.2 }),
    salt: 2441,
    parts: Object.freeze([
      Object.freeze({
        encounterId: 'high_gate_bambieshart', hue: 0.5, mark: 'wanderer', look: 'wanderer', // round 259: the dungeons' figure of him
        title: 'A traveller in a faded brocade',
        appearance: 'A tall, stooped traveller in a faded brocade coat, with a face like a kindly wet candle. He stands at the side of the road as though he were a milestone, and whenever you look at him straight, you are not quite sure you have seen him arrive.',
        result: 'Off the curriculum: nothing is marked. You are holding a brocade, and are not sure what it does.',
      }),
      // Round 259 (the owner): he dies at the wine festival on the summit of Micromort Mountain (The Kiln's gate
      // before), collapsed against the stack of barrels on the square's west side (aesthetic micromort.js), facing the
      // bonfire. `spot` puts him there in place of the site's own place: where he lies and the way he faces (`at`,
      // `faces`, radians about the vertical, +x being a quarter turn), and the way on from the site's own place to him
      // (`via`, round the end of the tables), which the camera walks in by.
      Object.freeze({
        encounterId: 'bambieshart_last_wall', dungeon: 'micromort_mountain', site: 'wine_festival', figure: 'slumped', hue: 0.5, mark: 'wanderer-fallen',
        spot: Object.freeze({ at: Object.freeze([-20.1, -177.7]), faces: Math.PI / 2, via: Object.freeze([[-6, -150], [-12, -152], [-18.5, -158], [-18.5, -167], [-16.8, -174], [-15, -177.6]].map((point) => Object.freeze(point))) }),
        title: 'Somebody collapsed by the barrels', after: 10,
        result: 'Off the curriculum: nothing is marked. He was found, as he said he would be.',
      }),
    ]),
  }),
  celery_man: Object.freeze({
    find: Object.freeze({ chance: 0.2, from: 20 }),
    salt: 2451,
    parts: Object.freeze([
      Object.freeze({
        encounterId: 'celery_man_demo', hue: 0.6, mark: 'celery', look: 'celery',
        title: 'A man in a silver suit',
        result: 'Off the curriculum: nothing is marked. Somewhere, a demonstration has been saved.',
      }),
      Object.freeze({
        encounterId: 'celery_man_final', hue: 0.6, mark: 'celery-fading', look: 'celery', after: 10,
        title: 'The demonstration ends',
        result: 'Off the curriculum: nothing is marked. He has been switched off, politely, and the road is a little less shiny.',
      }),
    ]),
  }),
});

/** Whether a site stands on mountain ground: the grey highland or the snow above it. */
export const isMountain = (node) => node?.cover === 'highland' || node?.cover === 'snow';

// Round 249's activities named the dying Bambieshart as an egg of his own, and its parts had no number.
const LEGACY = Object.freeze({ bambieshart_dying: ['bambieshart', 2] });

/** An egg activity's special character and part: { id, number, spec, part }, or null. */
export function eggPart(activity) {
  const [id, number] = LEGACY[activity?.egg] ?? [activity?.egg, activity?.part ?? 1];
  const spec = SPECIALS[id];
  const part = spec?.parts[number - 1];
  return part ? { id, number, spec, part } : null;
}

/** The special characters' state of a save, made whole. */
export function eggsOf(stored) {
  const out = { walks: Number.isSafeInteger(stored?.walks) && stored.walks >= 0 ? stored.walks : 0 };
  for (const id of Object.keys(SPECIALS)) {
    const state = stored?.[id] ?? null;
    out[id] = state && !state.done && state.part === undefined ? { ...state, part: 1 } : state; // round 249's Micromort
  }
  return out;
}

const placedOn = (state, seed) => Boolean(state && !state.done && state.node && state.seed === seed);

/** The chance roll of a special character's first coming after `walks` walks on the road of `seed`: in [0, 1). */
export const chanceRoll = (seed, walks, salt) => hash(walks * 13 + 7, walks * 29 - 3, seed + salt);

/**
 * The state once the sites ahead are known: the parts that are due are placed, those placed out of reach placed again.
 *
 *   eggs      eggsOf(...)
 *   seed, at  the road's landscape and the site the learner stands at
 *   frontier  the sites ahead, [{ id }], in the road's order
 *   rails     the rails' site, or null
 *   node      the graph's node(id)
 *   known     whether a part's encounter is in the pack (a part that is not is never placed)
 *   step      round 259: the conversations finished on this road (a first part with `find.from` waits for that many)
 */
/** Whether a special character's state says the player has finished at least one of its conversations. */
const metOnce = (state) => Boolean(state && (state.done || state.met !== undefined));

export function settleEggs(eggs, { seed, at, frontier, rails, node, known = () => true, step = 0 }) {
  const ids = frontier.map((entry) => entry.id);
  const reachable = (state) => placedOn(state, seed) && (state.node === at || ids.includes(state.node));
  const next = { ...eggs };
  const taken = new Set(rails ? [rails] : []);
  for (const id of Object.keys(SPECIALS)) if (reachable(next[id])) taken.add(next[id].node);
  // A hashed pick among the free candidates, so two parts seldom share a corner of the map.
  const pick = (candidates, salt) => candidates
    .filter((id) => !taken.has(id))
    .map((id) => { const [i, j] = parseNodeId(id); return { id, order: hash(i * 19 + salt, j * 23 - salt, seed + salt) }; })
    .sort((a, b) => a.order - b.order)[0]?.id ?? null;

  for (const [id, spec] of Object.entries(SPECIALS)) {
    const state = next[id];
    if (state?.done || reachable(state)) continue;
    let number;
    if (!state) {
      if (spec.find.from !== undefined && step < spec.find.from) continue;
      if (spec.find.after && !metOnce(next[spec.find.after])) continue;
      if (spec.find.chance !== undefined && chanceRoll(seed, eggs.walks, spec.salt) >= spec.find.chance) continue;
      number = 1;
    } else if (state.node) number = state.part; // placed, out of reach: placed again
    else {
      const after = spec.parts[state.part]?.after ?? 0;
      if (!spec.parts[state.part] || eggs.walks < state.met + after) continue;
      number = state.part + 1;
    }
    const part = spec.parts[number - 1];
    if (!known(part)) continue;
    let found;
    if (part.lead) found = rails && !Object.keys(SPECIALS).some((other) => reachable(next[other]) && next[other].node === rails) ? rails : null;
    else {
      const ground = number === 1 && spec.find.ground === 'mountain' ? ids.filter((candidate) => isMountain(node(candidate))) : ids;
      found = pick(ground, spec.salt + number);
    }
    if (!found) continue;
    next[id] = { part: number, seed, node: found, ...(state?.met !== undefined ? { met: state.met } : {}) };
    taken.add(found);
  }
  return next;
}

/** The activities of the placed parts on the landscape of `seed`: Map(node id -> { kind: 'egg', egg, part, lead? }). */
export function eggSites(eggs, seed) {
  const out = new Map();
  for (const [id, spec] of Object.entries(SPECIALS)) {
    const state = eggs[id];
    if (!placedOn(state, seed) || out.has(state.node)) continue;
    out.set(state.node, { kind: 'egg', egg: id, part: state.part, ...(spec.parts[state.part - 1]?.lead ? { lead: true } : {}) });
  }
  return out;
}

/** The state once the conversation of an egg activity is finished: gone until its next part, or done. */
export function eggFinished(eggs, activity) {
  const found = eggPart(activity);
  if (!found) return eggs;
  const last = found.number >= found.spec.parts.length;
  return { ...eggs, [found.id]: last ? { done: true } : { part: found.number, met: eggs.walks } };
}

/** Round 259: the spot of the part whose figure stands at `siteId` of dungeon `dungeonId` (eggs' `spot`), or null. */
export function eggSpot(dungeonId, siteId, figure) {
  for (const spec of Object.values(SPECIALS)) {
    for (const part of spec.parts) if (part.spot && part.dungeon === dungeonId && part.site === siteId && part.figure === figure) return part.spot;
  }
  return null;
}

/** The legacy dungeon a part stands in, as the road's dungeon entry: { id, name, level, site: { id, name }, figure, spot? }, or null. */
export function eggDungeon(dungeons, activity) {
  const part = eggPart(activity)?.part;
  const dungeon = part?.dungeon ? dungeons?.get(part.dungeon) : null;
  const site = dungeon?.sites.find((candidate) => candidate.id === part.site);
  return site ? { id: dungeon.id, name: dungeon.name, level: dungeon.level, site: { id: site.id, name: site.name }, figure: part.figure, ...(part.spot ? { spot: part.spot } : {}) } : null;
}

/**
 * The definition of an egg's conversation: the authored encounter, set on the road. `scene` and `road` are what a
 * road conversation carries (learning-service.js and the client read them); the character's own sheet is kept, but
 * for a part's `appearance`, which replaces the sheet's look on the road.
 */
export function eggDefinition({ encounters, dungeons }, { activity, seed, siteName, roadName }) {
  const found = eggPart(activity);
  const base = found ? encounters.get(found.part.encounterId) : null;
  if (!base) throw new Error(`The egg ${JSON.stringify(activity)} has no encounter in this pack.`);
  const { part } = found;
  const dungeon = eggDungeon(dungeons, activity);
  const character = part.appearance ? Object.freeze({ ...base.character, appearance: part.appearance }) : base.character;
  const place = dungeon ? `${dungeon.site.name}, ${dungeon.name}` : siteName;
  return Object.freeze({
    ...base,
    character,
    scene: Object.freeze({ name: dungeon ? dungeon.site.name : siteName, place: dungeon ? dungeon.name : roadName, seed }),
    road: Object.freeze({
      kind: 'egg', egg: found.id, part: found.number, title: part.title, unitId: null, unitTitle: null, stageId: null, cefr: null, lessonId: null,
      place, role: character.species, description: character.appearance,
      ...(dungeon ? { dungeon: { id: dungeon.id, name: dungeon.name } } : {}),
    }),
  });
}
