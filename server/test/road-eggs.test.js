// Rounds 249 and 253: the road's special characters (server/src/road/eggs.js). Micromort Mountain takes the first
// site of mountain ground that comes into the sites ahead, and Eduardo waits there in the legacy dungeon; then, on the
// rails, the wine festival at the top. Bambieshart and Celery Man each come with a chance in five after a walk, are
// gone once met, and are back ten walks later and not before. Only a `lead` part is ever the rails' site, and none
// marks the curriculum. Once each, per save slot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain } from '../src/road/terrain.js';
import { createGraph } from '../src/road/graph.js';
import { SPECIALS, chanceRoll, eggDefinition, eggFinished, eggPart, eggSites, eggsOf, isMountain, settleEggs } from '../src/road/eggs.js';
import { moveTo, road, roadRuntime, talkHere, walkOn } from './road-helpers.js';

const graph = createGraph(createTerrain(4242));
const frontierOf = (ids) => ids.map((id) => ({ id }));
// Sites near the start, some of mountain ground and some not.
const near = graph.nodesNear(0, 0, 14);
const mountains = near.filter(isMountain).map((node) => node.id);
const lowland = near.filter((node) => !isMountain(node)).map((node) => node.id);
const settle = (eggs, ids, rails = null, extra = {}) => settleEggs(eggs, { seed: 4242, at: 'nowhere', frontier: frontierOf(ids), rails, node: graph.node, step: 40, ...extra }); // `step`: round 259
const quiet = (walks = 0) => ({ ...eggsOf(null), walks, bambieshart: { done: true }, celery_man: { done: true } });

test('every part of every special character names an encounter, and only a later part waits or leads', () => {
  assert.deepEqual(Object.keys(SPECIALS), ['micromort', 'bambieshart', 'celery_man']);
  for (const spec of Object.values(SPECIALS)) {
    assert.ok(spec.find.chance !== undefined || spec.find.ground === 'mountain');
    spec.parts.forEach((part, index) => {
      assert.ok(part.encounterId && part.title && part.mark && part.result);
      if (index === 0) assert.ok(part.after === undefined && !part.lead, 'a first part comes by its finder');
      else assert.ok(Number.isInteger(part.after), 'a later part says when it comes');
    });
  }
  assert.deepEqual(Object.values(SPECIALS).map((spec) => spec.find.chance ?? null), [null, 0.2, 0.2]);
  // Round 249's saves: the dying Bambieshart by his own name, a Micromort without a part number.
  assert.deepEqual([eggPart({ kind: 'egg', egg: 'bambieshart_dying' }).id, eggPart({ kind: 'egg', egg: 'bambieshart_dying' }).number], ['bambieshart', 2]);
  assert.equal(eggPart({ kind: 'egg', egg: 'micromort' }).part.encounterId, 'micromort_eduardo');
  assert.deepEqual(eggsOf({ walks: 3, micromort: { seed: 1, node: '2,3' } }).micromort, { seed: 1, node: '2,3', part: 1 });
});

test('Micromort Mountain takes a site of mountain ground ahead, never the rails\'; then the festival takes the rails at once', () => {
  assert.ok(mountains.length >= 3 && lowland.length >= 3, `${mountains.length} mountain sites near the start`);
  const none = settle(quiet(), lowland.slice(0, 3));
  assert.equal(none.micromort, null, 'no mountain ahead, no mountain');
  const placed = settle(none, [...lowland.slice(0, 3), mountains[0], mountains[1]], mountains[0]);
  assert.deepEqual(placed.micromort, { part: 1, seed: 4242, node: mountains[1] }, 'the rails\' site is never a first part');
  assert.deepEqual(settle(placed, [mountains[1], mountains[2], mountains[0]]).micromort, placed.micromort, 'placed, it stays');
  assert.deepEqual(settle(placed, [lowland[0], mountains[2]]).micromort, { part: 1, seed: 4242, node: mountains[2] }, 'out of reach, it is placed again');
  // Eduardo helped: the festival is placed on the rails' site at once, and is the rails' site (`lead`).
  const helped = eggFinished({ ...placed, walks: 7 }, { kind: 'egg', egg: 'micromort', part: 1 });
  assert.deepEqual(helped.micromort, { part: 1, met: 7 });
  const festival = settle(helped, lowland.slice(0, 3), lowland[1]);
  assert.deepEqual(festival.micromort, { part: 2, seed: 4242, node: lowland[1], met: 7 });
  assert.deepEqual([...eggSites(festival, 4242)], [[lowland[1], { kind: 'egg', egg: 'micromort', part: 2, lead: true }]]);
  assert.deepEqual(eggFinished(festival, { kind: 'egg', egg: 'micromort', part: 2 }).micromort, { done: true });
  assert.deepEqual(settle({ ...quiet(), micromort: { done: true } }, mountains).micromort, { done: true }, 'done, never again');
  assert.deepEqual([...eggSites(placed, 99)], [], 'a placement belongs to its landscape');
});

test('Micromort Mountain is found only after one conversation with Bambieshart (2026-12-06)', () => {
  const ground = [...lowland.slice(0, 3), mountains[0], mountains[1]];
  assert.equal(settle({ ...quiet(), bambieshart: null }, ground).micromort, null, 'Bambieshart not met: no mountain');
  assert.equal(settle({ ...quiet(), bambieshart: { part: 1, seed: 4242, node: lowland[0] } }, ground).micromort, null, 'placed but not talked to: no mountain');
  const found = settle({ ...quiet(), bambieshart: { part: 1, met: 3 } }, ground).micromort;
  assert.ok(found?.part === 1 && mountains.includes(found.node), `talked to once: the mountain, on mountain ground (${JSON.stringify(found)})`);
});

test('Bambieshart and Celery Man come with a chance in five after a walk, each by its own roll, and are back ten walks after, not before', () => {
  for (const id of ['bambieshart', 'celery_man']) {
    const { salt } = SPECIALS[id];
    let hits = 0;
    for (let seed = 1; seed <= 40; seed += 1) for (let walks = 0; walks < 50; walks += 1) if (chanceRoll(seed, walks, salt) < 0.2) hits += 1;
    assert.ok(Math.abs(hits / 2000 - 0.2) < 0.03, `${id}: ${hits} of 2000 rolls`);
    const only = (walks) => ({ ...eggsOf(null), walks, micromort: { done: true }, ...Object.fromEntries(Object.keys(SPECIALS).filter((other) => other !== id && other !== 'micromort').map((other) => [other, { done: true }])) });
    const lucky = Array.from({ length: 60 }, (unused, walks) => walks).find((walks) => chanceRoll(4242, walks, salt) < 0.2);
    const unlucky = Array.from({ length: 60 }, (unused, walks) => walks).find((walks) => chanceRoll(4242, walks, salt) >= 0.2);
    assert.equal(settle(only(unlucky), lowland.slice(0, 4), lowland[0])[id], null);
    const first = settle(only(lucky), lowland.slice(0, 4), lowland[0])[id];
    assert.equal(first.part, 1);
    assert.ok(lowland.slice(1, 4).includes(first.node), 'at a site ahead, not the rails\'');
    // Round 259 (the owner): Celery Man is not met before 20 conversations of the run are finished, however lucky.
    const floor = SPECIALS[id].find.from ?? 0;
    assert.equal(floor, id === 'celery_man' ? 20 : 0);
    if (floor) {
      for (let step = 0; step < floor; step += 1) assert.equal(settle(only(lucky), lowland.slice(0, 4), lowland[0], { step })[id], null, `${id} met after ${step} conversations`);
      assert.equal(settle(only(lucky), lowland.slice(0, 4), lowland[0], { step: floor })[id].part, 1);
    }
    const gone = { ...only(20), [id]: { part: 1, met: 20 } };
    for (let walks = 20; walks < 30; walks += 1) assert.deepEqual(settle({ ...gone, walks }, lowland.slice(0, 4), lowland[0])[id], { part: 1, met: 20 }, `${id} not back after ${walks - 20} walks`);
    const back = settle({ ...gone, walks: 30 }, lowland.slice(0, 4), lowland[0])[id];
    assert.equal(back.part, 2);
    assert.notEqual(back.node, lowland[0]);
    assert.deepEqual(eggFinished({ ...gone, [id]: back }, { kind: 'egg', egg: id, part: 2 })[id], { done: true });
  }
  // Two placed at once never share a site.
  const both = settle({ ...eggsOf(null), micromort: { done: true }, bambieshart: { part: 1, met: 0 }, celery_man: { part: 1, met: 0 }, walks: 10 }, lowland.slice(0, 4), lowland[0]);
  assert.notEqual(both.bambieshart.node, both.celery_man.node);
});

test('a part whose encounter the pack lacks is never placed', () => {
  const lucky = Array.from({ length: 60 }, (unused, walks) => walks).find((walks) => chanceRoll(4242, walks, SPECIALS.celery_man.salt) < 0.2);
  const eggs = { ...eggsOf(null), walks: lucky, micromort: { done: true }, bambieshart: { done: true } };
  assert.equal(settle(eggs, lowland.slice(0, 4), null, { known: (part) => part.encounterId !== 'celery_man_demo' }).celery_man, null);
});

// Puts a part on a site ahead of the learner (as settleEggs would have) and returns that site.
async function plant(runtime, learnerId, eggs) {
  const view = (await road(runtime, learnerId)).data.road;
  const site = view.frontier.find((entry) => entry.id !== view.rails && entry.offer.kind !== 'egg').id;
  const save = await runtime.storage.load(learnerId);
  save.eggs = { ...eggsOf(save.eggs), ...eggs(site, view.seed) };
  await runtime.storage.save(save);
  return site;
}

test('on the road: Eduardo, then the festival by Continue; Bambieshart twice; Celery Man twice', async (t) => {
  const { runtime, learnerId } = await roadRuntime(t);
  await walkOn(runtime, learnerId);
  await talkHere(runtime, learnerId);
  const none = { bambieshart: { done: true }, celery_man: { done: true } };

  // Micromort Mountain: a site ahead offers Eduardo, in the legacy dungeon, and the rails never lead there.
  const mountain = await plant(runtime, learnerId, (node, seed) => ({ micromort: { part: 1, seed, node }, ...none }));
  let view = (await road(runtime, learnerId)).data;
  const offered = view.road.frontier.find((site) => site.id === mountain);
  assert.deepEqual([offered.offer.kind, offered.offer.egg, offered.offer.mark, offered.offer.dungeon.name, offered.offer.character.name, offered.recommended], ['egg', 'micromort', 'mountain', 'Micromort Mountain', 'Eduardo', false]);
  const before = { step: view.road.step, curriculum: view.curriculum.totals };
  view = (await moveTo(runtime, learnerId, mountain)).data;
  assert.deepEqual(view.road.here.dungeon, { id: 'micromort_mountain', name: 'Micromort Mountain', siteName: 'The Ankle Ledge', siteId: 'ankle_ledge', figure: 'hiker' });
  let turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'micromort_eduardo');
  assert.deepEqual([turn.roadResult.kind, turn.roadResult.egg], ['egg', 'micromort']);
  assert.match(turn.roadResult.line, /festival is up the trail/);
  // Straight on: the rails go to the festival, in the same dungeon.
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.step, before.step + 1, 'it counts as a conversation on the road');
  assert.deepEqual(view.curriculum.totals, before.curriculum, 'and marks nothing in the curriculum');
  const festival = view.road.frontier.find((site) => site.id === view.road.rails);
  assert.deepEqual([festival.offer.egg, festival.offer.part, festival.offer.mark, festival.offer.dungeon.siteName, festival.recommended], ['micromort', 2, 'festival', 'The Wine Festival', true]);
  view = (await moveTo(runtime, learnerId, festival.id)).data;
  assert.deepEqual([view.road.here.dungeon.id, view.road.here.dungeon.siteId, view.road.here.dungeon.figure], ['micromort_mountain', 'wine_festival', 'hiker']);
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'micromort_wine_festival');
  let save = await runtime.storage.load(learnerId);
  assert.deepEqual(save.eggs.micromort, { done: true });
  assert.deepEqual(save.world.completedEncounterIds, [], 'the market\'s list does not grow with the road');

  // Bambieshart, the first time: on the open road, the High Gate's conversation; then gone for ten walks.
  const wanderer = await plant(runtime, learnerId, (node, seed) => ({ bambieshart: { part: 1, seed, node } }));
  view = (await moveTo(runtime, learnerId, wanderer)).data;
  assert.equal(view.road.here.dungeon, null);
  assert.deepEqual([view.road.current.egg, view.road.current.character.name], ['bambieshart', 'Bambieshart']);
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'high_gate_bambieshart');
  assert.ok(turn.encounter.revelation, 'he utters what he knows, as at the High Gate');
  const dyingAhead = (current) => current.road.frontier.find((site) => site.offer.egg === 'bambieshart' && site.offer.part === 2);
  for (let n = 1; n < 10; n += 1) {
    await walkOn(runtime, learnerId);
    assert.equal(dyingAhead((await road(runtime, learnerId)).data), undefined, `not back after ${n} walks`);
  }
  await walkOn(runtime, learnerId);
  await talkHere(runtime, learnerId);
  view = (await road(runtime, learnerId)).data;
  const dying = dyingAhead(view);
  assert.ok(dying, 'back after ten walks');
  // Round 259 (the owner): at the wine festival on Micromort Mountain, against its barrels, not in The Kiln.
  assert.deepEqual([dying.offer.dungeon.name, dying.offer.mark, dying.recommended], ['Micromort Mountain', 'wanderer-fallen', false]);
  view = (await moveTo(runtime, learnerId, dying.id)).data;
  assert.deepEqual([view.road.here.dungeon.id, view.road.here.dungeon.siteId, view.road.here.dungeon.figure], ['micromort_mountain', 'wine_festival', 'slumped']);
  assert.deepEqual(view.road.here.dungeon.spot.at, [-20.1, -177.7]);
  assert.equal(view.road.here.dungeon.spot.faces, Math.PI / 2);
  assert.deepEqual(view.road.here.dungeon.spot.via[0], [-6, -150], 'the way on starts at the festival\'s own site');
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'bambieshart_last_wall');
  save = await runtime.storage.load(learnerId);
  assert.deepEqual(save.eggs.bambieshart, { done: true });

  // Celery Man: a demonstration, then, ten walks later, its end.
  const celery = await plant(runtime, learnerId, (node, seed) => ({ celery_man: { part: 1, seed, node } }));
  view = (await moveTo(runtime, learnerId, celery)).data;
  assert.deepEqual([view.road.current.egg, view.road.current.character.name, view.road.current.title], ['celery_man', 'Celery Man', 'A man in a silver suit']);
  assert.equal(view.road.current.character.look, 'celery');
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'celery_man_demo');
  save = await runtime.storage.load(learnerId);
  save.eggs = { ...save.eggs, celery_man: { part: 1, met: save.eggs.walks - 10 } }; // as if ten walks had passed
  await runtime.storage.save(save);
  view = (await road(runtime, learnerId)).data;
  const end = view.road.frontier.find((site) => site.offer.egg === 'celery_man');
  assert.deepEqual([end.offer.part, end.offer.mark, end.offer.title], [2, 'celery-fading', 'The demonstration ends']);
  assert.equal(end.offer.character.look, 'celery', 'drawn as himself (the owner, 2026-12-01), not a stand-in');
  await moveTo(runtime, learnerId, end.id);
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'celery_man_final');
  save = await runtime.storage.load(learnerId);
  assert.deepEqual(save.eggs.celery_man, { done: true });

  // A new landscape does not bring them back: they are once per save slot.
  const fresh = await runtime.service.resetRoad(learnerId, {});
  assert.ok(fresh.road.frontier.every((site) => site.offer.kind !== 'egg'));
});

test('a part\'s definition is its encounter set on the road, with the part\'s look', () => {
  const content = { encounters: new Map([['micromort_wine_festival', { encounter: { id: 'micromort_wine_festival' }, character: { name: 'Eduardo', species: 'Hiker', appearance: 'on a rock' } }]]), dungeons: new Map([['micromort_mountain', { id: 'micromort_mountain', name: 'Micromort Mountain', level: 'micromort', sites: [{ id: 'wine_festival', name: 'The Wine Festival' }] }]]) };
  const definition = eggDefinition(content, { activity: { kind: 'egg', egg: 'micromort', part: 2 }, seed: 7, siteName: 'The Windy Ridge', roadName: 'The road' });
  assert.deepEqual([definition.road.kind, definition.road.egg, definition.road.part, definition.road.place, definition.scene.name], ['egg', 'micromort', 2, 'The Wine Festival, Micromort Mountain', 'The Wine Festival']);
  assert.match(definition.character.appearance, /long table in the snow/);
});
