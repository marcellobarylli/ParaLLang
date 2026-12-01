// Round 147: the road's map as a picture. The landscape is seen from far off and from above at an angle (an
// isometric view: the two ground axes run down the picture to the left and to the right, and height goes straight
// up), so its hills, valleys and lakes show as relief, which a view from straight above cannot do.
//
// Two pure parts, so the map's overlay and its picture cannot disagree and both can be tested without a browser:
//
//   createMapView(points)   the frame that holds `points` (the sites to show), and `project(x, z, h)`: where a
//                           point of the world is in the picture
//   renderMap(terrain, view)  the picture itself, as pixels: every column is walked from the front of the land to
//                           the back, and each point of ground paints the pixels it stands above that nothing
//                           nearer has painted (so near hills hide what is behind them)
//
// Round 213 (issue #23): the land can be pulled down (server/src/road/pulls.js), and the picture is made in two steps
// so that a pull can be watched: `prepareMap` reads the landscape once (the slow part), as it is and, given `sunk`,
// as it will be; `paintMap(prepared, t)` paints it with the ground a share `t` of the way from the one to the other,
// quickly enough to do every frame. Round 215: ground that goes under the sea's level on the way is water from there
// on. `renderMap` is the two together.
//
// Round 243: the abyss (pulls.js). Where the pulls have drawn the land's surface ABYSS.depth metres under the sea the
// picture is black; and the black is not an edge but a depth: whatever lies under the sea's level (the sea dragged
// down with the land, then the abyss) has a blackness over it that thickens with its depth (`depthShade`), nothing at
// the sea's level and all of it at the abyss's. So the sea is seen to warp down into the dark, and what is drawn on
// it (the web, the journey) goes down with it and is lost in it. (The owner: "the black showing clearly", and then,
// of a version that cut the web and the pit off sharply: "almost looks like it was cut with a knife ... it would be
// cool to have the dragging effect on the web and the landscape, with a blackness / fog overlay to add depth".)
// A point's height in the picture may be under the sea's level (`project` no longer lifts it to the sea).
//
// Round 246: the new land. The high peaks stand to about 310 m, which at the relief's scale would bury the picture, so
// a height over ROAD_MAP.squeezeFrom is drawn at a share of what it is over that (`drawnHeight`, the one place a
// height becomes a distance up the picture). A biome may name its trees' colour (`map.crown`). And the villages and
// towns of the landscape (server/src/road/towns.js) are painted: streets, fields in strips, roofs standing over their
// ground as the trees do, a village's shrine and a town's temple taller than the roofs round them.

import { hash } from '../../server/src/road/terrain.js';
import { ABYSS, seaAt } from '../../server/src/road/pulls.js';

export const ROAD_MAP = Object.freeze({
  width: 100, // the picture in the overlay's units
  height: 82,
  columns: 240, // pixels across; the picture is drawn small and shown large, as the rest of the game is
  relief: 3, // heights are drawn this much taller than they are, as a relief map does: from so far off a hill is low
  closest: 0.095, // overlay units per metre across at most: the picture never shows less than about 1050 m
  farthest: 0.05, // and never more than 2 km: beyond that a site could not be picked
  margin: Object.freeze({ side: 10, top: 14, bottom: 9 }), // room for the sites' marks
  // Round 246: the drawn height of the tallest ground (the land's own 118 m and a peak's 190 m over it, squeezed).
  tallest: 142,
  squeezeFrom: 70, // metres: a height over this is drawn at `squeeze` of what it is over it (the high peaks)
  squeeze: 0.3,
  treePixels: 2, // how many pixels a tree stands over its ground
  contour: 10, // metres between the height lines
  recent: 12, // the sites of the trail the frame always holds
  journey: 0.003, // round 161: overlay units per metre at least when the whole journey is shown: up to about 30 km across
  // Round 243: a height under the sea's level (the sea dragged down into the abyss, and the abyss) is drawn at this
  // share of itself, and the abyss no deeper than its edge: at its true depth with the land's relief, a pit hides its
  // own floor behind its near slope, and neither the warp nor the black would show.
  sunk: 0.5,
  shadeFrom: 3, // metres under the sea's level at which the blackness over a sunken surface begins
});

/**
 * Round 243: the height a point `h` metres up is drawn at: its own over the sea, a share of it under (ROAD_MAP.sunk),
 * the abyss at its edge's. Round 246: and over ROAD_MAP.squeezeFrom a share of what it is over that, so a peak of
 * 300 m is a great mountain on the map and not the whole of it. Everything that puts a height into the picture goes
 * through this (the view's `project`, the painter, the pull's event).
 */
export const drawnHeight = (h) => (h >= 0
  ? (h <= ROAD_MAP.squeezeFrom ? h : ROAD_MAP.squeezeFrom + (h - ROAD_MAP.squeezeFrom) * ROAD_MAP.squeeze)
  : Math.max(h, -ABYSS.depth) * ROAD_MAP.sunk);

/**
 * Round 243: how much blackness lies over a surface `h` metres up (0 to 1): none at the sea's level and above, all of
 * it at the abyss's depth and below, thickening smoothly between. The map's picture and what is drawn over it (the
 * web and the journey of a pull's event) are darkened by the same measure.
 */
export function depthShade(h, waterY = 0) {
  const u = Math.min(1, Math.max(0, (waterY - ROAD_MAP.shadeFrom - h) / (ABYSS.depth - ROAD_MAP.shadeFrom)));
  return u * u * (3 - 2 * u);
}

const TAN30 = Math.tan(Math.PI / 6);
const RISE = 1 / Math.cos(Math.PI / 6);

/**
 * The frame that holds `points` ([{ x, z, y }], `y` the height of each): `scale` (overlay units per metre across),
 * `project(x, z, h)` (the overlay position of a point `h` metres above the water) and `ground(sx, sy)` (the point
 * of the water plane drawn at an overlay position). Round 213: `closest` is the scale it never exceeds.
 */
export function createMapView(points, { width = ROAD_MAP.width, height = ROAD_MAP.height, relief = ROAD_MAP.relief, margin = ROAD_MAP.margin, farthest = ROAD_MAP.farthest, closest = ROAD_MAP.closest } = {}) {
  // Per unit of scale: how far across each point is, and how far down the picture, its height taken off.
  const across = points.map((point) => point.x - point.z);
  const down = points.map((point) => (point.x + point.z) * TAN30 - drawnHeight(Math.max(0, point.y ?? 0)) * RISE * relief);
  const [minP, maxP, minD, maxD] = [Math.min(...across), Math.max(...across), Math.min(...down), Math.max(...down)];
  const room = { x: width - 2 * margin.side, y: height - margin.top - margin.bottom };
  const fit = Math.min(room.x / Math.max(1, maxP - minP), room.y / Math.max(1, maxD - minD));
  // Round 161: the whole journey is shown from as far off as it takes (`farthest` is then ROAD_MAP.journey).
  const scale = Math.max(farthest, Math.min(closest, fit));
  const [cx, cy] = [width / 2 - ((minP + maxP) / 2) * scale, margin.top + room.y / 2 - ((minD + maxD) / 2) * scale];
  const lift = scale * RISE * relief; // overlay units per metre of drawn height (`drawnHeight`)
  return Object.freeze({
    width, height, scale, lift,
    project: (x, z, h = 0) => [cx + (x - z) * scale, cy + (x + z) * scale * TAN30 - drawnHeight(h) * lift], // round 243: `h` may be under the sea (the abyss)
    ground(sx, sy) {
      const [p, q] = [(sx - cx) / scale, (sy - cy) / (scale * TAN30)];
      return { x: (q + p) / 2, z: (q - p) / 2 };
    },
  });
}

// The land's colours, low and high: within a kind of ground the colour climbs with the height.
const LAND = {
  shore: [[214, 196, 142], [214, 196, 142]],
  meadow: [[104, 150, 72], [186, 190, 104]],
  forest: [[52, 108, 58], [112, 142, 72]],
  highland: [[150, 138, 112], [128, 126, 128]],
  snow: [[226, 232, 240], [255, 255, 255]],
};
const BAND = { shore: [0, 2], meadow: [1, 36], forest: [1, 36], highland: [36, 58], snow: [58, 100] };
const COLOURS = { crown: [58, 112, 60], tree: [26, 62, 42], shallow: [78, 146, 150], deep: [28, 58, 96], haze: [182, 200, 220] };
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// The colour of a kind of ground `h` metres up, before the light.
const toneOf = (cover, biome, h) => {
  const [low, high] = biome?.[cover] ?? LAND[cover];
  const climb = clamp((h - BAND[cover][0]) / (BAND[cover][1] - BAND[cover][0]), 0, 1);
  return low.map((value, i) => value + (high[i] - value) * climb);
};
// The ground's kind, its biome's colours and its colour before the light, at a point `h` metres up.
function landAt(terrain, x, z, h) {
  const cover = terrain.coverAt(x, z, h);
  // Round 160: meadow and forest take the colours of the biome they lie in.
  const key = terrain.biomeAt?.(x, z) ?? null;
  const biome = terrain.biomes?.[key]?.map ?? null;
  return { cover, biome, key, base: toneOf(cover, biome, h) };
}

/**
 * Round 175: the colour of the ground at (x, z) as the map paints it, before its light and its height lines, as
 * [r, g, b] in 0..1: water by its depth, land by its kind and biome. The title screen's far landscape is painted
 * with it, so the two agree.
 */
export function groundColour(terrain, x, z, h = terrain.heightAt(x, z)) {
  // Round 243: the abyss is black, and the sea darkens as it is dragged down towards it.
  const under = terrain.underAt ? terrain.underAt(x, z, h) : -Infinity;
  if (under >= ABYSS.depth) return [0, 0, 0];
  if (h <= terrain.waterY) {
    const deep = clamp((terrain.waterY - h) / 9, 0, 1);
    const lit = terrain.waterAt ? 1 - depthShade(terrain.waterAt(x, z, h), terrain.waterY) : 1;
    return COLOURS.shallow.map((value, i) => ((value + (COLOURS.deep[i] - value) * deep) / 255) * lit);
  }
  return landAt(terrain, x, z, h).base.map((value) => value / 255);
}

// Round 246: the trees of the map. A tree is the usual dark green two pixels tall unless its biome names a colour
// (`map.crown`); high ground is fir country in most biomes and keeps the usual green; a redwood is a pixel taller.
// A sample's tree is an index into TREE_LOOK: 0 none, 1 the usual, then one per colour and height a biome names.
const TREE_KINDS = ['', 'usual'];
const TREE_LOOK = [null, { crown: COLOURS.crown, pixels: ROAD_MAP.treePixels }];
function treeKind(terrain, key, biome, h) {
  const crown = biome?.crown;
  if (!crown || (h > 30 && terrain.biomes?.[key]?.firs !== false)) return 1;
  const pixels = ROAD_MAP.treePixels + (key === 'redwood' ? 1 : 0);
  const name = `${crown.join()}/${pixels}`;
  let index = TREE_KINDS.indexOf(name);
  if (index < 0) {
    index = TREE_KINDS.push(name) - 1;
    TREE_LOOK.push({ crown, pixels });
  }
  return index;
}

// What the map shows of a point of land `h` metres up: its colour before the light, and the tree that stands there
// (an index into TREE_LOOK, 0 for none).
function landOf(terrain, x, z, h) {
  const { cover, biome, key, base } = landAt(terrain, x, z, h);
  const wood = cover === 'forest' ? (biome?.wood ?? 0.2) : cover === 'meadow' ? 0.03 : cover === 'highland' ? 0.04 : 0;
  const tree = wood > 0 && hash(Math.floor(x / 6), Math.floor(z / 6), terrain.seed + 147) < wood;
  return { base, cover, tree: tree ? treeKind(terrain, key, biome, h) : 0 };
}

// Round 246: what a settlement puts on the map. The ground first (a sample's colour before the light):
const SETTLED = Object.freeze({
  earth: [176, 146, 100], // a village's street: worn earth
  paved: [182, 176, 164], // a town's: pale stone
  yard: [158, 152, 104], // trodden ground between the houses, mixed into the land's own colour by `yardMix`
  yardMix: 0.3,
  crops: [[216, 186, 88], [112, 164, 76], [136, 104, 72]], // corn, greens, ploughed earth
  furrow: 5, // metres between a field's furrows
});
// And what stands on it: [wall, roof, pixels over the ground]. The roof is the top pixel and the wall the rest. The
// roof's left half is lit and its right half in shade, as a ridge is. `tall` is its height in metres: where a pull
// has drawn its ground under the sea it still stands, and what of it is over the water is still drawn.
const BUILT = Object.freeze([
  null,
  { wall: [112, 92, 66], roof: [212, 176, 96], pixels: 2, tall: 5.5 }, // 1 a cottage: daub under thatch
  { wall: [104, 88, 64], roof: [196, 158, 84], pixels: 3, tall: 7 }, // 2 a barn
  { wall: [150, 132, 104], roof: [156, 82, 60], pixels: 3, tall: 8 }, // 3 a town house: stone and tiles
  { wall: [146, 126, 98], roof: [142, 72, 56], pixels: 4, tall: 10.5 }, // 4 a tall town house
  { wall: [134, 96, 70], roof: [214, 180, 100], pixels: 3, tall: 6 }, // 5 the shrine's plinth and eaves
  { wall: [222, 190, 110], roof: [250, 214, 96], pixels: 6, tall: 11 }, // 6 the shrine's spire, gilded at the tip
  { wall: [150, 110, 84], roof: [190, 166, 124], pixels: 2, tall: 4.6 }, // 7 the temple's platform: laterite under sandstone
  { wall: [186, 162, 120], roof: [206, 184, 140], pixels: 5, tall: 13 }, // 8 a corner tower of the temple
  { wall: [192, 168, 124], roof: [252, 216, 92], pixels: 9, tall: 23 }, // 9 its middle tower, gilded at the tip
  { wall: [120, 112, 100], roof: [170, 164, 150], pixels: 1, tall: 2.5 }, // 10 a well, a fountain, a stone
  { wall: [176, 140, 70], roof: [226, 190, 96], pixels: 1, tall: 3 }, // 11 a haystack
  { wall: [120, 84, 60], roof: [196, 70, 62], pixels: 2, tall: 2.5 }, // 12 a market stall under its awning
]);

/**
 * Round 246: the settlements of the ground a picture shows, ready to be asked sample by sample: null when there are
 * none (so a picture of open country costs nothing more), else `at(x, z)`: null outside every settlement, or
 * { tone (the ground's colour there, or null to keep the land's), built (an index into BUILT, 0 for none), lit
 * (whether a roof's sample is on its lit half), open (whether a tree may stand: 0, 1 or 2) }. `step` is the metres
 * between two samples: a house smaller than that would fall between them, so footprints are widened by a share of
 * it, and from very far off a settlement is its roofs alone.
 */
function settledIn(terrain, box, step) {
  const towns = terrain.towns;
  if (!towns?.inBox) return null;
  const found = towns.inBox(box.x0, box.z0, box.x1, box.z1);
  if (!found.length) return null;
  const size = 16; // metres a bucket
  const grow = Math.min(6, step * 0.3);
  const buckets = new Map();
  const put = (x0, z0, x1, z1, item) => {
    for (let bx = Math.floor(x0 / size); bx <= Math.floor(x1 / size); bx += 1) {
      for (let bz = Math.floor(z0 / size); bz <= Math.floor(z1 / size); bz += 1) {
        const key = `${bx},${bz}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(item);
      }
    }
  };
  for (const town of found) {
    const layout = towns.layoutOf(town);
    for (const house of layout.houses) {
      const [hx, hz] = house.along === 'x' ? [house.w / 2, house.d / 2] : [house.d / 2, house.w / 2];
      const code = house.style === 'barn' ? 2 : house.style === 'townhouse' ? (house.storeys > 2 ? 4 : 3) : 1;
      put(house.x - hx - grow, house.z - hz - grow, house.x + hx + grow, house.z + hz + grow, { x: house.x, z: house.z, hx: hx + grow, hz: hz + grow, code, shade: 0.9 + 0.2 * (house.tint ?? 0.5) });
    }
    for (const feature of layout.features) {
      // A feature is one or more squares: [half its side, what it is].
      const parts = feature.kind === 'shrine' ? [[5 + grow, 5], [3.2 + grow * 0.5, 6]]
        : feature.kind === 'temple' ? [[13 + grow, 7], [5 + grow * 0.5, 9]]
          : feature.kind === 'haystack' ? [[1.8 + grow * 0.6, 11]]
            : feature.kind === 'stall' ? [[1.8 + grow * 0.6, 12]] : [[1.5 + grow * 0.6, 10]];
      for (const [half, code] of parts) put(feature.x - half, feature.z - half, feature.x + half, feature.z + half, { x: feature.x, z: feature.z, hx: half, hz: half, code, shade: 1 });
      if (feature.kind === 'temple') {
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const [x, z, half] = [feature.x + sx * 9.5, feature.z + sz * 9.5, 3 + grow * 0.5];
          put(x - half, z - half, x + half, z + half, { x, z, hx: half, hz: half, code: 8, shade: 1 });
        }
      }
    }
  }
  const far = step > 26; // from so far off a settlement is a few pixels: all of them roofs
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return {
    at(x, z, base, cover) {
      const town = towns.near(x, z);
      if (!town) return null;
      // What stands here: the tallest of the things whose square the sample falls in.
      let built = 0;
      let lit = true;
      let shade = 1;
      for (const item of buckets.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) ?? []) {
        if (Math.abs(x - item.x) > item.hx || Math.abs(z - item.z) > item.hz) continue;
        if (!built || BUILT[item.code].pixels > BUILT[built].pixels) { built = item.code; lit = (x - z) <= (item.x - item.z); shade = item.shade; }
      }
      const ground = towns.groundAt(x, z);
      if (far && !built && ground && ground.kind !== 'field') { built = town.kind === 'town' ? 3 : 1; lit = hash(Math.floor(x / 8), Math.floor(z / 8), terrain.seed + 246) < 0.5; }
      let tone = null;
      if (ground?.kind === 'street') tone = ground.paved ? SETTLED.paved : SETTLED.earth;
      else if (ground?.kind === 'yard') tone = mix(base, SETTLED.yard, SETTLED.yardMix);
      else if (ground?.kind === 'field' && (cover === 'meadow' || cover === 'forest')) {
        // Strips of one crop, with furrows across them.
        const furrow = Math.floor((x + z) / SETTLED.furrow) % 2 === 0 ? 1 : 0.9;
        tone = SETTLED.crops[ground.crop].map((value) => value * furrow);
      }
      return { tone, built, lit, shade, open: towns.openAt ? towns.openAt(x, z) : (ground ? 0 : 2) };
    },
  };
}

/**
 * Round 213: the landscape of `terrain` in `view`, read once for painting (`paintMap`). `sunk`, if given, is the
 * same land after a pull (a terrain: pulls.js `withPulls`); the picture can then be painted anywhere between the two.
 */
export function prepareMap(terrain, view, { columns = ROAD_MAP.columns, sunk = null } = {}) {
  const unit = view.width / columns; // overlay units per pixel
  const height = Math.round(view.height / unit);
  const liftPx = view.lift / unit;
  const rows = height + Math.ceil(ROAD_MAP.tallest * liftPx); // ground in front of the picture can stand up into it
  const pad = 2; // samples beyond each side and behind, for the light
  const wide = columns + 2 * pad;
  const count = wide * (rows + pad);
  const ground = new Float64Array(count); // the ground's height, under water too
  const after = sunk ? new Float64Array(count) : null; // and once it has sunk
  const tone = new Float64Array(count * 3); // the land's colour before the light (where it is land)
  const toneAfter = sunk ? new Float64Array(count * 3) : null;
  // Round 246: the tree that stands here (an index into TREE_LOOK), and the one once the ground has sunk.
  const trees = new Uint8Array(count);
  const treesAfter = sunk ? new Uint8Array(count) : null;
  // And what a settlement has built here (an index into BUILT, with 128 added on a roof's shaded half and its
  // brightness beside it); a settlement is where it was after a pull, so there is one array for both.
  const corners = [[0, -pad], [view.width, -pad], [0, rows], [view.width, rows]].map(([sx, r]) => view.ground(sx, (r + 0.5) * unit));
  const box = { x0: Math.min(...corners.map((corner) => corner.x)), x1: Math.max(...corners.map((corner) => corner.x)), z0: Math.min(...corners.map((corner) => corner.z)), z1: Math.max(...corners.map((corner) => corner.z)) };
  const settled = settledIn(terrain, box, unit / (view.scale * TAN30) / Math.SQRT2);
  const built = settled ? new Uint8Array(count) : null;
  const builtShade = settled ? new Float32Array(count) : null;
  // Round 243: how far under the sea's level the surface the land had lies (pulls.js `underAt`), now and once sunk.
  const under = new Float64Array(count);
  const underAfter = sunk ? new Float64Array(count) : null;
  const underOf = (land, x, z, h) => (land.underAt ? land.underAt(x, z, h) : -Math.max(h - land.waterY, 0));
  let deep = false; // whether any of it is at the abyss's lip or beyond; a picture with none is painted as it always was
  for (let r = -pad; r < rows; r += 1) {
    for (let c = 0; c < wide; c += 1) {
      const at = view.ground((c - pad + 0.5) * unit, (r + 0.5) * unit);
      const index = (r + pad) * wide + c;
      const h = terrain.heightAt(at.x, at.z);
      ground[index] = h;
      const later = sunk ? sunk.heightAt(at.x, at.z) : h;
      if (after) after[index] = later;
      under[index] = underOf(terrain, at.x, at.z, h);
      if (underAfter) underAfter[index] = underOf(sunk, at.x, at.z, later);
      if (under[index] > ABYSS.depth - ABYSS.lip || (underAfter && underAfter[index] > ABYSS.depth - ABYSS.lip)) deep = true;
      if (c < pad || c >= columns + pad || r < 0) continue; // these are only for the light of their neighbours
      // Round 246: a settlement's ground takes its own colour, nothing grows on what it has built, and in its
      // gardens only some of what would.
      let town = null;
      const settle = (land) => {
        if (!settled) return land;
        town = settled.at(at.x, at.z, land.base, land.cover);
        if (!town) return land;
        const thinned = town.open === 0 || (town.open === 1 && hash(Math.floor(at.x / 6), Math.floor(at.z / 6), terrain.seed + 148) >= 0.4);
        return { base: town.tone ?? land.base, tree: thinned ? 0 : land.tree };
      };
      if (h > terrain.waterY) {
        const land = settle(landOf(terrain, at.x, at.z, Math.fround(h)));
        tone.set(land.base, index * 3);
        trees[index] = land.tree;
      }
      if (sunk && later > sunk.waterY) {
        const land = later === h ? null : settle(landOf(sunk, at.x, at.z, Math.fround(later)));
        toneAfter.set(land ? land.base : tone.subarray(index * 3, index * 3 + 3), index * 3);
        treesAfter[index] = land ? land.tree : trees[index];
      }
      // What is built stays where a pull has drawn its ground under the sea (the owner, round 246): it is looked up
      // there too, and painted for as much of it as stands over the water.
      if (settled && !town && (h <= terrain.waterY || (sunk && later <= sunk.waterY))) town = settled.at(at.x, at.z, [0, 0, 0], 'water');
      if (town?.built) { built[index] = town.built | (town.lit ? 0 : 128); builtShade[index] = town.shade; }
    }
  }
  // Metres on the ground between the two samples the light compares, across and into the picture.
  const acrossMetres = (2 * pad * unit) / view.scale / Math.SQRT2;
  const intoMetres = (pad * unit) / (view.scale * TAN30) / Math.SQRT2;
  return { width: columns, height, rows, pad, wide, liftPx, waterY: terrain.waterY, ground, after, tone, toneAfter, trees, treesAfter, built, builtShade, acrossMetres, intoMetres, under, underAfter, deep };
}

/**
 * Round 213: the picture of a prepared landscape with its ground a share `t` (0 to 1) of the way down to where it
 * sinks: { width, height, data } with `data` the pixels as RGBA bytes, row by row, as a canvas takes them. Every
 * pixel is painted. `into` is a picture to paint over (one of the same size, from an earlier call).
 */
export function paintMap(prepared, t = 0, into = null) {
  const { width: columns, height, rows, pad, wide, liftPx, waterY, ground, after, tone, toneAfter, trees, treesAfter, built, builtShade, acrossMetres, intoMetres, under, underAfter, deep } = prepared;
  const share = after ? clamp(t, 0, 1) : 0;
  const data = into?.data ?? new Uint8ClampedArray(columns * height * 4);
  const [hazeR, hazeG, hazeB] = COLOURS.haze;
  const [footR, footG, footB] = COLOURS.tree;
  // Round 246: a height line is drawn where the drawn height crosses a round one (the same line under 70 m).
  const lineOf = (h) => Math.floor((h > ROAD_MAP.squeezeFrom ? drawnHeight(h) : h) / ROAD_MAP.contour);
  const { shallow, deep: deepSea } = COLOURS;
  // The ground's height now, and the surface the light falls on: the ground, or the water over it.
  const heightOf = share >= 1 ? (index) => after[index] : share > 0 ? (index) => ground[index] + share * (after[index] - ground[index]) : (index) => ground[index];
  // Round 243: how far under the sea the surface the land had lies now; and what the light falls on: the ground,
  // or the water over it (lower at the abyss's lip, and gone in the abyss).
  const underNow = !deep ? null : share >= 1 && underAfter ? (index) => underAfter[index] : share > 0 && underAfter ? (index) => under[index] + share * (underAfter[index] - under[index]) : (index) => under[index];
  const surface = !deep
    ? (index) => Math.fround(Math.max(waterY, heightOf(index)))
    : (index) => { const below = heightOf(index); return Math.fround(Math.max(below, seaAt(underNow(index), below, waterY))); };
  for (let c = 0; c < columns; c += 1) {
    let open = height; // the pixels above this one are not painted yet
    let nearer = null; // the height of the sample in front of this one
    let last = null; // round 243: the colour last painted in this column
    for (let r = rows - 1; r >= 0 && open > 0; r -= 1) {
      const index = (r + pad) * wide + c + pad;
      const below = heightOf(index);
      const sunk = deep ? underNow(index) : -Infinity;
      const gone = sunk >= ABYSS.depth; // the abyss
      const level = deep ? seaAt(sunk, below, waterY) : waterY; // the sea's surface here
      const h = Math.fround(Math.max(level, below));
      let red;
      let green;
      let blue;
      let light = 1;
      let tree = 0;
      let house = 0;
      let standing = 0; // how many of its pixels show: all of them on land, those over the water in the sea
      if (gone) {
        red = 0; green = 0; blue = 0;
      } else if (below <= level) {
        const depth = clamp((level - below) / 9, 0, 1);
        // Where the sea is dragged down it is lit as a slope is, so the warp shows, and the blackness of its depth
        // lies over it.
        let lit = 1;
        if (level < waterY - 0.25) {
          const leftward = (surface(index + pad) - surface(index - pad)) / acrossMetres;
          const toViewer = (surface(index - pad * wide) - h) / intoMetres;
          lit = clamp(1 + leftward * 0.9 - toViewer * 0.3, 0.6, 1.3) * (1 - depthShade(level, waterY));
        }
        red = (shallow[0] + (deepSea[0] - shallow[0]) * depth) * lit;
        green = (shallow[1] + (deepSea[1] - shallow[1]) * depth) * lit;
        blue = (shallow[2] + (deepSea[2] - shallow[2]) * depth) * lit;
        // Round 246: a house whose ground is under the sea stands in it, as much of it as is over the water.
        if (built && built[index]) {
          const look = BUILT[built[index] & 127];
          const over = 1 - (level - below) / look.tall;
          if (over > 0) { house = built[index]; standing = Math.max(1, Math.ceil(look.pixels * over)); }
        }
      } else {
        // The land's colour: as it was, as it will be, or between; land that is on its way under keeps its own.
        const [was, will] = [ground[index] > waterY, Boolean(after) && after[index] > waterY];
        const k = index * 3;
        if (share >= 1 || !was) { red = toneAfter[k]; green = toneAfter[k + 1]; blue = toneAfter[k + 2]; }
        else if (share <= 0 || !will) { red = tone[k]; green = tone[k + 1]; blue = tone[k + 2]; }
        else { red = tone[k] + (toneAfter[k] - tone[k]) * share; green = tone[k + 1] + (toneAfter[k + 1] - tone[k + 1]) * share; blue = tone[k + 2] + (toneAfter[k + 2] - tone[k + 2]) * share; }
        tree = share >= 1 ? treesAfter[index] : trees[index];
        house = built ? built[index] : 0;
        // The light comes from the left and a little from behind: a slope that faces it is bright, one that faces
        // away is in shade, and the slopes that face the viewer are a shade darker than the land beyond them.
        const leftward = (surface(index + pad) - surface(index - pad)) / acrossMetres;
        const toViewer = (surface(index - pad * wide) - h) / intoMetres;
        light = clamp(1 + leftward * 1.5 - toViewer * 0.5, 0.5, 1.38);
        // A height line wherever the ground crosses a round height between this sample and the one in front.
        const line = nearer !== null && lineOf(h) !== lineOf(nearer) ? 0.86 : 1;
        red = red * light * line;
        green = green * light * line;
        blue = blue * light * line;
      }
      nearer = h;
      const y = Math.max(0, Math.floor(r + 0.5 - drawnHeight(h) * liftPx));
      if (y >= open) {
        // Round 246: its ground is hidden, but a spire or a tower stands up over what hides it.
        if (house) {
          const look = BUILT[house & 127];
          const far = r < height ? 0.26 * (1 - r / height) ** 2 : 0;
          const side = (house & 128 ? 0.78 : 1.08) * builtShade[index];
          const tall = standing || look.pixels;
          for (let row = Math.min(open, y) - 1; row >= Math.max(0, y - tall); row -= 1) {
            const [tr, tg, tb] = row === y - tall ? look.roof.map((value) => value * side) : look.wall.map((value) => value * (house & 128 ? 0.8 : 1));
            const pixel = (row * columns + c) * 4;
            data[pixel] = tr + (hazeR - tr) * far; data[pixel + 1] = tg + (hazeG - tg) * far; data[pixel + 2] = tb + (hazeB - tb) * far; data[pixel + 3] = 255;
          }
          open = Math.min(open, Math.max(0, y - tall));
        }
        continue;
      }
      // A little of the sky's colour over the far ground, so the picture has depth (none over what has sunk under the
      // sea: its depth is the dark's).
      const far = r < height && h >= waterY ? 0.26 * (1 - r / height) ** 2 : 0;
      red += (hazeR - red) * far;
      green += (hazeG - green) * far;
      blue += (hazeB - blue) * far;
      for (let row = y; row < open; row += 1) {
        const pixel = (row * columns + c) * 4;
        data[pixel] = red; data[pixel + 1] = green; data[pixel + 2] = blue; data[pixel + 3] = 255;
      }
      open = y;
      last = [red, green, blue];
      // Round 246: what a settlement has built stands over its ground: its wall, and its roof the top pixel, lit on
      // the half that faces the light. (The ground's own light is left out: a roof is not the slope it stands on.)
      if (house) {
        const look = BUILT[house & 127];
        const side = (house & 128 ? 0.78 : 1.08) * builtShade[index];
        const tall = standing || look.pixels;
        for (let n = 0; n < tall && open > 0; n += 1) {
          open -= 1;
          const top = n === tall - 1;
          const [tr, tg, tb] = top ? look.roof.map((value) => value * side) : look.wall.map((value) => value * (house & 128 ? 0.8 : 1));
          const pixel = (open * columns + c) * 4;
          data[pixel] = tr + (hazeR - tr) * far; data[pixel + 1] = tg + (hazeG - tg) * far; data[pixel + 2] = tb + (hazeB - tb) * far; data[pixel + 3] = 255;
        }
      } else if (tree) {
        // A tree is two pixels over its ground: a lit crown on a dark foot (round 246: in its biome's colour).
        const look = TREE_LOOK[tree];
        for (let n = 0; n < look.pixels && open > 0; n += 1) {
          open -= 1;
          const lit = n === look.pixels - 1;
          const [tr, tg, tb] = lit ? [look.crown[0] * light, look.crown[1] * light, look.crown[2] * light] : [footR * light, footG * light, footB * light];
          const pixel = (open * columns + c) * 4;
          data[pixel] = tr + (hazeR - tr) * far; data[pixel + 1] = tg + (hazeG - tg) * far; data[pixel + 2] = tb + (hazeB - tb) * far; data[pixel + 3] = 255;
        }
      }
    }
    // Round 243: ground at the far edge that lies under the sea's level (the abyss) is drawn lower than the edge, so
    // the pixels over it take the colour of what was painted last. Every pixel is painted.
    for (let row = 0; row < open; row += 1) {
      const pixel = (row * columns + c) * 4;
      data[pixel] = last ? last[0] : hazeR; data[pixel + 1] = last ? last[1] : hazeG; data[pixel + 2] = last ? last[2] : hazeB; data[pixel + 3] = 255;
    }
  }
  return into ?? { width: columns, height, data };
}

/**
 * The picture of `terrain` in `view`: { width, height, data } with `data` the pixels as RGBA bytes, row by row,
 * as a canvas takes them. Every pixel is painted.
 */
export function renderMap(terrain, view, options = {}) {
  return paintMap(prepareMap(terrain, view, options));
}
