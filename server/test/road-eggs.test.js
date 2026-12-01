// Round 249: the road's two easter eggs (server/src/road/eggs.js). Micromort Mountain takes the first site of
// mountain ground that comes into the sites ahead, and Eduardo waits there in the legacy dungeon; Bambieshart comes
// with a chance in five after each walk, is gone once met, and is back, dying, in The Kiln, ten walks later and not
// before. Neither is ever the rails' site, and neither marks the curriculum. Once each, per save slot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain } from '../src/road/terrain.js';
import { createGraph } from '../src/road/graph.js';
import { EGGS, bambieshartRoll, eggSites, eggsOf, isMountain, settleEggs } from '../src/road/eggs.js';
import { moveTo, road, roadRuntime, talkHere, walkOn } from './road-helpers.js';

const graph = createGraph(createTerrain(4242));
const frontierOf = (ids) => ids.map((id) => ({ id }));
// Sites near the start, some of mountain ground and some not.
const near = graph.nodesNear(0, 0, 14);
const mountains = near.filter(isMountain).map((node) => node.id);
const lowland = near.filter((node) => !isMountain(node)).map((node) => node.id);

test('Micromort Mountain takes a site of mountain ground ahead, never the rails\', and keeps it until Eduardo is helped', () => {
  assert.ok(mountains.length >= 3 && lowland.length >= 3, `${mountains.length} mountain sites near the start`);
  const settle = (eggs, ids, rails = null) => settleEggs(eggs, { seed: 4242, at: 'nowhere', frontier: frontierOf(ids), rails, node: graph.node });
  const none = settle(eggsOf(null), lowland.slice(0, 3));
  assert.equal(none.micromort, null, 'no mountain ahead, no mountain');
  const placed = settle(none, [...lowland.slice(0, 3), mountains[0], mountains[1]], mountains[0]);
  assert.deepEqual(placed.micromort, { seed: 4242, node: mountains[1] }, 'the rails\' site is never an egg');
  assert.deepEqual(settle(placed, [mountains[1], mountains[2], mountains[0]]).micromort, placed.micromort, 'placed, it stays');
  const moved = settle(placed, [lowland[0], mountains[2]]);
  assert.deepEqual(moved.micromort, { seed: 4242, node: mountains[2] }, 'out of reach, it is placed again');
  assert.deepEqual(settle({ ...placed, micromort: { done: true } }, mountains).micromort, { done: true }, 'helped once, never again');
  assert.deepEqual([...eggSites(placed, 4242)], [[mountains[1], { kind: 'egg', egg: 'micromort' }]]);
  assert.deepEqual([...eggSites(placed, 99)], [], 'a placement belongs to its landscape');
});

test('Bambieshart comes with a chance in five after a walk, and is back ten walks after he was met, not before', () => {
  let hits = 0;
  for (let seed = 1; seed <= 40; seed += 1) for (let walks = 0; walks < 50; walks += 1) if (bambieshartRoll(seed, walks) < EGGS.bambieshartChance) hits += 1;
  assert.ok(Math.abs(hits / 2000 - 0.2) < 0.03, `${hits} of 2000 rolls`);
  const settle = (eggs) => settleEggs(eggs, { seed: 4242, at: 'nowhere', frontier: frontierOf(lowland.slice(0, 4)), rails: lowland[0], node: graph.node });
  const lucky = Array.from({ length: 60 }, (unused, walks) => walks).find((walks) => bambieshartRoll(4242, walks) < EGGS.bambieshartChance);
  const unlucky = Array.from({ length: 60 }, (unused, walks) => walks).find((walks) => bambieshartRoll(4242, walks) >= EGGS.bambieshartChance);
  assert.equal(settle({ ...eggsOf(null), walks: unlucky }).bambieshart, null);
  const first = settle({ ...eggsOf(null), walks: lucky }).bambieshart;
  assert.equal(first.part, 1);
  assert.ok(lowland.slice(1, 4).includes(first.node), 'at a site ahead, not the rails\'');
  const gone = { ...eggsOf(null), walks: 20, bambieshart: { part: 1, met: 20 } };
  for (let walks = 20; walks < 20 + EGGS.bambieshartReturn; walks += 1) assert.deepEqual(settle({ ...gone, walks }).bambieshart, { part: 1, met: 20 }, `not back after ${walks - 20} walks`);
  const back = settle({ ...gone, walks: 20 + EGGS.bambieshartReturn }).bambieshart;
  assert.equal(back.part, 2);
  assert.deepEqual([...eggSites({ ...gone, bambieshart: back }, 4242)], [[back.node, { kind: 'egg', egg: 'bambieshart_dying' }]]);
  assert.deepEqual(settle({ ...gone, walks: 99, bambieshart: { done: true } }).bambieshart, { done: true });
});

// Puts an egg on a site ahead of the learner (as settleEggs would have) and returns that site.
async function plant(runtime, learnerId, eggs) {
  const view = (await road(runtime, learnerId)).data.road;
  const site = view.frontier.find((entry) => entry.id !== view.rails && entry.offer.kind !== 'egg').id;
  const save = await runtime.storage.load(learnerId);
  save.eggs = { ...eggsOf(save.eggs), ...eggs(site, view.seed) };
  await runtime.storage.save(save);
  return site;
}

test('on the road: Eduardo in Micromort Mountain, then Bambieshart twice, the second time dying in The Kiln', async (t) => {
  const { runtime, learnerId } = await roadRuntime(t);
  await walkOn(runtime, learnerId);
  await talkHere(runtime, learnerId);

  // Micromort Mountain: a site ahead offers Eduardo, in the legacy dungeon, and the rails never lead there.
  const mountain = await plant(runtime, learnerId, (node, seed) => ({ micromort: { seed, node }, bambieshart: { done: true } }));
  let view = (await road(runtime, learnerId)).data;
  const offered = view.road.frontier.find((site) => site.id === mountain);
  assert.deepEqual([offered.offer.kind, offered.offer.egg, offered.offer.dungeon.name, offered.offer.character.name, offered.recommended], ['egg', 'micromort', 'Micromort Mountain', 'Eduardo', false]);
  const before = { step: view.road.step, curriculum: view.curriculum.totals };
  view = (await moveTo(runtime, learnerId, mountain)).data;
  assert.deepEqual(view.road.here.dungeon, { id: 'micromort_mountain', name: 'Micromort Mountain', siteName: 'The Ankle Ledge', siteId: 'ankle_ledge', figure: 'hiker' });
  assert.equal(view.road.current.kind, 'egg');
  let turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'micromort_eduardo');
  assert.deepEqual([turn.roadResult.kind, turn.roadResult.egg], ['egg', 'micromort']);
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.step, before.step + 1, 'it counts as a conversation on the road');
  assert.deepEqual(view.curriculum.totals, before.curriculum, 'and marks nothing in the curriculum');
  assert.equal(view.road.log[0].character, 'Eduardo');
  let save = await runtime.storage.load(learnerId);
  assert.deepEqual(save.eggs.micromort, { done: true });
  assert.deepEqual(save.world.completedEncounterIds, [], 'the market\'s list does not grow with the road');

  // Bambieshart, the first time: on the open road, the High Gate's conversation.
  const wanderer = await plant(runtime, learnerId, (node, seed) => ({ bambieshart: { part: 1, seed, node } }));
  view = (await moveTo(runtime, learnerId, wanderer)).data;
  assert.equal(view.road.here.dungeon, null);
  assert.deepEqual([view.road.current.egg, view.road.current.character.name], ['bambieshart', 'Bambieshart']);
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'high_gate_bambieshart');
  assert.ok(turn.encounter.revelation, 'he utters what he knows, as at the High Gate');
  save = await runtime.storage.load(learnerId);
  const met = save.eggs.bambieshart.met;
  assert.deepEqual(save.eggs.bambieshart, { part: 1, met });

  // Gone for ten walks; then back, at a site ahead, dying in The Kiln.
  const dyingAhead = (current) => current.road.frontier.find((site) => site.offer.egg === 'bambieshart_dying');
  for (let n = 1; n < EGGS.bambieshartReturn; n += 1) {
    view = await walkOn(runtime, learnerId);
    assert.equal(dyingAhead((await road(runtime, learnerId)).data), undefined, `not back after ${n} walks`);
  }
  await walkOn(runtime, learnerId);
  await talkHere(runtime, learnerId);
  view = (await road(runtime, learnerId)).data;
  const dying = dyingAhead(view);
  assert.ok(dying, 'back after ten walks');
  assert.deepEqual([dying.offer.dungeon.name, dying.recommended], ['The Kiln', false]);
  view = (await moveTo(runtime, learnerId, dying.id)).data;
  assert.deepEqual([view.road.here.dungeon.id, view.road.here.dungeon.siteId, view.road.here.dungeon.figure], ['the_kiln', 'face_gate', 'fallen']);
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.encounterId, 'bambieshart_last_wall');
  assert.deepEqual(turn.roadResult.egg, 'bambieshart_dying');
  save = await runtime.storage.load(learnerId);
  assert.deepEqual(save.eggs.bambieshart, { done: true });

  // A new landscape does not bring them back: they are once per save slot.
  const fresh = await runtime.service.resetRoad(learnerId, {});
  assert.ok(fresh.road.frontier.every((site) => site.offer.kind !== 'egg'));
  save = await runtime.storage.load(learnerId);
  assert.deepEqual([save.eggs.micromort, save.eggs.bambieshart], [{ done: true }, { done: true }]);
});
