// Round 213 (issue #23): the pulls. At each change of level the land is pulled down at the sites of the walk: the
// displacement field's geometry (pulls.js), the conversation that triggers it, the event the client plays and reports
// seen, and the developer's jump to a unit that makes it testable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameContent } from '../src/content-loader.js';
import { createTerrain, TALLEST_TREE } from '../src/road/terrain.js';
import { createGraph, GRAPH } from '../src/road/graph.js';
import { ABYSS, PULL, abyssOf, createPull, fogTopOf, pullKey, pullPoints, seaAt, seaShare, siteDepths, SPREAD, spreadDepths, withPulls } from '../src/road/pulls.js';
import { PACING, composeLevelGatePart, emptyProgress, gateDue, jumpProgress, levelAt, levelRose, plan, position, record, stageAt, stageLabel, stageRose } from '../src/road/pacing.js';
import { api } from './helpers.js';
import { moveTo, road, roadRuntime, talkHere } from './road-helpers.js';

// A walk of `count` sites along the ways from the start, by a fixed draw.
function walkOf(graph, count) {
  let state = 7;
  const draw = () => { state = (state * 1103515245 + 12345) & 0x7fffffff; return state / 0x7fffffff; };
  const out = [graph.start];
  const seen = new Set(out);
  let at = graph.start;
  for (let tries = 0; out.length < count && tries < count * 30; tries += 1) {
    const next = graph.neighbours(at).filter((id) => !seen.has(id));
    if (!next.length) { at = out[Math.floor(draw() * out.length)]; continue; }
    at = next[Math.floor(draw() * next.length)];
    out.push(at);
    seen.add(at);
  }
  return out;
}

test('a pull is two of the tallest trees deep', () => {
  assert.equal(TALLEST_TREE, 13);
  assert.equal(PULL.depth, 26);
});

test('every pulled site is exactly its depth lower, the land between is lowered smoothly, and far land is untouched', () => {
  const terrain = createTerrain(4242);
  const graph = createGraph(terrain);
  const sites = walkOf(graph, 60);
  const made = withPulls(terrain, graph, [{ step: 12, depth: PULL.depth, sites }]);
  assert.equal(made.pull.points.filter((point) => !point.spread).length, 60); // round 256: and the sites the void spread to
  for (const id of sites) {
    const [before, after] = [graph.node(id), made.graph.node(id)];
    assert.ok(Math.abs(after.ground - (before.y - PULL.depth)) < 1e-3, `the ground of ${id} is ${before.y - after.ground} m lower`);
    assert.ok(Math.abs(made.terrain.heightAt(before.x, before.z) - (terrain.heightAt(before.x, before.z) - PULL.depth)) < 1e-3);
  }
  // Nowhere is the land raised, and nowhere is it far deeper than a pull.
  let deepest = 0;
  for (const point of made.pull.points) {
    for (let n = 0; n < 40; n += 1) {
      const [x, z] = [point.x + ((n * 37) % 300) - 150, point.z + ((n * 91) % 300) - 150];
      const dip = made.terrain.pullAt(x, z);
      assert.ok(dip <= 0);
      deepest = Math.min(deepest, dip);
    }
  }
  assert.ok(deepest > -PULL.depth * 1.4 && deepest <= -PULL.depth, `the deepest point is ${deepest} m down`);
  // Half way along a walked way the valley is still most of a pull deep: the hollows run together.
  const [a, b] = [graph.node(sites[0]), graph.node(sites[1])];
  assert.ok(made.terrain.pullAt((a.x + b.x) / 2, (a.z + b.z) / 2) < -PULL.depth * 0.5);
  // Beyond the radius of every site nothing has moved.
  const reach = PULL.radius * GRAPH.cell;
  const far = { x: Math.max(...made.pull.points.map((point) => point.x)) + reach + 1, z: 0 };
  assert.equal(made.terrain.pullAt(far.x, far.z), 0);
  assert.equal(made.terrain.heightAt(far.x, far.z), terrain.heightAt(far.x, far.z));
});

test('the pulled land is smooth: no step anywhere along a line through the hollow', () => {
  const terrain = createTerrain(99);
  const graph = createGraph(terrain);
  const { terrain: pulled, pull } = withPulls(terrain, graph, [{ step: 1, depth: PULL.depth, sites: walkOf(graph, 25) }]);
  const from = pull.points[0];
  let previous = pulled.pullAt(from.x - 400, from.z);
  for (let x = from.x - 400; x <= from.x + 400; x += 0.5) {
    const now = pulled.pullAt(x, from.z + 13);
    assert.ok(Math.abs(now - previous) < 0.6, `a step of ${Math.abs(now - previous)} m at ${x}`);
    previous = now;
  }
});

test('round 215: the ground sinks and the sea does not: sunk ground under its level is water, its trees are gone, and the graph does not move', () => {
  const terrain = createTerrain(4242);
  const graph = createGraph(terrain);
  const sites = walkOf(graph, 40);
  const { terrain: pulled, graph: pulledGraph } = withPulls(terrain, graph, [{ step: 1, depth: PULL.depth, sites }]);
  assert.equal(pulled.waterY, terrain.waterY);
  let drowned = 0;
  for (const id of sites) {
    const [before, node] = [graph.node(id), pulledGraph.node(id)];
    assert.ok(Math.abs(node.ground - (before.y - PULL.depth)) < 1e-3, 'the site\'s ground is a pull lower');
    // Where it stands now: on its ground, or on the water when the ground is under it (round 243: the water's
    // surface there, which bends down near the abyss; a site in the abyss is not drowned, it stands on the black).
    const water = pulled.waterAt(node.x, node.z);
    assert.ok(water <= terrain.waterY && water >= Math.min(node.ground, terrain.waterY) - 1e-9);
    assert.equal(node.drowned, node.ground <= water && !node.abyss);
    assert.equal(node.y, Math.max(node.ground, water));
    assert.equal(pulled.surfaceAt(node.x, node.z), node.y);
    assert.equal(pulled.coverAt(node.x, node.z), node.drowned || node.abyss ? 'water' : terrain.coverAt(node.x, node.z, node.ground));
    if (node.drowned) drowned += 1;
    assert.deepEqual([node.x, node.z, node.id, node.cover], [before.x, before.z, id, before.cover]);
    assert.deepEqual(pulledGraph.neighbours(id), graph.neighbours(id));
  }
  // The start of a road is a few metres over the sea: a pull of 26 m drowns it.
  assert.ok(pulledGraph.node(graph.start).drowned, 'the first site of the walk is under water');
  assert.ok(drowned >= 5 && drowned <= sites.length, `${drowned} of ${sites.length} sites are drowned`);
  assert.deepEqual(pulledGraph.pathPoints(sites[0], sites[1]), graph.pathPoints(sites[0], sites[1]));
  assert.equal(pulledGraph.start, graph.start);
  // The trees: none stands on drowned ground, and those left stand as much lower as their ground sank.
  const start = graph.node(graph.start);
  const [cx, cz] = [Math.floor(start.x / 48), Math.floor(start.z / 48)];
  let gone = 0;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const [before, after] = [terrain.treesIn(cx + i, cz + j), pulled.treesIn(cx + i, cz + j)];
    const kept = before.filter((tree) => tree.y + pulled.pullAt(tree.x, tree.z) > terrain.waterY);
    assert.deepEqual(after.map((tree) => [tree.x, tree.z, tree.kind, tree.height]), kept.map((tree) => [tree.x, tree.z, tree.kind, tree.height]));
    after.forEach((tree, n) => assert.ok(tree.y > terrain.waterY && Math.abs(tree.y - (kept[n].y + pulled.pullAt(tree.x, tree.z))) < 1e-9));
    for (const plant of pulled.undergrowthIn(cx + i, cz + j)) assert.ok(plant.y > terrain.waterY);
    gone += before.length - after.length;
  }
  assert.ok(gone > 0, 'trees round the start were drowned');
});

test('the same seed and the same pulls give the same ground; no pulls give the land as it was', () => {
  const pulled = [{ step: 3, depth: PULL.depth, sites: walkOf(createGraph(createTerrain(7)), 15) }];
  const make = () => { const terrain = createTerrain(7); return withPulls(terrain, createGraph(terrain), pulled).terrain; };
  const [one, two] = [make(), make()];
  for (let n = 0; n < 200; n += 1) assert.equal(one.heightAt(n * 7.3 - 300, n * 3.1 - 200), two.heightAt(n * 7.3 - 300, n * 3.1 - 200));
  const terrain = createTerrain(7);
  const graph = createGraph(terrain);
  const none = withPulls(terrain, graph, []);
  assert.equal(none.terrain, terrain);
  assert.equal(none.graph, graph);
  assert.equal(none.pull, null);
  assert.equal(createPull([]).pullAt(10, 10), 0);
  assert.notEqual(pullKey(pulled), pullKey([]));
});

test('each later pull draws the earlier sites down again, with no limit (round 243: the stitchings add up)', () => {
  const depths = siteDepths([{ step: 1, depth: 26, sites: ['0,0', '0,1'] }, { step: 9, depth: 26, sites: ['1,1'] }]);
  assert.deepEqual([...depths], [['1,1', 26], ['0,0', 52], ['0,1', 52]]);
  // A site of the first stitching has sunk N times after N of them.
  const many = siteDepths(Array.from({ length: 6 }, (unused, n) => ({ step: n, depth: 26, sites: [`${n},0`] })));
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => many.get(`${n},0`)), [156, 130, 104, 78, 52, 26]);
  assert.equal(PULL.limit, undefined);
  const graph = createGraph(createTerrain(4242));
  const points = pullPoints(graph, [{ step: 1, depth: 26, sites: [graph.start, '9999999,9999999x'] }]);
  assert.deepEqual(points.filter((point) => !point.spread).map((point) => point.id), [graph.start], 'a site that does not exist is left out');
});

test('round 256: the void spreads, by hops from the stitched sites first and by what has sunk beside them second', () => {
  const terrain = createTerrain(4242);
  const graph = createGraph(terrain);
  const walk = walkOf(graph, 12);
  const first = { step: 1, depth: PULL.depth, sites: walk };
  const hops = new Map(walk.map((id) => [id, 0]));
  let ring = [...walk];
  for (let h = 1; h <= 6; h += 1) { const next = []; for (const id of ring) for (const other of graph.neighbours(id)) if (!hops.has(other)) { hops.set(other, h); next.push(other); } ring = next; }
  const mean = (depths, h) => { const ids = [...hops].filter(([, value]) => value === h).map(([id]) => id); return ids.reduce((sum, id) => sum + (depths.get(id) ?? 0), 0) / ids.length; };
  // One pull: the stitched sites by its depth, their neighbours by SPREAD.near of it, less with each hop, none past SPREAD.hops.
  const one = spreadDepths(graph, [first]);
  for (const id of walk) assert.equal(one.get(id), PULL.depth);
  const byHop = [1, 2, 3, 4].map((h) => mean(one, h));
  assert.ok(Math.abs(byHop[0] - SPREAD.near * PULL.depth) < 1e-9 && byHop[0] > byHop[1] && byHop[1] > byHop[2] && byHop[2] > 0, `${byHop}`);
  assert.equal(byHop[3], 0, 'nothing four hops out after one pull');
  // Later pulls elsewhere: the ring beside the first walk goes on sinking (the chain), and the dark goes further out.
  const far = { step: 2, depth: PULL.depth, sites: [] };
  const three = spreadDepths(graph, [first, far, { ...far, step: 3 }, { ...far, step: 4 }, { ...far, step: 5 }]);
  for (const id of walk) assert.equal(three.get(id), 5 * PULL.depth, 'a stitched site keeps exactly its pulls');
  assert.ok(mean(three, 1) > mean(one, 1) && mean(three, 2) > mean(one, 2), 'the chain deepens the rings');
  assert.ok(mean(three, 4) > 0, 'the dark has gone out past SPREAD.hops by the fifth pull');
  assert.ok([1, 2, 3, 4].every((h) => mean(three, h) < mean(three, h - 1)), 'deepest nearest the walk');
  // The points of the field: the stitched first, then the spread, exact at each; deterministic.
  const points = pullPoints(graph, [first, far]);
  assert.deepEqual(points.slice(0, walk.length).map((point) => point.spread ?? false), walk.map(() => false));
  assert.ok(points.slice(walk.length).every((point) => point.spread));
  assert.deepEqual(pullPoints(graph, [first, far]), points);
  const land = withPulls(terrain, graph, [first, far]);
  // Exact at each stitched site; at a site the void spread to, the spread on top of the stitched sites' hollow.
  const stitchedOnly = withPulls(terrain, graph, [first, far].map((pull) => pull), { extra: points.filter((point) => !point.spread) });
  for (const point of points) {
    const dip = land.terrain.pullAt(point.x, point.z);
    if (!point.spread) assert.ok(Math.abs(dip + point.depth) < 1e-3, `${point.id} ${dip} ${point.depth}`);
    else assert.ok(dip < stitchedOnly.terrain.pullAt(point.x, point.z) - point.depth * 0.5, `${point.id}: the spread takes it lower`);
  }
});

test('round 256: a site stitched after the land round it had sunk goes a pull lower, never back up (Codex critique 2, finding 1)', () => {
  const terrain = createTerrain(4242);
  const graph = createGraph(terrain);
  const [a, b] = [graph.start, graph.neighbours(graph.start)[0]];
  const five = Array.from({ length: 5 }, (unused, k) => ({ step: k, depth: PULL.depth, sites: [a] }));
  const before = withPulls(terrain, graph, five).graph.node(b).ground;
  const after = withPulls(terrain, graph, [...five, { step: 5, depth: PULL.depth, sites: [b] }]).graph.node(b).ground;
  assert.ok(graph.node(b).y - before > PULL.depth, `the neighbour had sunk ${graph.node(b).y - before} m`);
  assert.ok(Math.abs(before - PULL.depth - after) < 1e-3, `stitched, it went from ${before} to ${after}`);
  // Over a walk stitched a piece at a time, no lowered site ever comes back up.
  const sites = walkOf(graph, 60);
  const pulls = Array.from({ length: 5 }, (unused, k) => ({ step: k, depth: PULL.depth, sites: sites.slice(k * 12, (k + 1) * 12) }));
  let was = new Map();
  for (let k = 1; k <= pulls.length; k += 1) {
    const made = withPulls(terrain, graph, pulls.slice(0, k));
    for (const [id, ground] of was) assert.ok(made.graph.node(id).ground <= ground + 1e-6, `${id} rose ${made.graph.node(id).ground - ground} m at pull ${k}`);
    was = new Map(made.pull.points.map((point) => [point.id, made.graph.node(point.id).ground]));
  }
});

test('the level is the stage of the unit the learner is in, and a gate owed belongs to the units it closes', () => {
  const { curriculum } = loadGameContent({ language: 'it' });
  const a2 = curriculum.units.findIndex((unit) => curriculum.stages.find((stage) => stage.id === unit.stageId).cefr === 'A2');
  assert.equal(a2, 12);
  assert.equal(levelAt(curriculum, emptyProgress(), { streamlined: true }), 'A1');
  // Streamlined: the last unit of A1 done, its gate owed: still A1. The gate's last conversation played: A2.
  // Round 251: the gate that ends a level has PACING.levelGateParts conversations; the last is over units 11 and 12.
  const owed = jumpProgress(curriculum, emptyProgress(), { index: a2 - 1, gate: true, streamlined: true, step: 20 });
  assert.deepEqual([gateDue(curriculum, owed).part, gateDue(curriculum, owed).partUnitIds], [PACING.levelGateParts - 1, [curriculum.units[a2 - 2].id, curriculum.units[a2 - 1].id]]);
  assert.equal(levelAt(curriculum, owed, { streamlined: true }), 'A1');
  const through = jumpProgress(curriculum, emptyProgress(), { index: a2, streamlined: true, step: 20 });
  assert.equal(gateDue(curriculum, through), null);
  assert.equal(position(curriculum, through).unit.id, curriculum.units[a2].id);
  assert.equal(levelAt(curriculum, through, { streamlined: true }), 'A2');
  // The full pacing: the unit's own gate is the last thing of A1.
  const gate = jumpProgress(curriculum, emptyProgress(), { index: a2 - 1, gate: true, streamlined: false, step: 20 });
  assert.equal(levelAt(curriculum, gate), 'A1');
  assert.equal(plan(curriculum, gate, 20)[0].kind, 'checkpoint');
  assert.equal(levelAt(curriculum, jumpProgress(curriculum, emptyProgress(), { index: curriculum.units.length - 1, streamlined: true }), { streamlined: true }), 'B1');
  assert.ok(levelRose(curriculum, 'A1', 'A2') && levelRose(curriculum, 'A2', 'B1') && !levelRose(curriculum, 'A2', 'A2') && !levelRose(curriculum, 'B1', 'A1'));
});

const jump = (runtime, learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (runtime, learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });

test('the developer\'s jump puts the learner down at a unit, and at a gate', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t, { streamlined: true });
  const units = content.curriculum.units;
  let view = (await jump(runtime, learnerId, { unitId: units[13].id })).data;
  assert.deepEqual([view.curriculum.position.unitId, view.curriculum.position.cefr, view.curriculum.totals.unitsDone], [units[13].id, 'A2', 13]);
  assert.deepEqual([view.road.current.kind, view.road.current.unitId], ['unit', units[13].id]);
  assert.equal(view.road.event, null, 'a jump pulls nothing');
  assert.deepEqual(view.road.pulled, []);
  // Back to the start.
  view = (await jump(runtime, learnerId, { unitId: units[0].id })).data;
  assert.deepEqual([view.curriculum.position.unitId, view.curriculum.totals.unitsDone, view.road.current.unitId], [units[0].id, 0, units[0].id]);
  // At a gate: nobody waits here; the gate is a walk away, in its old place, at its last conversation.
  view = (await jump(runtime, learnerId, { unitId: units[11].id, gate: true })).data;
  assert.equal(view.road.current, null);
  assert.equal(view.road.gate.hops, 0);
  const offer = view.road.frontier.find((site) => site.id === view.road.rails).offer;
  assert.equal(offer.kind, 'gate');
  assert.ok(offer.dungeon);
  assert.equal((await jump(runtime, learnerId, { unitId: 'no_such_unit' })).status, 400);
  assert.equal((await jump(runtime, learnerId, { unitId: units[10].id, gate: true })).status, 400, 'no gate closes the eleventh unit');
});

test('round 243: every change of stage is a pull, within a level too', async (t) => {
  const { curriculum } = loadGameContent({ language: 'it' });
  assert.deepEqual(curriculum.stages.map((stage) => stageLabel(curriculum, stage)), ['A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2']);
  const [first, second] = curriculum.stages;
  assert.ok(stageRose(curriculum, first, second) && !stageRose(curriculum, second, first) && !stageRose(curriculum, first, first));
  assert.equal(stageAt(curriculum, emptyProgress(), { streamlined: true }).id, first.id);
  // Streamlined: the gate that closes the first stage is still of that stage until its last conversation is played.
  const last = curriculum.units.findIndex((unit) => unit.stageId === second.id) - 1;
  const owed = jumpProgress(curriculum, emptyProgress(), { index: last, gate: true, streamlined: true, step: 9 });
  assert.equal(stageAt(curriculum, owed, { streamlined: true }).id, first.id);
  assert.equal(stageAt(curriculum, jumpProgress(curriculum, emptyProgress(), { index: last + 1, streamlined: true, step: 9 }), { streamlined: true }).id, second.id);
  // Played: the last conversation of that gate pulls the land, from A1.1 to A1.2.
  const { runtime, learnerId } = await roadRuntime(t, { streamlined: true });
  await talkHere(runtime, learnerId);
  let view = (await jump(runtime, learnerId, { unitId: curriculum.units[last].id, gate: true })).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  const turn = await talkHere(runtime, learnerId);
  assert.deepEqual(turn.roadResult.worldEvent, { kind: 'pull', number: 1, from: 'A1.1', to: 'A1.2' });
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.curriculum.position.cefr, 'A1');
  assert.equal(view.road.event.pull.to, 'A1.2');
  // A gate inside a stage (after the third unit) pulls nothing.
  const other = await roadRuntime(t, { streamlined: true });
  view = (await jump(other.runtime, other.learnerId, { unitId: curriculum.units[2].id, gate: true })).data;
  await moveTo(other.runtime, other.learnerId, view.road.rails);
  assert.equal((await talkHere(other.runtime, other.learnerId)).roadResult.worldEvent, undefined);
});

test('round 243: the abyss: where the land was pulled 50 m under the sea the sea is gone, it bends down to the pit\'s edge, and a fog lies at the bottom', () => {
  // The sea's way down: nothing before the lip, all the way at the abyss's edge and beyond, and only downward.
  assert.equal(seaShare(0), 0);
  assert.equal(seaShare(ABYSS.depth - ABYSS.lip), 0);
  assert.equal(seaShare(ABYSS.depth), 1);
  assert.equal(seaShare(ABYSS.depth + 80), 1);
  for (let under = 0.25; under <= ABYSS.depth; under += 0.25) assert.ok(seaShare(under) >= seaShare(under - 0.25) && seaShare(under) <= 1);
  // The sea's surface is never under its bed, level before the lip, and on the bed in the abyss; dry land has none.
  assert.equal(seaAt(10, -30, 0), 0);
  assert.equal(seaAt(ABYSS.depth, -70, 0), -70);
  assert.ok(seaAt(ABYSS.depth - 2, -60, 0) < 0 && seaAt(ABYSS.depth - 2, -60, 0) > -60);
  assert.equal(seaAt(ABYSS.depth + 5, 3, 0), 0);
  // The fog: a band over the lowest pulled site, and none while that site is not yet in the abyss.
  assert.equal(fogTopOf(-40, 0), null);
  assert.equal(fogTopOf(-70, 0), -70 + ABYSS.fog.band);
  assert.equal(fogTopOf(-96, 0), fogTopOf(-70, 0) - 26, 'it sinks as far as the land does');
  const terrain = createTerrain(4242);
  const graph = createGraph(terrain);
  const sites = walkOf(graph, 12);
  const start = graph.node(graph.start);
  // A land with no pulls has no abyss, and its sea is level.
  const plain = abyssOf(terrain);
  assert.deepEqual([plain.abyssAt(start.x, start.z), plain.waterAt(start.x, start.z), plain.fogTop], [false, terrain.waterY, null]);
  assert.ok(plain.underAt(start.x, start.z) < 0, 'dry land is over the sea');
  // The pulls add up: the start, some metres over the sea, is drowned by one and by two, and in the abyss after three.
  const lands = [1, 2, 3, 4].map((count) => withPulls(terrain, graph, Array.from({ length: count }, (unused, n) => ({ step: n + 1, depth: PULL.depth, sites: n === 0 ? sites : [] }))));
  lands.forEach((land, n) => {
    const node = land.graph.node(graph.start);
    assert.ok(Math.abs(node.ground - (start.y - (n + 1) * PULL.depth)) < 1e-3, `after ${n + 1} pulls the first site's ground is ${n + 1} pulls lower`);
    assert.ok(Math.abs(land.terrain.underAt(start.x, start.z) - ((n + 1) * PULL.depth - (start.y - terrain.waterY))) < 1e-3);
  });
  assert.deepEqual(lands.map((land) => land.graph.node(graph.start).abyss), [false, false, true, true]);
  assert.deepEqual(lands.map((land) => land.graph.node(graph.start).drowned), [true, true, false, false]);
  assert.deepEqual(lands.slice(0, 2).map((land) => land.terrain.abyss.fogTop), [null, null]);
  const [third, fourth] = [lands[2], lands[3]];
  const node = third.graph.node(graph.start);
  assert.equal(node.y, node.ground, 'in the abyss a site stands on its ground: the sea is gone');
  assert.equal(third.terrain.surfaceAt(start.x, start.z), node.y);
  // The fog's top is a band over the lowest site, and a pull lower after the next stitching.
  const lowest = Math.min(...sites.map((id) => third.graph.node(id).ground));
  assert.ok(Math.abs(third.terrain.abyss.fogTop - (lowest + ABYSS.fog.band)) < 1e-3);
  assert.ok(Math.abs(fourth.terrain.abyss.fogTop - (third.terrain.abyss.fogTop - PULL.depth)) < 1e-3, 'the fog sinks lower with each stitching');
  assert.ok(third.terrain.abyss.fogTop < terrain.waterY - ABYSS.depth);
  // Along a line out of the abyss: the surface is continuous (the water comes down to the ground at the pit's edge,
  // and up to the sea's level beyond the lip), and the abyss is exactly where the land's surface is ABYSS.depth under.
  let previous = null;
  let [inAbyss, onLip, level] = [0, 0, 0];
  for (let d = 0; d <= 700; d += 0.5) {
    const [x, z] = [start.x + d * 0.8, start.z - d * 0.6];
    const under = third.terrain.underAt(x, z);
    const [ground, water, surface] = [third.terrain.heightAt(x, z), third.terrain.waterAt(x, z), third.terrain.surfaceAt(x, z)];
    assert.equal(third.terrain.abyssAt(x, z), under >= ABYSS.depth);
    assert.ok(water >= ground - 1e-9 || ground > terrain.waterY, 'the sea is never under its bed');
    if (under >= ABYSS.depth) { inAbyss += 1; assert.equal(surface, ground); }
    else if (under > ABYSS.depth - ABYSS.lip) { onLip += 1; assert.ok(water < terrain.waterY && surface === water); }
    else { level += 1; assert.equal(water, terrain.waterY); }
    // (At the pit's edge the sea falls steeply, as at a weir: some metres in half a metre, and no break.)
    if (previous !== null) assert.ok(Math.abs(surface - previous) < 14, `no break in the surface at ${d} m (${previous} to ${surface})`);
    previous = surface;
  }
  assert.ok(inAbyss > 20 && onLip > 3 && level > 100, `${inAbyss} in the abyss, ${onLip} on its lip, ${level} beyond`);
});

test('the conversation that takes the learner from A1 to A2 pulls the land at the sites of the walk, once; the event is the road\'s until it is seen', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t, { streamlined: true });
  const units = content.curriculum.units;
  // A conversation finished at the start, one more a walk on, and a third site walked to and left unfinished; none
  // is a change of level.
  let view = (await road(runtime, learnerId)).data;
  const start = view.road.at;
  let turn = await talkHere(runtime, learnerId);
  assert.equal(turn.roadResult.worldEvent, undefined);
  view = (await moveTo(runtime, learnerId, (await road(runtime, learnerId)).data.road.rails)).data;
  const second = view.road.at;
  await talkHere(runtime, learnerId);
  view = (await moveTo(runtime, learnerId, (await road(runtime, learnerId)).data.road.rails)).data;
  const unfinished = view.road.at;
  // The last unit of A1: the gate of its three units, at its last conversation.
  view = (await jump(runtime, learnerId, { unitId: units[11].id, gate: true })).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  assert.ok(view.road.here.dungeon, 'the gate is in an old place');
  const gateSite = view.road.at;
  turn = await talkHere(runtime, learnerId);
  assert.deepEqual(turn.roadResult.worldEvent, { kind: 'pull', number: 1, from: 'A1.2', to: 'A2.1' });
  assert.equal(turn.roadResult.kind, 'gate');
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.curriculum.position.cefr, 'A2');
  // The pull is in the save, but the land shown is not pulled until the event has been watched.
  assert.deepEqual(view.road.pulled, []);
  // Round 215: the pull takes the sites whose conversation was finished, in that order, and not the one only walked to.
  assert.deepEqual(view.road.event, { kind: 'pull', number: 1, pull: { step: view.road.step, depth: PULL.depth, sites: [start, second, gateSite], from: 'A1.2', to: 'A2.1' } });
  assert.ok(!view.road.event.pull.sites.includes(unfinished) && (await runtime.service.getRoadWalk(learnerId)).walk.nodes.includes(unfinished));
  // A reload before it is watched: it is still owed.
  assert.equal((await road(runtime, learnerId)).data.road.event.number, 1);
  view = (await seen(runtime, learnerId, 1)).data;
  assert.equal(view.road.event, null);
  assert.deepEqual(view.road.pulled.map((pull) => pull.sites), [[start, second, gateSite]]);
  // Seen twice, or a number that is no event: nothing changes.
  assert.deepEqual((await seen(runtime, learnerId, 1)).data.road.pulled, view.road.pulled);
  assert.deepEqual((await seen(runtime, learnerId, 5)).data.road.pulled, view.road.pulled);
  assert.equal((await seen(runtime, learnerId, 'x')).status, 400);
  // The next conversation (the first unit of A2) is no change of level: nothing more is pulled.
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  turn = await talkHere(runtime, learnerId);
  assert.equal(turn.roadResult.worldEvent, undefined);
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.event, null);
  assert.equal(view.road.pulled.length, 1);
  // The save reads back whole (the storage's check of a road takes the pulls).
  const again = await runtime.service.loadEnvelope(learnerId);
  assert.deepEqual([again.road.pulled.length, again.road.pullsSeen], [1, 1]);
  // The second change of level takes the sites walked since, and the first ones sink again.
  view = (await jump(runtime, learnerId, { unitId: units[23].id, gate: true })).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  turn = await talkHere(runtime, learnerId);
  assert.deepEqual(turn.roadResult.worldEvent, { kind: 'pull', number: 2, from: 'A2.2', to: 'B1.1' });
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.event.number, 2);
  assert.ok(view.road.event.pull.sites.length >= 1 && !view.road.event.pull.sites.includes(start));
  view = (await seen(runtime, learnerId, 2)).data;
  assert.equal(siteDepths(view.road.pulled).get(start), 2 * PULL.depth);
  // The developer can forget the pulls, to watch one again.
  view = (await jump(runtime, learnerId, { unitId: units[11].id, gate: true, unpull: true })).data;
  assert.deepEqual([view.road.pulled, view.road.event], [[], null]);
});

test('the full pacing pulls at the gate of the last unit of a level', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t); // streamlined off
  const units = content.curriculum.units;
  let view = (await jump(runtime, learnerId, { unitId: units[11].id, gate: true })).data;
  assert.equal(view.road.current, null);
  const gate = view.road.frontier.find((site) => site.offer.kind === 'checkpoint');
  assert.ok(gate, 'the unit\'s gate is offered');
  await moveTo(runtime, learnerId, gate.id);
  const turn = await talkHere(runtime, learnerId);
  assert.equal(turn.roadResult.passed, true);
  assert.deepEqual(turn.roadResult.worldEvent, { kind: 'pull', number: 1, from: 'A1.2', to: 'A2.1' });
  view = (await road(runtime, learnerId)).data;
  // The start was only stood at (the jump put the gate first): the gate's site alone is pulled.
  assert.deepEqual(view.road.event.pull.sites, [view.road.at]);
});

// Round 251: the gate that ends a level is the level's own: five conversations over all its units (12 in A1: runs of
// 2, 3, 2, 3, 2), three objectives each, from different units and lessons; the jump can stand before its first.
test('the gate that ends a level has five conversations over all the level\'s units', () => {
  const { curriculum } = loadGameContent({ language: 'it' });
  const before = jumpProgress(curriculum, emptyProgress(), { index: 11, gate: true, first: true, streamlined: true, step: 20 });
  let progress = before;
  const seenUnits = [];
  for (let part = 0; part < PACING.levelGateParts; part += 1) {
    const due = gateDue(curriculum, progress);
    assert.deepEqual([due.kind, due.part, due.parts, due.level, due.gateId], ['gate', part, 5, 'A1', curriculum.units[11].id]);
    assert.equal(due.unitIds.length, 12);
    const picks = composeLevelGatePart(curriculum, due.partUnitIds);
    assert.equal(picks.length, 3);
    for (const [lessonId] of picks) assert.ok(due.partUnitIds.includes(curriculum.lessonsById.get(lessonId).unit.id));
    assert.equal(new Set(picks.map(([lessonId]) => lessonId)).size, 3, 'three lessons');
    seenUnits.push(...due.partUnitIds);
    assert.equal(levelAt(curriculum, progress, { streamlined: true }), 'A1');
    progress = record(progress, { ...due, picks }, 1, 20 + part);
  }
  assert.deepEqual(seenUnits, curriculum.units.slice(0, 12).map((unit) => unit.id), 'every unit of A1, once, in order');
  assert.equal(gateDue(curriculum, progress), null);
  assert.equal(levelAt(curriculum, progress, { streamlined: true }), 'A2');
  // The other gates keep their three conversations.
  const third = gateDue(curriculum, jumpProgress(curriculum, emptyProgress(), { index: 2, gate: true, first: true, streamlined: true, step: 1 }));
  assert.deepEqual([third.part, third.parts, third.unitIds.length], [0, undefined, 3]);
});
