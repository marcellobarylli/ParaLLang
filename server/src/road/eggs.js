// Round 249: the road's two easter eggs, once per save slot. Neither is part of the curriculum: finishing one counts
// as a conversation on the road (the step, the cleared site, the journal) and marks nothing in the curriculum.
//
//   Micromort Mountain  the first site of mountain ground (highland or snow, the grey and the white of the map) that
//                       comes into the sites ahead becomes Micromort Mountain, before the player can walk there.
//                       Walking there enters the legacy dungeon at the Ankle Ledge, where Eduardo sits with his ankle.
//   Bambieshart         after every walk, until he has appeared, there is a chance in five that he stands at one of
//                       the sites ahead (his first meeting: the High Gate's encounter, the Brocade and the mountain).
//                       Once that conversation is finished he is gone, and not before ten walks later he is back, at
//                       a site ahead, collapsed against a wall in The Kiln, dying, as the greentext he came from said.
//
// The eggs are kept on the save (`envelope.eggs`), not on the road, so a new landscape does not bring them back:
//
//   walks        the walks made on the road since the eggs were first kept (Bambieshart's clock)
//   micromort    null; { seed, node } once placed (on the landscape of `seed`); { done: true } once Eduardo is helped
//   bambieshart  null; { part: 1, seed, node } waiting; { part: 1, met } gone, met at walk `met`;
//                { part: 2, seed, node, met } back, dying; { done: true }
//
// A placed egg that the player can no longer reach (a new landscape, or a site that has fallen out of the sites ahead)
// is placed again on the next site that qualifies. An egg is never the rails' site: on rails the player finds it on
// the map (the owner's choice), or by taking the rails off. Pure, like the rest of the road: the same save, road and
// frontier give the same eggs, so a read places them as the next write keeps them.

import { hash } from './terrain.js';
import { parseNodeId } from './graph.js';

export const EGGS = Object.freeze({
  bambieshartChance: 0.2, // after each walk, until he has appeared
  bambieshartReturn: 10, // walks after his first conversation before he is back, and then surely
});

// What each egg is: the authored encounter played there, and the legacy dungeon it stands in (with its site and the
// figure that waits there), if any. `hue` is the stand-in figure's colour on the road.
export const EGG = Object.freeze({
  micromort: Object.freeze({
    encounterId: 'micromort_eduardo', dungeon: 'micromort_mountain', site: 'ankle_ledge', figure: 'hiker', hue: 0.07,
    title: 'Halfway up Micromort Mountain',
  }),
  bambieshart: Object.freeze({
    encounterId: 'high_gate_bambieshart', hue: 0.5,
    title: 'A traveller in a faded brocade',
    appearance: 'A tall, stooped traveller in a faded brocade coat, with a face like a kindly wet candle. He stands at the side of the road as though he were a milestone, and whenever you look at him straight, you are not quite sure you have seen him arrive.',
  }),
  bambieshart_dying: Object.freeze({
    encounterId: 'bambieshart_last_wall', dungeon: 'the_kiln', site: 'face_gate', figure: 'fallen', hue: 0.5,
    title: 'Somebody collapsed against a wall',
  }),
});

/** Whether a site stands on mountain ground: the grey highland or the snow above it. */
export const isMountain = (node) => node?.cover === 'highland' || node?.cover === 'snow';

/** The eggs of a save, made whole. */
export function eggsOf(stored) {
  return {
    walks: Number.isSafeInteger(stored?.walks) && stored.walks >= 0 ? stored.walks : 0,
    micromort: stored?.micromort ?? null,
    bambieshart: stored?.bambieshart ?? null,
  };
}

const placedOn = (entry, seed) => Boolean(entry && !entry.done && entry.node && entry.seed === seed);

/** The chance roll of Bambieshart's first appearance after `walks` walks on the road of `seed`: in [0, 1). */
export const bambieshartRoll = (seed, walks) => hash(walks * 13 + 7, walks * 29 - 3, seed + 2441);

/**
 * The eggs once the sites ahead are known: those that qualify are placed, those placed out of reach placed again.
 *
 *   eggs      eggsOf(...)
 *   seed, at  the road's landscape and the site the learner stands at
 *   frontier  the sites ahead, [{ id }], in the road's order
 *   rails     the rails' site (never an egg's), or null
 *   node      the graph's node(id)
 */
export function settleEggs(eggs, { seed, at, frontier, rails, node }) {
  const ids = frontier.map((entry) => entry.id);
  const reachable = (entry) => placedOn(entry, seed) && (entry.node === at || ids.includes(entry.node));
  const next = { ...eggs };
  const taken = new Set(rails ? [rails] : []);
  if (reachable(next.micromort)) taken.add(next.micromort.node);
  if (reachable(next.bambieshart)) taken.add(next.bambieshart.node);
  // A hashed pick among the free candidates, so two eggs seldom share a corner of the map.
  const pick = (candidates, salt) => candidates
    .filter((id) => !taken.has(id))
    .map((id) => { const [i, j] = parseNodeId(id); return { id, order: hash(i * 19 + salt, j * 23 - salt, seed + salt) }; })
    .sort((a, b) => a.order - b.order)[0]?.id ?? null;

  if (!next.micromort?.done && !reachable(next.micromort)) {
    const found = pick(ids.filter((id) => isMountain(node(id))), 2440);
    if (found) { next.micromort = { seed, node: found }; taken.add(found); }
  }

  const b = next.bambieshart;
  if (!b) {
    if (bambieshartRoll(seed, eggs.walks) < EGGS.bambieshartChance) {
      const found = pick(ids, 2442);
      if (found) next.bambieshart = { part: 1, seed, node: found };
    }
  } else if (!b.done && !reachable(b)) {
    const gone = b.part === 1 && !b.node;
    if (!gone || eggs.walks >= b.met + EGGS.bambieshartReturn) {
      const found = pick(ids, gone ? 2443 : 2442);
      if (found) next.bambieshart = gone ? { part: 2, seed, node: found, met: b.met } : { ...b, seed, node: found };
    }
  }
  return next;
}

/** The egg activities of placed eggs on the landscape of `seed`: Map(node id -> { kind: 'egg', egg }). */
export function eggSites(eggs, seed) {
  const out = new Map();
  if (placedOn(eggs.micromort, seed)) out.set(eggs.micromort.node, { kind: 'egg', egg: 'micromort' });
  const b = eggs.bambieshart;
  if (placedOn(b, seed) && !out.has(b.node)) out.set(b.node, { kind: 'egg', egg: b.part === 2 ? 'bambieshart_dying' : 'bambieshart' });
  return out;
}

/** The eggs once the conversation of `egg` is finished. */
export function eggFinished(eggs, egg) {
  if (egg === 'micromort') return { ...eggs, micromort: { done: true } };
  if (egg === 'bambieshart') return { ...eggs, bambieshart: { part: 1, met: eggs.walks } };
  if (egg === 'bambieshart_dying') return { ...eggs, bambieshart: { done: true } };
  return eggs;
}

/** The legacy dungeon an egg stands in, as the road's dungeon entry: { id, name, site: { id, name }, figure }, or null. */
export function eggDungeon(dungeons, egg) {
  const spec = EGG[egg];
  const dungeon = spec?.dungeon ? dungeons?.get(spec.dungeon) : null;
  const site = dungeon?.sites.find((candidate) => candidate.id === spec.site);
  return site ? { id: dungeon.id, name: dungeon.name, level: dungeon.level, site: { id: site.id, name: site.name }, figure: spec.figure } : null;
}

/**
 * The definition of an egg's conversation: the authored encounter, set on the road. `scene` and `road` are what a
 * road conversation carries (learning-service.js and the client read them); the character's own sheet is kept, but
 * for Bambieshart's look, which on his sheet is the High Gate's.
 */
export function eggDefinition({ encounters, dungeons }, { egg, seed, siteName, roadName }) {
  const spec = EGG[egg];
  const base = spec ? encounters.get(spec.encounterId) : null;
  if (!base) throw new Error(`The egg ${egg} has no encounter in this pack.`);
  const dungeon = eggDungeon(dungeons, egg);
  const character = spec.appearance ? Object.freeze({ ...base.character, appearance: spec.appearance }) : base.character;
  const place = dungeon ? `${dungeon.site.name}, ${dungeon.name}` : siteName;
  return Object.freeze({
    ...base,
    character,
    scene: Object.freeze({ name: dungeon ? dungeon.site.name : siteName, place: dungeon ? dungeon.name : roadName, seed }),
    road: Object.freeze({
      kind: 'egg', egg, title: spec.title, unitId: null, unitTitle: null, stageId: null, cefr: null, lessonId: null,
      place, role: character.species, description: character.appearance,
      ...(dungeon ? { dungeon: { id: dungeon.id, name: dungeon.name } } : {}),
    }),
  });
}
