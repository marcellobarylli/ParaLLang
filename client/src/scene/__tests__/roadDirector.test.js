// @vitest-environment node
// Round 144: the road's camera. It arrives from the sky, glides along a way and holds at a site without ever going
// under the ground or the water, joins its states without a jump, and steps in as a conversation goes on.
import { NINJA_LEAP } from '../leap.js';
import { expect, test } from 'vitest';
import { ROAD_CAMERA, createRoadDirector } from '../roadDirector.js';
import { createTerrain } from '../../../../server/src/road/terrain.js';
import { createGraph } from '../../../../server/src/road/graph.js';

const terrain = createTerrain(4242);
const graph = createGraph(terrain);
const start = graph.node(graph.start);
const nextId = graph.neighbours(start.id)[0];
const next = graph.node(nextId);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const make = () => createRoadDirector({ heightAt: terrain.heightAt, waterY: terrain.waterY });
const above = (pose) => pose.position[1] - Math.max(terrain.heightAt(pose.position[0], pose.position[2]), terrain.waterY);

function run(director, seconds, check = () => {}) {
  let previous = director.pose;
  for (let t = 0; t < seconds; t += 1 / 30) {
    const pose = director.update(1 / 30);
    check(pose, previous);
    previous = pose;
  }
  return previous;
}

test('it arrives from the sky and holds a few steps from the site, looking at it', () => {
  const director = make();
  director.arrive(start);
  expect(director.arrived).toBe(false);
  expect(director.pose.position[1]).toBeGreaterThan(start.y + 30);
  run(director, ROAD_CAMERA.arrive + 0.2, (pose, previous) => {
    expect(above(pose)).toBeGreaterThan(1);
    expect(distance(pose.position, previous.position)).toBeLessThan(4);
  });
  expect([director.mode, director.arrived]).toEqual(['hold', true]);
  const pose = director.update(1 / 30);
  // Round 247: back by what the view must hold (ROAD_CAMERA.frame), looking over the figure's middle.
  expect(Math.hypot(pose.position[0] - start.x, pose.position[2] - start.z)).toBeCloseTo(director.framing.distance, 0);
  expect(pose.target[0]).toBeCloseTo(start.x, 0);
  expect(pose.target[1]).toBeCloseTo(start.y + director.framing.aim, 0);
});

test('a glide follows the way, stays above the ground, takes a few seconds and ends at the next site without a jump', () => {
  const director = make();
  director.stand(start);
  const points = graph.pathPoints(start.id, nextId);
  director.travel(points, next);
  expect([director.mode, director.arrived]).toEqual(['travel', false]);
  let seconds = 0;
  let highest = 0;
  while (!director.arrived && seconds < 20) {
    const before = director.pose;
    const pose = director.update(1 / 30);
    seconds += 1 / 30;
    expect(above(pose)).toBeGreaterThan(1.2);
    expect(distance(pose.position, before.position)).toBeLessThan(2.2); // no jump between frames
    highest = Math.max(highest, above(pose));
  }
  expect(seconds).toBeGreaterThanOrEqual(ROAD_CAMERA.travel.min - 0.1);
  expect(seconds).toBeLessThanOrEqual(ROAD_CAMERA.travel.max + 0.1);
  // Round 191: it keeps near the conversation's height, eye height over the ground, and does not fly up.
  expect(highest).toBeLessThan(ROAD_CAMERA.eye + ROAD_CAMERA.bob.height + 4);
  run(director, 2.5, (pose, previous) => expect(distance(pose.position, previous.position)).toBeLessThan(1));
  const pose = director.update(1 / 30);
  expect(Math.hypot(pose.position[0] - next.x, pose.position[2] - next.z)).toBeLessThan(director.framing.distance + 0.8);
  expect(pose.target[0]).toBeCloseTo(next.x, 0);
});

test('closed objectives step the camera in; with nobody to talk to it wanders round the site and comes back', () => {
  const director = make();
  director.stand(start);
  const far = Math.hypot(director.pose.position[0] - start.x, director.pose.position[2] - start.z);
  director.engage(1);
  const near = run(director, 4);
  expect(Math.hypot(near.position[0] - start.x, near.position[2] - start.z)).toBeLessThan(far * 0.93); // round 247: a small step in
  director.engage(0);
  director.wander();
  expect(director.mode).toBe('wander');
  const turned = run(director, 6, (pose, previous) => { expect(distance(pose.position, previous.position)).toBeLessThan(1); expect(above(pose)).toBeGreaterThan(1.2); });
  expect(Math.hypot(turned.position[0] - start.x, turned.position[2] - start.z)).toBeGreaterThan(director.framing.distance - 0.5);
  director.face();
  run(director, 3, (pose, previous) => expect(distance(pose.position, previous.position)).toBeLessThan(1));
  expect(director.mode).toBe('hold');
  director.skip();
  expect(director.arrived).toBe(true);
});

// Round 175: the title screen: far over the site, above the clouds, turning slowly; then the zoom down to it.
test('the title stands far over the site and turns round it; the start zooms down to the hold without a jump or a dip under the ground', async () => {
  const { titleDistance } = await import('../roadDirector.js');
  expect(titleDistance(0.46)).toBe(ROAD_CAMERA.title.distance[1]); // a phone held upright: as far as it goes
  expect(titleDistance(16 / 9)).toBeCloseTo(ROAD_CAMERA.title.across / (2 * Math.tan(Math.PI / 6)), 5);
  const director = make();
  director.title(start, { distance: 1800 });
  expect(director.mode).toBe('title');
  expect(director.arrived).toBe(false);
  const first = director.pose;
  expect(distance(first.position, first.target)).toBeCloseTo(1800, 3);
  expect(above(first)).toBeGreaterThan(1000); // over the clouds (EFFECTS.high.altitude is 330 m)
  const later = run(director, 30);
  expect(distance(later.position, later.target)).toBeCloseTo(1800, 3);
  const turned = Math.atan2(later.position[2] - start.z, later.position[0] - start.x) - Math.atan2(first.position[2] - start.z, first.position[0] - start.x);
  expect(Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)))).toBeCloseTo((30 / ROAD_CAMERA.title.period) * Math.PI * 2, 1);
  expect(director.mode).toBe('title'); // it turns until the start

  director.arrive(start);
  expect(director.mode).toBe('descend');
  let worst = Infinity;
  const end = run(director, ROAD_CAMERA.title.descend + 2.5, (pose, previous) => {
    worst = Math.min(worst, above(pose));
    expect(distance(pose.position, previous.position)).toBeLessThan(120); // no jump (the first moments fall fast)
  });
  expect(worst).toBeGreaterThan(ROAD_CAMERA.eye - 0.01);
  expect(director.arrived).toBe(true);
  expect(director.mode).toBe('hold');
  expect(distance(end.position, end.target)).toBeLessThan(director.framing.distance + 1);
});

// Round 176: a glide along a smoothed walk of several ways keeps clear of the ground and rises and sinks without jolts.
test('a glide along the shortest walk is smooth in height as well as in plan, and never under the ground', async () => {
  const { travelLine } = await import('../roadPath.js');
  const here = graph.node(graph.start);
  const far = graph.nodesNear(here.x, here.z, 3).map((node) => node.id).find((id) => id !== graph.start && (graph.route(graph.start, id)?.length ?? 0) >= 4);
  const { points } = travelLine(graph, graph.start, far);
  const director = make();
  director.stand(here);
  director.travel(points, graph.node(far));
  const heights = [];
  run(director, ROAD_CAMERA.travel.max + 3, (pose) => {
    expect(above(pose)).toBeGreaterThan(ROAD_CAMERA.eye - ROAD_CAMERA.clearance.dip - 0.01); // round 247: a little under eye height over a bump
    if (director.mode === 'travel') { heights.push(pose.position[1]); expect(above(pose)).toBeLessThan(ROAD_CAMERA.eye + ROAD_CAMERA.clearance.cap + 0.3); }
  });
  // Vertical acceleration, per frame squared: a jolt would be a spike. Round 259: the line keeps to the ways now, over
  // their own ground (round 176's 16 m smoothing rode over a smoother line): 0.08 then.
  let worst = 0;
  for (let n = 2; n < heights.length; n += 1) worst = Math.max(worst, Math.abs(heights[n] - 2 * heights[n - 1] + heights[n - 2]));
  expect(worst).toBeLessThan(0.13);
  expect(director.mode).toBe('hold');
});

// Round 191: on flat ground a glide is eye height plus the swell: a low, long undulation, zero at both ends.
test('a glide on flat ground stays at eye height and bobs in a long, low swell', () => {
  const director = createRoadDirector({ heightAt: () => 0, waterY: -1 });
  const a = { x: 0, z: 0 };
  const b = { x: 300, z: 0 };
  director.stand(a, [-10, 0]);
  director.travel([[0, 0], [300, 0]], b);
  const heights = [];
  while (director.mode === 'travel') heights.push(director.update(1 / 30).position[1]);
  const middle = heights.slice(Math.floor(heights.length * 0.3), Math.floor(heights.length * 0.7));
  expect(Math.min(...middle)).toBeGreaterThan(ROAD_CAMERA.eye - 0.01);
  expect(Math.max(...middle)).toBeLessThan(ROAD_CAMERA.eye + ROAD_CAMERA.bob.height + 0.01);
  expect(Math.max(...middle) - Math.min(...middle)).toBeGreaterThan(ROAD_CAMERA.bob.height * 0.8); // it does bob
  expect(Math.abs(heights.at(-1) - ROAD_CAMERA.eye)).toBeLessThan(0.02);
});

// Round 194: tilt to look on the road. At a hold the tilt turns the line of sight and leaves the position; it eases
// in, and a glide is not turned.
test('at a hold a tilt turns the look, not the place; on a glide it does nothing', async () => {
  const { LOOK_MAX } = await import('../roadDirector.js');
  const director = make();
  director.stand(start);
  const still = run(director, 2);
  director.look({ yaw: 4, pitch: 0.3 }); // more than the range sideways: clamped (round 199: 135 degrees)
  run(director, 1 / 60);
  expect(director.looked.yaw).toBeLessThan(LOOK_MAX.yaw * 0.5); // eased: not there in one frame
  run(director, 0.3);
  expect(director.looked.yaw).toBeGreaterThan(LOOK_MAX.yaw * 0.98); // but within a fraction of a second, as a window
  const looked = run(director, 2);
  expect(director.looked.yaw).toBeCloseTo(LOOK_MAX.yaw, 2);
  expect(distance(looked.position, still.position)).toBeLessThan(0.5); // only the hold's own sway
  const sight = (pose) => Math.atan2(pose.target[0] - pose.position[0], pose.target[2] - pose.position[2]);
  const turn = Math.atan2(Math.sin(sight(looked) - sight(still)), Math.cos(sight(looked) - sight(still)));
  expect(Math.abs(turn - LOOK_MAX.yaw)).toBeLessThan(0.12);
  // Round 199: up as far as it goes, the line of sight stops just short of straight up.
  director.look({ yaw: 0, pitch: 3 });
  const up = run(director, 1);
  const rise = (up.target[1] - up.position[1]) / distance(up.target, up.position);
  expect(rise).toBeGreaterThan(0.99);
  expect(rise).toBeLessThan(1);
  expect(looked.target[1] - looked.position[1]).toBeGreaterThan(still.target[1] - still.position[1]); // and up
  director.travel(graph.pathPoints(start.id, nextId), next);
  run(director, ROAD_CAMERA.blend + 0.5);
  expect(director.mode).toBe('travel');
  const plain = make();
  plain.stand(start);
  plain.travel(graph.pathPoints(start.id, nextId), next);
  run(plain, ROAD_CAMERA.blend + 0.5);
  expect(distance(director.pose.target, plain.pose.target)).toBeLessThan(0.01);
});

// Round 247 (the owner): without the tilt, the view at a site holds the whole figure, the ground it stands on and
// the sky behind it, in whatever part of the screen no panel covers; and the look sways a very little.
test('the default view holds the figure\'s feet, its ground and the sky on the whole screen', () => {
  const half = Math.tan((ROAD_CAMERA.frame.fov * Math.PI) / 360); // the whole screen's half height, one metre out
  const director = make();
  director.frame({ share: 1, tilt: true }); // the tilt's flag only stills the sway, so the frame is read exactly
  director.stand(start);
  const { position, target } = director.pose;
  const flat = Math.hypot(position[0] - start.x, position[2] - start.z);
  expect(flat).toBeCloseTo(ROAD_CAMERA.frame.near, 5);
  // Angles as the camera sees them, as heights over its line of sight one metre out.
  const reach = Math.hypot(flat, position[1] - target[1]);
  const axis = (target[1] - position[1]) / flat;
  const seen = (height) => ((start.y + height - position[1]) / flat - axis) / (1 + axis * axis); // small angles: close enough
  const window = half;
  expect(seen(0)).toBeGreaterThan(-window); // the feet, and the hole under them
  expect(seen(-0.3)).toBeGreaterThan(-window * 1.02);
  expect(seen(2)).toBeLessThan(window); // the head
  expect(seen(ROAD_CAMERA.frame.above - 0.4)).toBeLessThan(window); // and sky over it
  expect(-axis).toBeLessThan(window * 0.5); // the horizon is well inside the view: sky over it, ground under it
  expect(-axis).toBeGreaterThan(-window * 0.5);
  expect(position[1]).toBeGreaterThan(start.y + ROAD_CAMERA.eye); // seen from a little above: the hole is a disc
  expect(reach).toBeGreaterThan(flat - 1e-9);
});

// 2026-12-06 (the owner): a panel pulled up sent the camera back to 14 m; the distance is now the whole screen's.
test('the hold\'s distance does not follow the panel', () => {
  for (const share of [1, 0.7, 0.5, 0.4, 0.3]) {
    const director = make();
    director.frame({ share, tilt: true });
    director.stand(start);
    const { position } = director.pose;
    expect(Math.hypot(position[0] - start.x, position[2] - start.z)).toBeCloseTo(ROAD_CAMERA.frame.near, 5);
  }
});

// 2026-12-06 (the owner): in a fight the camera steps in to the duel's distance, and back after it.
test('a fight steps the hold in, and its end steps it back', () => {
  const director = make();
  director.frame({ share: 1, tilt: true });
  director.stand(start);
  const away = () => { const { position } = director.pose; return Math.hypot(position[0] - start.x, position[2] - start.z); };
  director.fight(true);
  for (let n = 0; n < 60; n += 1) director.update(1 / 60);
  expect(director.close).toBe(1);
  expect(away()).toBeLessThan(ROAD_CAMERA.duel.distance * 1.1);
  expect(director.pose.target[1] - start.y).toBeCloseTo(ROAD_CAMERA.duel.aim, 1);
  director.fight(false);
  for (let n = 0; n < 120; n += 1) director.update(1 / 60);
  expect(director.close).toBe(0);
  expect(away()).toBeGreaterThan(ROAD_CAMERA.frame.near * 0.85);
});

// 2026-12-06 (the owner): the Ninja's game leaps back to NINJA_LEAP.distance in an arc, and forward again after it.
test('the Ninja leaps back for the 3D Word Pop, in an arc, and forward again after it', () => {
  const director = make();
  director.frame({ share: 1, tilt: true });
  director.stand(start);
  const away = () => { const { position } = director.pose; return Math.hypot(position[0] - start.x, position[2] - start.z); };
  const standing = away();
  const heights = [];
  director.fight(true, { back: true });
  for (let n = 0; n < 60; n += 1) { director.update(1 / 60); heights.push(director.pose.position[1]); }
  expect(director.back).toBe(1);
  expect(director.close).toBe(0); // no step in
  expect(away()).toBeCloseTo(NINJA_LEAP.distance, 0);
  const landed = director.pose.position[1];
  expect(Math.max(...heights) - landed).toBeGreaterThan(NINJA_LEAP.height * 0.6); // the arc
  director.fight(false);
  for (let n = 0; n < 60; n += 1) director.update(1 / 60);
  expect(director.back).toBe(0);
  expect(away()).toBeCloseTo(standing, 0);
});

test('without the tilt the look sways a very little; with it, not at all', () => {
  const spread = (tilt) => {
    const director = make();
    director.frame({ share: 0.5, tilt });
    director.stand(start);
    const bearings = [];
    run(director, 40, (pose) => bearings.push(Math.atan2(pose.target[2] - pose.position[2], pose.target[0] - pose.position[0]) - Math.atan2(start.z - pose.position[2], start.x - pose.position[0])));
    return Math.max(...bearings) - Math.min(...bearings);
  };
  const [swaying, still] = [spread(false), spread(true)];
  expect(still).toBeLessThan(1e-6);
  expect(swaying).toBeGreaterThan(0.03); // it is there
  expect(swaying).toBeLessThan(0.1); // and it is gentle: under six degrees from side to side
});

// Round 247: on land the pulls have sunk, a glide is still a walk on the ground: eye height over it at every step.
test('on land three pulls have sunk, a glide keeps eye height over the ground all the way', async () => {
  const { withPulls, PULL } = await import('../../../../server/src/road/pulls.js');
  const { travelLine, isSunk } = await import('../roadPath.js');
  const walked = [graph.start];
  for (let at = graph.start; walked.length < 10;) { at = graph.neighbours(at).find((id) => !walked.includes(id)) ?? graph.neighbours(walked[0]).find((id) => !walked.includes(id)); walked.push(at); }
  const land = withPulls(terrain, graph, [1, 2, 3].map((step) => ({ step, depth: PULL.depth, sites: step === 1 ? walked : [] })));
  const surface = (x, z) => land.terrain.surfaceAt(x, z);
  // Round 256: the void spreads, so the dry sites may be a few ways out from the walk.
  let ring = [...walked];
  const reached = new Set(walked);
  for (let hop = 0; hop < 3; hop += 1) { ring = [...new Set(ring.flatMap((id) => graph.neighbours(id)))].filter((id) => !reached.has(id)); ring.forEach((id) => reached.add(id)); }
  const around = [...reached].filter((id) => !walked.includes(id) && !isSunk(land.graph.node(id)));
  expect(around.length).toBeGreaterThan(2);
  let glides = 0;
  for (const to of around.slice(0, 6)) {
    for (const from of [walked.at(-1), around.at(-1)]) {
      if (from === to) continue;
      const line = travelLine(land.graph, from, to);
      if (!line) continue;
      const director = createRoadDirector({ heightAt: surface, waterY: -Infinity });
      director.stand(land.graph.node(from));
      director.travel(line.points, land.graph.node(to));
      let time = 0;
      run(director, ROAD_CAMERA.travel.max + 2, (pose) => {
        time += 1 / 30;
        const over = pose.position[1] - surface(pose.position[0], pose.position[2]);
        expect(over).toBeGreaterThan(ROAD_CAMERA.eye - ROAD_CAMERA.clearance.dip - 0.02);
        // Past the first moments (the camera is still leaving where it stood), within the cap of eye height.
        if (director.mode === 'travel' && time > ROAD_CAMERA.blend + 0.2) expect(over).toBeLessThan(ROAD_CAMERA.eye + ROAD_CAMERA.clearance.cap + 0.4);
      });
      expect(director.mode).toBe('hold');
      glides += 1;
    }
  }
  expect(glides).toBeGreaterThan(3);
});
