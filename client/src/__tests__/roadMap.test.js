// Round 147: the road's map is a picture of the landscape seen at an angle from far off. The projection that
// places the sites and the picture drawn under them are pure (roadMap.js), so they are tested here without a canvas.
import { describe, expect, test } from 'vitest';
import { createTerrain } from '../../../server/src/road/terrain.js';
import { createGraph } from '../../../server/src/road/graph.js';
import { ROAD_MAP, createMapView, drawnHeight, prepareMap, renderMap } from '../roadMap.js';
import { withPulls } from '../../../server/src/road/pulls.js';
import { ABYSS } from '../../../server/src/road/pulls.js';

const TAN30 = Math.tan(Math.PI / 6);
const pixel = (picture, [sx, sy], view) => {
  const [c, r] = [Math.floor((sx / view.width) * picture.width), Math.floor((sy / view.height) * picture.height)];
  return [...picture.data.subarray((r * picture.width + c) * 4, (r * picture.width + c) * 4 + 4)];
};

describe('the map\'s view', () => {
  const view = createMapView([{ x: 0, z: 0, y: 0 }, { x: 300, z: 0, y: 0 }, { x: 0, z: 300, y: 0 }, { x: 300, z: 300, y: 0 }]);

  test('it is isometric: the two ground axes run down to the right and to the left at the same slant, and height goes straight up', () => {
    const [origin, east, south, high] = [view.project(0, 0), view.project(100, 0), view.project(0, 100), view.project(0, 0, 40)];
    expect(east[0] - origin[0]).toBeGreaterThan(0);
    expect(south[0] - origin[0]).toBeCloseTo(-(east[0] - origin[0]), 9);
    expect(east[1] - origin[1]).toBeCloseTo(south[1] - origin[1], 9);
    expect((east[1] - origin[1]) / (east[0] - origin[0])).toBeCloseTo(TAN30, 9);
    expect(high[0]).toBeCloseTo(origin[0], 9);
    expect(origin[1] - high[1]).toBeCloseTo(40 * view.lift, 9);
    // Heights are drawn taller than true, by the relief: true would be the ground's own scale along an axis.
    expect(view.lift / (Math.hypot(east[0] - origin[0], east[1] - origin[1]) / 100)).toBeCloseTo(ROAD_MAP.relief, 9);
  });

  test('a height under the sea is drawn under it (round 243: the abyss), and a position of the picture leads back to its ground', () => {
    // What is drawn on the water passes the water's height: the map's sites stand at their `y`, which is the surface.
    expect(view.project(50, 80, -12)[0]).toBe(view.project(50, 80, 0)[0]);
    expect(view.project(50, 80, -12)[1]).toBeCloseTo(view.project(50, 80, 0)[1] + 12 * ROAD_MAP.sunk * view.lift, 9);
    // The abyss is drawn no deeper than its edge, so that its black is not hidden behind its own rim.
    expect(view.project(50, 80, -120)).toEqual(view.project(50, 80, -ABYSS.depth));
    expect(drawnHeight(7)).toBe(7);
    const [sx, sy] = view.project(123, -45);
    const back = view.ground(sx, sy);
    expect(back.x).toBeCloseTo(123, 6);
    expect(back.z).toBeCloseTo(-45, 6);
  });

  test('the frame holds every site with room for its mark, however high it stands, and never comes too close', () => {
    for (const seed of [4242, 77, 991, 5]) {
      const graph = createGraph(createTerrain(seed));
      const start = graph.node(graph.start);
      for (const cells of [1, 2, 3]) {
        const sites = graph.nodesNear(start.x, start.z, cells);
        const made = createMapView(sites);
        expect(made.scale).toBeLessThanOrEqual(ROAD_MAP.closest);
        if (made.scale === ROAD_MAP.farthest) continue; // too wide a country to hold whole
        for (const site of sites) {
          const [sx, sy] = made.project(site.x, site.z, site.y);
          expect(sx).toBeGreaterThanOrEqual(ROAD_MAP.margin.side - 1e-6);
          expect(sx).toBeLessThanOrEqual(made.width - ROAD_MAP.margin.side + 1e-6);
          expect(sy).toBeGreaterThanOrEqual(ROAD_MAP.margin.top - 1e-6);
          expect(sy).toBeLessThanOrEqual(made.height - ROAD_MAP.margin.bottom + 1e-6);
        }
      }
    }
    expect(createMapView([{ x: 10, z: 10, y: 5 }]).scale).toBe(ROAD_MAP.closest);
  });
});

describe('the map\'s picture', () => {
  test('every pixel is painted, and the same landscape gives the same picture', () => {
    const terrain = createTerrain(77);
    const graph = createGraph(terrain);
    const start = graph.node(graph.start);
    const view = createMapView(graph.nodesNear(start.x, start.z, 2));
    const picture = renderMap(terrain, view);
    expect([picture.width, picture.height]).toEqual([ROAD_MAP.columns, Math.round((ROAD_MAP.columns * view.height) / view.width)]);
    expect(picture.data.length).toBe(picture.width * picture.height * 4);
    for (let n = 3; n < picture.data.length; n += 4) expect(picture.data[n]).toBe(255);
    expect(Buffer.compare(Buffer.from(renderMap(terrain, view).data), Buffer.from(picture.data))).toBe(0);
    // A real landscape is not one colour.
    const colours = new Set();
    for (let n = 0; n < picture.data.length; n += 4) colours.add(`${picture.data[n] >> 4},${picture.data[n + 1] >> 4},${picture.data[n + 2] >> 4}`);
    expect(colours.size).toBeGreaterThan(20);
  });

  test('a hill stands up out of the plain: its top is drawn above its foot, and it hides the ground behind it', () => {
    // A flat meadow with one square block of rock, 50 m high, in the middle.
    const inBlock = (x, z) => Math.abs(x) < 60 && Math.abs(z) < 60;
    const terrain = { seed: 1, waterY: 0, heightAt: (x, z) => (inBlock(x, z) ? 50 : 2), coverAt: (_x, _z, h) => (h > 36 ? 'highland' : 'meadow') };
    const view = createMapView([{ x: -200, z: -200, y: 2 }, { x: 200, z: 200, y: 2 }, { x: -200, z: 200, y: 2 }, { x: 200, z: -200, y: 2 }]);
    const picture = renderMap(terrain, view);
    const green = ([r, g, b]) => g > r && g > b;
    const grey = ([r, g, b]) => Math.abs(r - g) < 40 && Math.abs(g - b) < 40;
    expect(green(pixel(picture, view.project(150, 150, 2), view))).toBe(true); // the plain in front
    expect(grey(pixel(picture, view.project(0, 0, 50), view))).toBe(true); // the top of the block, where its height puts it
    // The ground just behind the block is hidden by it: where it would be drawn, the block is.
    expect(grey(pixel(picture, view.project(-70, -70, 2), view))).toBe(true);
    // And far enough behind, the plain shows again over the block's top.
    const [, topOfBlock] = view.project(-60, -60, 50);
    const behind = view.project(-60 - 200, -60 - 200, 2);
    expect(behind[1]).toBeLessThan(topOfBlock);
    expect(green(pixel(picture, behind, view))).toBe(true);
  });
});

// Round 161 (issue #9): the whole journey is shown from as far off as it takes.
test('a frame for the whole journey holds sites many kilometres apart, where the usual frame would not', () => {
  const points = [{ x: 0, z: 0, y: 4 }, { x: 9000, z: -2500, y: 30 }, { x: -6000, z: 7000, y: 12 }];
  const usual = createMapView(points);
  const journey = createMapView(points, { farthest: ROAD_MAP.journey });
  const inside = (view) => points.every((point) => { const [x, y] = view.project(point.x, point.z, point.y); return x >= 0 && x <= view.width && y >= 0 && y <= view.height; });
  expect(usual.scale).toBe(ROAD_MAP.farthest);
  expect(inside(usual)).toBe(false);
  expect(journey.scale).toBeLessThan(ROAD_MAP.farthest);
  expect(journey.scale).toBeGreaterThanOrEqual(ROAD_MAP.journey);
  expect(inside(journey)).toBe(true);
  // A short journey is not shown from further off than the usual map.
  expect(createMapView(points.slice(0, 1), { farthest: ROAD_MAP.journey }).scale).toBe(ROAD_MAP.closest);
});


// Round 246: the new land on the map: the high peaks squeezed, the biomes' own trees, and the villages and towns.
describe('round 246: the map of the new land', () => {
  test('a height up to 70 m is drawn as it is; over that at three tenths of what it is over it, and never lower for being higher', () => {
    for (const h of [0, 1, 12.5, 36, 58, 69.99, 70]) expect(drawnHeight(h)).toBe(h);
    expect(drawnHeight(170)).toBeCloseTo(70 + 100 * ROAD_MAP.squeeze, 9);
    expect(drawnHeight(308)).toBeLessThanOrEqual(ROAD_MAP.tallest);
    for (let h = -80; h < 320; h += 0.5) expect(drawnHeight(h + 0.5)).toBeGreaterThanOrEqual(drawnHeight(h));
    // The view puts a point where the painter paints it: both take the drawn height.
    const view = createMapView([{ x: 0, z: 0, y: 0 }, { x: 300, z: 300, y: 0 }]);
    expect(view.project(0, 0, 0)[1] - view.project(0, 0, 270)[1]).toBeCloseTo(drawnHeight(270) * view.lift, 9);
    expect(view.project(0, 0, 0)[1] - view.project(0, 0, 40)[1]).toBeCloseTo(40 * view.lift, 9);
  });

  test('a frame of sites on a high peak holds them, and the peak is painted inside the picture, in snow', () => {
    // A plain with one great cone, 300 m high and 500 m across at its foot.
    const cone = (x, z) => Math.max(2, 300 - Math.hypot(x, z) * 1.2);
    const terrain = { seed: 1, waterY: 0, heightAt: cone, coverAt: (_x, _z, h) => (h > 58 ? 'snow' : h > 36 ? 'highland' : 'meadow') };
    const sites = [{ x: 0, z: 0, y: 300 }, { x: 400, z: 400, y: 2 }, { x: -400, z: -400, y: 2 }, { x: 400, z: -400, y: 2 }, { x: -400, z: 400, y: 2 }];
    const view = createMapView(sites);
    const top = view.project(0, 0, 300);
    expect(top[1]).toBeGreaterThanOrEqual(ROAD_MAP.margin.top - 1e-6);
    const picture = renderMap(terrain, view);
    const [r, g, b] = pixel(picture, [top[0], top[1] + 1], view);
    expect(Math.min(r, g, b)).toBeGreaterThan(110); // snow, in light or in shade
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(60);
  });

  test('a biome that names its trees\' colour has them in it; one that does not keeps the usual green', () => {
    const land = (biome) => ({
      seed: 3, waterY: 0, heightAt: () => 5, coverAt: () => 'forest', biomeAt: () => 'x',
      biomes: { x: { map: { meadow: [[100, 150, 70], [100, 150, 70]], forest: [[40, 90, 50], [40, 90, 50]], wood: 0.5, ...biome } } },
    });
    const view = createMapView([{ x: 0, z: 0, y: 5 }, { x: 300, z: 300, y: 5 }]);
    const has = (picture, [r, g, b]) => { for (let n = 0; n < picture.data.length; n += 4) if (Math.abs(picture.data[n] - r) < 3 && Math.abs(picture.data[n + 1] - g) < 3 && Math.abs(picture.data[n + 2] - b) < 3) return true; return false; };
    // On level ground the light is 1, so a crown in the front of the picture (no haze) is its own colour.
    const ember = renderMap(land({ crown: [214, 96, 34] }), view);
    const plain = renderMap(land({}), view);
    expect(has(ember, [214, 96, 34])).toBe(true);
    expect(has(plain, [214, 96, 34])).toBe(false);
    expect(has(plain, [58, 112, 60])).toBe(true);
    expect(has(ember, [58, 112, 60])).toBe(false);
  });

  // A village of the real landscape: the home village of the first seed that has one.
  const found = (() => {
    for (const seed of [4242, 77, 1, 7, 42]) {
      const terrain = createTerrain(seed);
      for (let i = -4; i <= 3; i += 1) for (let j = -4; j <= 3; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) return { terrain, town }; }
    }
    return null;
  })();

  test('a settlement is painted: its streets, its fields and its roofs are not the land\'s own colours', () => {
    expect(found).not.toBeNull();
    const { terrain, town } = found;
    const layout = terrain.towns.layoutOf(town);
    const frame = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ x: town.cx + a * 170, z: town.cz + b * 170, y: town.level }));
    const view = createMapView(frame);
    const prepared = prepareMap(terrain, view);
    // The same view of the same land with its settlements taken away (their ground is levelled all the same).
    const bare = prepareMap({ ...terrain, towns: undefined }, view);
    expect(bare.built).toBeNull();
    const kinds = new Set();
    for (const code of prepared.built) if (code) kinds.add(code & 127);
    expect(kinds.has(1)).toBe(true); // cottages
    expect(kinds.has(6)).toBe(true); // the shrine's spire
    // A sample on a street, one in a field and one under a roof: each has its own colour, and no tree.
    const unit = view.width / prepared.width;
    const sampleAt = (x, z) => { const [sx, sy] = view.project(x, z, 0); return (Math.floor(sy / unit) + prepared.pad) * prepared.wide + Math.floor(sx / unit) + prepared.pad; };
    const toneAt = (from, index) => [...from.tone.subarray(index * 3, index * 3 + 3)].map(Math.round);
    const street = layout.streets[0];
    const onStreet = sampleAt((street.x0 + street.x1) / 2, (street.z0 + street.z1) / 2);
    expect(toneAt(prepared, onStreet)).toEqual([176, 146, 100]);
    expect(toneAt(bare, onStreet)).not.toEqual([176, 146, 100]);
    expect(prepared.trees[onStreet]).toBe(0);
    const field = layout.fields.find((candidate) => { const cover = terrain.coverAt((candidate.x0 + candidate.x1) / 2, (candidate.z0 + candidate.z1) / 2); return cover === 'meadow' || cover === 'forest'; });
    expect(field).toBeTruthy();
    const inField = sampleAt((field.x0 + field.x1) / 2, (field.z0 + field.z1) / 2);
    expect(toneAt(prepared, inField)).not.toEqual(toneAt(bare, inField));
    expect(prepared.trees[inField]).toBe(0);
    const house = layout.houses[0];
    expect(prepared.built[sampleAt(house.x, house.z)] & 127).toBeGreaterThan(0);
    // And the picture differs from the bare land's where the settlement is, and only there.
    const [with_, without] = [renderMap(terrain, view), renderMap({ ...terrain, towns: undefined }, view)];
    let differing = 0;
    for (let n = 0; n < with_.data.length; n += 4) if (with_.data[n] !== without.data[n] || with_.data[n + 1] !== without.data[n + 1] || with_.data[n + 2] !== without.data[n + 2]) differing += 1;
    expect(differing).toBeGreaterThan(300);
    expect(differing).toBeLessThan(with_.data.length / 4 / 2);
  });

  test('a terrain with no settlements at all paints as it did, and open country far from any is not looked up', () => {
    const terrain = { seed: 1, waterY: 0, heightAt: (x, z) => 4 + Math.sin(x / 40) * 3 + Math.cos(z / 55) * 2, coverAt: () => 'meadow' };
    const view = createMapView([{ x: -200, z: -200, y: 4 }, { x: 200, z: 200, y: 4 }]);
    const prepared = prepareMap(terrain, view);
    expect(prepared.built).toBeNull();
    const picture = renderMap(terrain, view);
    for (let n = 3; n < picture.data.length; n += 4) expect(picture.data[n]).toBe(255);
    // A towns object that reports nothing in the box is never asked about a sample.
    let asked = 0;
    const quiet = { ...terrain, towns: { inBox: () => [], near: () => { asked += 1; return null; }, groundAt: () => { asked += 1; return null; } } };
    expect(Buffer.compare(Buffer.from(renderMap(quiet, view).data), Buffer.from(picture.data))).toBe(0);
    expect(asked).toBe(0);
  });

  test('after a pull a settlement is still on the map, and a house whose ground is far under the sea is not seen', () => {
    const { terrain, town } = found;
    const graph = createGraph(terrain);
    const layout = terrain.towns.layoutOf(town);
    const frame = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ x: town.cx + a * 170, z: town.cz + b * 170, y: town.level }));
    const view = createMapView(frame);
    // The village's own crossings pulled far under the sea.
    const sites = [];
    for (let i = town.i0; i < town.i0 + town.w; i += 1) for (let j = town.j0; j < town.j0 + town.h; j += 1) sites.push(`${i},${j}`);
    const sunk = withPulls(terrain, graph, [{ step: 1, depth: town.level + 12, sites }]).terrain;
    expect(typeof sunk.towns?.groundAt).toBe('function');
    const house = layout.houses[0];
    expect(sunk.heightAt(house.x, house.z)).toBeLessThan(terrain.heightAt(house.x, house.z));
    const [before, after] = [renderMap(terrain, view), renderMap(terrain, view, { sunk })];
    expect(Buffer.compare(Buffer.from(before.data), Buffer.from(after.data))).toBe(0); // painted at t = 0: the land as it is
    const drowned = sunk.heightAt(house.x, house.z) <= sunk.waterY;
    const pulled = renderMap(sunk, view);
    const roof = ([r, g, b]) => r > 170 && g > 130 && b < 130 && r > b + 60; // thatch
    const at = view.project(house.x, house.z, Math.max(sunk.heightAt(house.x, house.z), 0));
    const near = [0, -0.5, -1, -1.4].some((dy) => roof(pixel(pulled, [at[0], at[1] + dy], view)));
    if (drowned) expect(near).toBe(false);
    for (let n = 3; n < pulled.data.length; n += 4) expect(pulled.data[n]).toBe(255);
  });
});

// Round 246 (the owner, after the deploy): what is built stays where a pull has drawn its ground under the sea. On
// the map a house in shallow water is still painted, as much of it as stands over the water; under deep water it is
// not seen.
describe('a village a pull has drowned', () => {
  const terrain = createTerrain(4242);
  const graph = createGraph(terrain);
  const village = (() => { for (let i = -4; i <= 3; i += 1) for (let j = -4; j <= 3; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) return town; } return null; })();
  const crossings = [];
  for (let i = village.i0; i < village.i0 + village.w; i += 1) for (let j = village.j0; j < village.j0 + village.h; j += 1) crossings.push(`${i},${j}`);
  const view = createMapView([{ x: village.x0 - 150, z: village.z0 - 150, y: 0 }, { x: village.x1 + 150, z: village.z1 + 150, y: 0 }, { x: village.x0 - 150, z: village.z1 + 150, y: 0 }, { x: village.x1 + 150, z: village.z0 - 150, y: 0 }]);
  // The pixels that are sea when nothing is built, and are something else with the village there.
  const overTheWater = (pulls) => {
    const pulled = withPulls(terrain, graph, Array.from({ length: pulls }, (unused, n) => ({ step: n + 1, depth: 26, sites: n === 0 ? crossings : [] }))).terrain;
    const [bare, settled] = [renderMap({ ...pulled, towns: undefined }, view), renderMap(pulled, view)];
    let differ = 0;
    for (let k = 0; k < bare.data.length; k += 4) {
      const sea = bare.data[k + 2] > bare.data[k] && bare.data[k + 2] >= bare.data[k + 1];
      if (sea && (bare.data[k] !== settled.data[k] || bare.data[k + 1] !== settled.data[k + 1] || bare.data[k + 2] !== settled.data[k + 2])) differ += 1;
    }
    return differ;
  };

  test('after one pull its ground is 4 to 11 m under the sea, and its roofs stand out of the water on the map', () => {
    expect(overTheWater(1)).toBeGreaterThan(20);
  });

  test('after two it is 26 m and more under, and nothing of it shows over the sea', () => {
    expect(overTheWater(2)).toBe(0);
  });
});
