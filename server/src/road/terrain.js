// Round 144: the endless landscape of Journathan Returns. Pure and deterministic: no three.js, no DOM, no state. The
// server computes the graph of sites from it (graph.js) and the web client builds its meshes from the same functions
// (client/src/scene/roadView.js imports this file), so both always agree on where the ground is.
//
// The ground is a sum of fractal noises (fractional Brownian motion: octaves of value noise, each at twice the
// frequency and half the height of the one before):
//
//   continent  very low frequency: where the land lies and where the water (sea level is y = 0)
//   hills      fBm read at domain-warped coordinates (the coordinates are pushed about by another fBm), which bends
//              ridgelines and valleys the way erosion does
//   mountains  ridged fBm (1 - |2n - 1|, squared), switched on by a second very low mask
//   detail     a little roughness at close range
//
// Any point can be asked for at any time, so nothing is stored: the world is as large as the numbers go, and only
// the chunks around the player are ever turned into meshes.

import { createTowns } from './towns.js';

export const TERRAIN = Object.freeze({
  waterY: 0, // sea level, metres
  chunk: 48, // the side of a ground chunk, metres
  cells: 8, // a chunk is cells x cells quads (6 m each)
  treeGrid: 8, // one candidate tree per treeGrid x treeGrid metres
  home: 260, // around the origin the land is lifted clear of the water, so a new player starts on dry ground
});

// Round 160 (issue #8): biomes. A biome is a kind of country, hundreds of metres across: it says how wet the ground
// has to be before trees close over it, how thickly each kind of ground is wooded, which trees grow, and what colour
// the grass is. Within a biome a point still has its `cover` (water, shore, meadow, forest, highland, snow), which
// comes from its height and its moisture as before. Around the origin the biome is always the road's starting biome,
// out to BIOME.home metres, and beyond that a very low noise chooses. 2026-12-05 (the owner): the starting biome is
// the seed's (startBiome), any of the eight of BIOME.table; it had been the jungle for every road. 2026-12-11 (the
// owner): the redwood forest for every road.
//
//   name      what the player is shown
//   wet       the moisture above which the ground is forest
//   density   the chance that a tree candidate stands, by cover
//   trees     [share, kind] pairs: a hashed draw below `share` takes the kind (the last pair takes the rest)
//   tall      [least, spread]: a tree's height in metres, by kind
//   tint      the ground's tint over the grass texture, for meadow and forest (the level's builder reads it)
//   map       the map's colours, low and high, for meadow and forest (the map's painter reads it)
export const BIOMES = Object.freeze({
  jungle: Object.freeze({
    name: 'Jungle', wet: 0.38,
    density: Object.freeze({ water: 0, shore: 0.14, meadow: 0.26, forest: 0.84, highland: 0.3, snow: 0 }),
    trees: Object.freeze([[0.4, 'palm'], [1, 'broad']]),
    tint: Object.freeze({ meadow: [0.8, 1.0, 0.62], forest: [0.6, 0.88, 0.54] }),
    map: Object.freeze({ meadow: [[78, 146, 66], [148, 184, 92]], forest: [[28, 94, 50], [70, 130, 62]], wood: 0.32 }),
  }),
  woodland: Object.freeze({
    name: 'Woodland', wet: 0.5,
    density: Object.freeze({ water: 0, shore: 0.03, meadow: 0.1, forest: 0.62, highland: 0.16, snow: 0 }),
    trees: Object.freeze([[0.3, 'fir'], [1, 'round']]),
    tint: Object.freeze({ meadow: [1.06, 1.04, 0.86], forest: [0.82, 0.92, 0.74] }),
    map: Object.freeze({ meadow: [[104, 150, 72], [186, 190, 104]], forest: [[52, 108, 58], [112, 142, 72]], wood: 0.2 }),
  }),
  steppe: Object.freeze({
    name: 'Steppe', wet: 0.7,
    density: Object.freeze({ water: 0, shore: 0.01, meadow: 0.035, forest: 0.3, highland: 0.06, snow: 0 }),
    trees: Object.freeze([[0.65, 'shrub'], [1, 'round']]),
    tint: Object.freeze({ meadow: [1.3, 1.14, 0.72], forest: [1.02, 1.0, 0.7] }),
    map: Object.freeze({ meadow: [[176, 168, 98], [208, 198, 132]], forest: [[112, 132, 74], [152, 152, 92]], wood: 0.08 }),
  }),
  // Round 246: six more. Beside the fields above a biome may say:
  //   treesBy   the trees of one kind of ground, where they are not the biome's `trees` (a desert's oases)
  //   firs      false: its high ground is not fir country
  //   ground    the level's ground material for a kind of ground, where it is not the usual one (a desert's sand)
  //   crown     the colour of a tree on the map, where it is not the usual dark green
  //   settled   false: no village or town is founded there
  redwood: Object.freeze({
    name: 'Redwood Forest', wet: 0.3,
    density: Object.freeze({ water: 0, shore: 0.04, meadow: 0.2, forest: 0.46, highland: 0.3, snow: 0 }),
    trees: Object.freeze([[0.78, 'redwood'], [1, 'fir']]),
    tint: Object.freeze({ meadow: [0.84, 0.86, 0.6], forest: [0.72, 0.66, 0.5] }),
    map: Object.freeze({ meadow: [[86, 122, 70], [130, 150, 90]], forest: [[58, 74, 50], [96, 100, 64]], wood: 0.42, crown: [94, 52, 34] }),
  }),
  emberwood: Object.freeze({
    name: 'Emberwood', wet: 0.44,
    density: Object.freeze({ water: 0, shore: 0.03, meadow: 0.12, forest: 0.66, highland: 0.16, snow: 0 }),
    trees: Object.freeze([[0.14, 'fir'], [1, 'ember']]),
    tint: Object.freeze({ meadow: [1.05, 0.92, 0.66], forest: [0.98, 0.76, 0.5] }),
    map: Object.freeze({ meadow: [[168, 150, 84], [206, 182, 110]], forest: [[150, 96, 52], [186, 124, 62]], wood: 0.3, crown: [214, 96, 34] }),
  }),
  blossom: Object.freeze({
    name: 'Blossom Groves', wet: 0.48,
    density: Object.freeze({ water: 0, shore: 0.04, meadow: 0.12, forest: 0.5, highland: 0.14, snow: 0 }),
    trees: Object.freeze([[0.74, 'blossom'], [1, 'round']]),
    tint: Object.freeze({ meadow: [0.96, 1.1, 0.8], forest: [0.9, 1.0, 0.78] }),
    map: Object.freeze({ meadow: [[118, 168, 96], [176, 200, 128]], forest: [[104, 150, 96], [150, 176, 118]], wood: 0.26, crown: [240, 172, 196] }),
  }),
  savanna: Object.freeze({
    name: 'Savanna', wet: 0.66, firs: false,
    density: Object.freeze({ water: 0, shore: 0.02, meadow: 0.045, forest: 0.2, highland: 0.05, snow: 0 }),
    trees: Object.freeze([[0.72, 'acacia'], [1, 'shrub']]),
    tint: Object.freeze({ meadow: [1.42, 1.2, 0.62], forest: [1.24, 1.12, 0.6] }),
    map: Object.freeze({ meadow: [[196, 172, 88], [222, 198, 116]], forest: [[160, 152, 76], [190, 170, 96]], wood: 0.07, crown: [96, 118, 52] }),
  }),
  desert: Object.freeze({
    name: 'Desert', wet: 0.74, firs: false,
    density: Object.freeze({ water: 0, shore: 0.1, meadow: 0.014, forest: 0.2, highland: 0.02, snow: 0 }),
    trees: Object.freeze([[0.7, 'cactus'], [1, 'shrub']]),
    treesBy: Object.freeze({ forest: Object.freeze([[0.8, 'palm'], [1, 'shrub']]), shore: Object.freeze([[1, 'palm']]) }),
    ground: Object.freeze({ shore: 'sand', meadow: 'sand', forest: 'sand' }),
    tint: Object.freeze({ shore: [1.02, 0.98, 0.9], meadow: [1.0, 0.96, 0.86], forest: [0.92, 0.94, 0.8] }),
    map: Object.freeze({ shore: [[226, 200, 140], [226, 200, 140]], meadow: [[222, 190, 124], [240, 212, 150]], forest: [[196, 180, 112], [214, 196, 128]], wood: 0.1, crown: [70, 128, 66] }),
  }),
  peaks: Object.freeze({
    name: 'High Peaks', wet: 0.56, settled: false,
    density: Object.freeze({ water: 0, shore: 0.02, meadow: 0.08, forest: 0.4, highland: 0.2, snow: 0 }),
    trees: Object.freeze([[1, 'fir']]),
    tint: Object.freeze({ meadow: [0.96, 1.0, 0.86], forest: [0.78, 0.9, 0.76] }),
    map: Object.freeze({ meadow: [[112, 140, 88], [160, 166, 120]], forest: [[60, 100, 70], [100, 126, 86]], wood: 0.16 }),
  }),
  // Round 250: the desert on a chasm plateau: not sand and dunes but brown earth and red rock, as in a western.
  // `strata`: its rock is banded in layers. (Every plateau's canyon walls are banded; this desert's most.)
  mesa: Object.freeze({
    name: 'Red Rock Desert', wet: 0.76, firs: false, strata: 1,
    density: Object.freeze({ water: 0, shore: 0.12, meadow: 0.022, forest: 0.12, highland: 0.012, snow: 0 }),
    trees: Object.freeze([[0.34, 'cactus'], [1, 'shrub']]),
    treesBy: Object.freeze({ shore: Object.freeze([[0.7, 'round'], [1, 'shrub']]) }), // cottonwoods by the river
    ground: Object.freeze({ meadow: 'sand', forest: 'sand' }),
    tint: Object.freeze({ shore: [0.96, 0.84, 0.66], meadow: [0.98, 0.66, 0.46], forest: [0.9, 0.66, 0.46], highland: [1.22, 0.74, 0.5] }),
    map: Object.freeze({ shore: [[176, 150, 108], [176, 150, 108]], meadow: [[178, 104, 62], [204, 132, 84]], forest: [[160, 104, 64], [184, 124, 78]], highland: [[166, 84, 52], [150, 76, 48]], wood: 0.06, crown: [104, 120, 70] }),
  }),
});
export const BIOME = Object.freeze({
  // The first is the starting biome. The first three are round 160's; a point's biome is read from two very low
  // noises, how wet the country is and how warm (round 246), and a third that raises the high peaks.
  order: Object.freeze(['jungle', 'woodland', 'steppe', 'redwood', 'emberwood', 'blossom', 'savanna', 'desert', 'peaks', 'mesa']),
  // 2026-12-11 (the owner: "it just draws a big circle"): a smaller core, and an edge pushed out in lobes by a noise
  // (`reach`, over `lobe` metres), so the starting country has the outline of a forest, not of a compass.
  home: 400, // metres round the origin that are always the starting biome (startBiome); it was 620
  edge: 300, // and the width of the margin over which the noise takes over; it was 380
  reach: 380, // metres the edge reaches further out at most, where the lobe noise is high
  lobe: 460, // metres: the size of the lobes
  scale: 2400, // metres: the size of the noises that choose a biome
  cuts: Object.freeze([0.56, 0.44]), // wetness: above the first the country is wet, under the second dry
  heat: Object.freeze([0.43, 0.57]), // warmth: under the first the country is cool, above the second hot
  // By wetness (wet, middling, dry), then by warmth (cool, mild, hot).
  table: Object.freeze([
    Object.freeze(['redwood', 'jungle', 'jungle']),
    Object.freeze(['emberwood', 'woodland', 'blossom']),
    Object.freeze(['steppe', 'savanna', 'desert']),
  ]),
  // The high peaks: a third noise, `scale` metres across, over `cut` is peaks. They rise `rise` metres at most over
  // the land's own height, in ridges `ridge` metres apart, and there are none within `clear` metres of the origin
  // (they come in over `margin` metres), so the country a road starts in is as it always was.
  peaks: Object.freeze({ scale: 2100, cut: 0.7, soft: 0.06, rise: 190, foot: 0.2, ridge: 640, clear: 1300, margin: 700, steep: 0.95 }),
  dunes: Object.freeze({ height: 7, across: 70, along: 190, soft: 0.035 }), // a desert's dunes
  // Round 250: the chasm plateaus, in any biome. A fourth noise, `scale` metres across, over `cut` is plateau: the
  // land there is raised (or cut down) to one level, between `level[0]` and `level[1]` metres and the same over a
  // plateau's breadth (a noise `levelScale` across, in flat tiers `tier` metres apart, each stepping to the next over
  // the last `step` of its share of the noise), with a cliff at its edge (`soft` is how sharply it comes in). In hot,
  // dry country a plateau stands no higher than `dryTop`, under the snow. Long, deep river valleys are cut into it: where a warped noise `canyon.scale` across crosses its middle, down to
  // `canyon.floor` (a river), in two steps, a wall to a bench and a wall to the river (`depth` of the cut is the lower
  // wall's). `bed`, `bench` and `rim` are how far, in metres, from the canyon's middle the river's bed ends, the bench
  // begins and ends and the rim is reached; the canyons' noise `reach`es a little beyond the plateau's (in `soft`s).
  // There are none within `clear` metres of the origin (they come in over `margin`), and none in the high peaks.
  plateau: Object.freeze({
    scale: 1900, cut: 0.64, soft: 0.018, clear: 1500, margin: 600, level: Object.freeze([16, 66]), levelScale: 3200, tier: 12, step: 0.1, dryTop: 50,
    canyon: Object.freeze({ scale: 470, long: 2.4, bend: 600, bendScale: 2400, wind: 80, windScale: 340, floor: -1.6, depth: 0.55, bed: 10, bench: [22, 36], rim: 50, reach: 0.4 }),
    steep: 1.1, // a face steeper than this, rise over run, is bare rock
  }),
});
// Round 192: the undergrowth: ferns, flowers and little bushes, for the look of the land alone (the server does not
// read it). One candidate a `grid` metres square; the chance that one grows is by cover and kind, times the biome's
// own share of that kind. A flower clump's `hue` picks its colour from the client's palette.
export const UNDERGROWTH = Object.freeze({
  grid: 3.2,
  chance: Object.freeze({
    fern: Object.freeze({ shore: 0, meadow: 0.03, forest: 0.16, highland: 0.04 }),
    flower: Object.freeze({ shore: 0.05, meadow: 0.3, forest: 0.12, highland: 0.14 }),
    bush: Object.freeze({ shore: 0.03, meadow: 0.06, forest: 0.1, highland: 0.07 }),
  }),
  biome: Object.freeze({
    jungle: Object.freeze({ fern: 1.5, flower: 0.8, bush: 1.1 }),
    woodland: Object.freeze({ fern: 1, flower: 1, bush: 1 }),
    steppe: Object.freeze({ fern: 0.2, flower: 1.2, bush: 1.3 }),
    redwood: Object.freeze({ fern: 2.4, flower: 0.4, bush: 0.8 }), // round 246
    emberwood: Object.freeze({ fern: 0.8, flower: 0.5, bush: 1.1 }),
    blossom: Object.freeze({ fern: 0.6, flower: 2.2, bush: 0.8 }),
    savanna: Object.freeze({ fern: 0, flower: 0.5, bush: 1.2 }),
    desert: Object.freeze({ fern: 0, flower: 0.06, bush: 0.3 }),
    peaks: Object.freeze({ fern: 0.5, flower: 0.9, bush: 0.6 }),
    mesa: Object.freeze({ fern: 0, flower: 0.08, bush: 0.5 }), // round 250
  }),
  size: Object.freeze({ fern: [0.55, 0.5], flower: [0.32, 0.22], bush: [0.6, 0.6] }), // [least, spread] radius, metres
});
const TREE_HEIGHT = Object.freeze({
  fir: [5, 6], round: [5, 6], palm: [7, 6], broad: [6, 7], shrub: [1.4, 1.6],
  redwood: [27, 21], ember: [5, 6], blossom: [4, 4], acacia: [5, 4], cactus: [2.2, 3.2], // round 246
});
/**
 * Round 213: the height of the tallest tree that can grow, metres (a pull is measured in them: pulls.js). Round 246:
 * of the trees the measure was taken from; a redwood is three to four times as tall and changes no pull.
 */
export const TALLEST_TREE = Math.max(...['fir', 'round', 'palm', 'broad', 'shrub'].map((kind) => TREE_HEIGHT[kind][0] + TREE_HEIGHT[kind][1]));

const imul = Math.imul;
function hash2(x, y, seed) {
  let h = imul(x | 0, 374761393) ^ imul(y | 0, 668265263) ^ imul(seed | 0, 1442695041);
  h = imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A hash of two integers and a seed, in [0, 1). The graph and the trees draw every random choice from it. */
export const hash = hash2;

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10); // quintic: no creases along the lattice
const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

function valueNoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  return lerp(
    lerp(hash2(ix, iy, seed), hash2(ix + 1, iy, seed), fx),
    lerp(hash2(ix, iy + 1, seed), hash2(ix + 1, iy + 1, seed), fx),
    fy,
  );
}

/** Fractional Brownian motion in [0, 1]: `octaves` of value noise, lacunarity 2, gain 0.5, each octave rotated. */
export function fbm(x, y, seed, octaves = 5) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o += 1) {
    sum += amplitude * valueNoise(px, py, seed + o * 101);
    total += amplitude;
    amplitude *= 0.5;
    // Twice the frequency, turned by about 37 degrees so the octaves' lattices do not line up.
    [px, py] = [(px * 0.8 - py * 0.6) * 2 + 17.3, (px * 0.6 + py * 0.8) * 2 - 9.1];
  }
  return sum / total;
}

/** Ridged fBm in [0, 1]: sharp crests where the noise crosses its middle. */
export function ridged(x, y, seed, octaves = 4) {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let px = x;
  let py = y;
  for (let o = 0; o < octaves; o += 1) {
    const n = 1 - Math.abs(2 * valueNoise(px, py, seed + o * 131) - 1);
    sum += amplitude * n * n;
    total += amplitude;
    amplitude *= 0.5;
    [px, py] = [(px * 0.8 - py * 0.6) * 2 + 5.7, (px * 0.6 + py * 0.8) * 2 + 3.3];
  }
  return sum / total;
}

/**
 * The landscape of a seed.
 *
 *   heightAt(x, z)   ground height in metres (below TERRAIN.waterY the ground is under water)
 *   slopeAt(x, z)    rise over run, from heights 3 m apart
 *   coverAt(x, z)    'water' | 'shore' | 'meadow' | 'forest' | 'highland' | 'snow'
 *   biomeAt(x, z)    the biome the point lies in: a key of BIOMES (round 160)
 *   plateauAt(x, z)  round 250: how much of a chasm plateau the point is on, 0 to 1
 *   canyonAt(x, z)   round 250: how far, in metres, the point is from the middle of a canyon (Infinity when far);
 *                    a canyon is cut where plateauAt's noise reaches, a little beyond the plateau's own edge
 *   treesIn(cx, cz)  the trees of chunk (cx, cz): [{ x, z, y, height, kind, tint }], `kind` a key of TREE_HEIGHT
 *   surfaceAt(x, z)  round 213: the ground, or the water where the ground is under it
 *   towns            round 246: the villages and towns of the landscape (towns.js); `heightAt` is the land once
 *                    they have levelled their plots, `baseHeightAt` the land's own
 *
 * Round 213: a learner's pulls lower this land (pulls.js `withPulls`, which wraps what this returns).
 */
// 2026-12-05 (the owner): the biome a road starts in, a pure function of its seed: one of the eight biomes of
// BIOME.table (never the high peaks or the plateau's desert, which need ground the start does not have).
// 2026-12-11 (the owner: "the redwood forest is by far the nicest"): every road starts in the redwood forest. The seed
// still shapes everything else.
export const START_BIOME = 'redwood';
export const START_BIOMES = Object.freeze([START_BIOME]);
export function startBiome() {
  return START_BIOME;
}
// Its cell of BIOME.table: [row (wet, middling, dry), column (cool, mild, hot)].
function startCell(seed) {
  const biome = startBiome(seed);
  const row = BIOME.table.findIndex((cells) => cells.includes(biome));
  return [row, BIOME.table[row].indexOf(biome)];
}

export function createTerrain(seed = 1) {
  const s = (Number(seed) | 0) || 1;
  const P = BIOME.peaks;

  // Round 246: the three very low noises a biome is read from. Round the origin the country is the starting biome:
  // `home` is 1 there and nothing beyond the margin.
  // 2026-12-11 (the owner): the edge is pushed out by a lobe noise, never in: within BIOME.home it is always home.
  const lobeOf = (x, z) => BIOME.reach * smoothstep(0.32, 0.68, fbm(x / BIOME.lobe + 21.3, z / BIOME.lobe - 9.7, s + 151, 2));
  const homeOf = (x, z) => {
    const r = Math.hypot(x, z);
    if (r <= BIOME.home) return 1;
    return 1 - smoothstep(BIOME.home, BIOME.home + BIOME.edge, r - lobeOf(x, z));
  };
  // 2026-12-05: round the origin the two noises are pushed into the starting biome's cell of BIOME.table: a wet row
  // up by `home`, a dry row down by it, a middle row (or column) to 0.5. The jungle's push is the one it always had.
  const [startRow, startColumn] = startCell(s);
  const push = (n, k, home) => (k === 1 ? n + (0.5 - n) * home : n + (k === 0 ? home : -home));
  const wetOf = (x, z, home) => push(fbm(x / BIOME.scale + 3.3, z / BIOME.scale - 8.1, s + 83, 2), startRow, home);
  const heatOf = (x, z, home) => push(fbm(x / BIOME.scale - 17.9, z / BIOME.scale + 41.3, s + 89, 2), 2 - startColumn, home);
  // How much of the high peaks a point has: nothing, to 1 in their middle.
  function peakOf(x, z) {
    const r = Math.hypot(x, z);
    if (r <= P.clear) return 0;
    const n = fbm(x / P.scale + 91.7, z / P.scale - 55.3, s + 101, 2);
    return n <= P.cut - P.soft ? 0 : smoothstep(P.cut - P.soft, P.cut + P.soft, n) * smoothstep(P.clear, P.clear + P.margin, r);
  }
  // Round 250: the chasm plateaus. The noise that says where they lie, read once for a point: [the plateau's share,
  // nothing to 1 on it; and the canyons' share, which reaches a little further, so a river valley runs on out of the
  // plateau's foot before it fades]. The high peaks have none.
  const L = BIOME.plateau;
  function plateauMask(x, z, peak = peakOf(x, z)) {
    const r = Math.hypot(x, z);
    if (r <= L.clear || peak >= 1) return [0, 0];
    const n = fbm(x / L.scale - 23.9, z / L.scale + 67.1, s + 131, 2);
    const lo = L.cut - L.soft;
    if (n <= lo - L.canyon.reach * L.soft) return [0, 0];
    const k = smoothstep(L.clear, L.clear + L.margin, r) * (1 - peak);
    return [n <= lo ? 0 : smoothstep(lo, L.cut + L.soft, n) * k, smoothstep(lo - L.canyon.reach * L.soft, L.cut, n) * k];
  }
  const plateauOf = (x, z) => plateauMask(x, z)[0];
  // How far, in metres, a point is from the middle of a canyon: the line where a smooth noise crosses its middle,
  // found from the point by Newton steps (each moves the point by the noise's offset over its slope, down the slope),
  // so every canyon is as wide as every other. The noise is stretched `long` times along a direction of the seed's,
  // and read through two warps, a broad one (`bend` metres, `bendScale` across) that swings the valleys round and a
  // small one (`wind`, `windScale`) that makes them meander: so the line runs in long valleys rather than closing
  // into rings.
  const C0 = L.canyon;
  const [cosC, sinC] = [Math.cos(hash2(7, 11, s + 143) * Math.PI), Math.sin(hash2(7, 11, s + 143) * Math.PI)];
  function canyonNoise(x, z) {
    const px = x + (valueNoise(x / C0.bendScale + 4.1, z / C0.bendScale - 7.7, s + 145) - 0.5) * 2 * C0.bend
      + (fbm(x / C0.windScale - 1.3, z / C0.windScale + 2.9, s + 147, 2) - 0.5) * 2 * C0.wind;
    const pz = z + (valueNoise(x / C0.bendScale - 13.3, z / C0.bendScale + 5.1, s + 149) - 0.5) * 2 * C0.bend
      + (fbm(x / C0.windScale + 6.7, z / C0.windScale - 3.7, s + 151, 2) - 0.5) * 2 * C0.wind;
    return valueNoise((px * cosC + pz * sinC) / (C0.scale * C0.long) + 8.3, (pz * cosC - px * sinC) / C0.scale + 29.9, s + 139) - 0.5;
  }
  function canyonOff(x, z) {
    let n = canyonNoise(x, z);
    if (Math.abs(n) > 0.16) return Infinity;
    const e = 2;
    let [qx, qz] = [x, z];
    for (let step = 0; step < 3; step += 1) {
      const [gx, gz] = [(canyonNoise(qx + e, qz) - n) / e, (canyonNoise(qx, qz + e) - n) / e];
      const g2 = gx * gx + gz * gz;
      if (g2 < 1e-12 || Math.abs(n) / Math.sqrt(g2) > C0.rim * 4) return Infinity;
      qx -= (n * gx) / g2;
      qz -= (n * gz) / g2;
      if (Math.hypot(qx - x, qz - z) > C0.rim * 1.5) return Infinity;
      n = canyonNoise(qx, qz);
      if (Math.abs(n) < 0.0005) break;
    }
    return Math.abs(n) < 0.003 ? Math.hypot(qx - x, qz - z) : Infinity;
  }

  // The land's own height, before a settlement levels its plot.
  function baseHeightAt(x, z) {
    const continent = fbm(x / 1100, z / 1100, s + 11, 3);
    const land = smoothstep(0.34, 0.5, continent);
    const wx = x + (fbm(x / 340, z / 340, s + 23, 2) - 0.5) * 220;
    const wz = z + (fbm(x / 340 + 31.4, z / 340 - 12.7, s + 29, 2) - 0.5) * 220;
    const hills = (fbm(wx / 300, wz / 300, s + 37, 5) - 0.42) * 46;
    const mask = smoothstep(0.52, 0.72, fbm(x / 1700 + 7.7, z / 1700 - 3.1, s + 41, 2));
    const mountains = mask > 0 ? mask * ridged(wx / 520, wz / 520, s + 53, 4) * 95 : 0;
    const detail = (fbm(x / 34, z / 34, s + 61, 2) - 0.5) * 2.2;
    let h = (continent - 0.42) * 60 + land * (hills + mountains) + detail * (0.3 + 0.7 * land);
    // The start is always on dry land: a low rise around the origin that the noise still shapes.
    const r = Math.hypot(x, z);
    const homeRise = 1 - smoothstep(TERRAIN.home * 0.5, TERRAIN.home, r);
    if (homeRise > 0) h = lerp(h, Math.max(h * 0.45, 2.5) + 2, homeRise);
    if (r <= BIOME.home) return h;
    // Round 246: the high peaks, far from the origin: a massif with sharp ridges, on the land's own shape.
    const peak = peakOf(x, z);
    if (peak > 0) h += land * peak * P.rise * (P.foot + (1 - P.foot) * ridged(wx / P.ridge + 13.1, wz / P.ridge - 7.9, s + 97, 5) ** 1.15);
    const [plateau, canyons] = plateauMask(x, z, peak);
    // And a desert's dunes: long crests lying across the wind, on dry ground above the shore.
    if (h > 1) {
      const home = homeOf(x, z);
      const [dry, hot] = [BIOME.cuts[1] - wetOf(x, z, home), heatOf(x, z, home) - BIOME.heat[1]];
      if (dry > 0 && hot > 0 && peak < 1 && plateau < 1) {
        const D = BIOME.dunes;
        const [u, v] = [x * 0.87 + z * 0.5, z * 0.87 - x * 0.5];
        h += smoothstep(0, D.soft, dry) * smoothstep(0, D.soft, hot) * (1 - peak) * (1 - plateau) * smoothstep(1, 4, h) * D.height * ridged(u / D.across, v / D.along, s + 113, 2);
      }
    }
    // Round 250: a chasm plateau. The land is drawn to the plateau's level (a cliff where it comes in), keeping a
    // little of its own shape; then the canyons are cut into it, down to their rivers, in two steps. Out at sea the
    // plateau does not reach: at the coast it stands over the water in a cliff.
    if (canyons > 0) {
      if (plateau > 0) {
        // Most plateaus are low enough to be wooded; some are bare highland and a few are under snow. The level comes
        // in tiers `tier` metres apart, flat, each stepping up to the next in a cliff.
        const rise = (L.level[1] - L.level[0]) * smoothstep(0.25, 0.8, fbm(x / L.levelScale + 61.7, z / L.levelScale - 4.3, s + 137, 2)) ** 1.8;
        const tier = Math.floor(rise / L.tier);
        let level = L.level[0] + L.tier * (tier + smoothstep(1 - L.step, 1, rise / L.tier - tier));
        // A hot, dry plateau stays under the snow: its top is bare red rock at most (`dryTop`).
        if (level > L.dryTop) {
          const home = homeOf(x, z);
          const [dry, hot] = [BIOME.cuts[1] - wetOf(x, z, home), heatOf(x, z, home) - BIOME.heat[1]];
          if (dry > -BIOME.dunes.soft && hot > -BIOME.dunes.soft) level = lerp(level, L.dryTop, smoothstep(-BIOME.dunes.soft, 0, dry) * smoothstep(-BIOME.dunes.soft, 0, hot));
        }
        h = lerp(h, level + hills * 0.04 + detail * 0.6, plateau * smoothstep(0.02, 0.22, land));
      }
      const C = L.canyon;
      if (h > C.floor) {
        const off = canyonOff(x, z);
        if (off < C.rim) {
          const rise = C.depth * smoothstep(C.bed, C.bench[0], off) + (1 - C.depth) * smoothstep(C.bench[1], C.rim, off);
          h = lerp(h, C.floor + (h - C.floor) * rise, canyons);
        }
      }
    }
    return h;
  }

  // Round 160: the biome of a point. Round the origin it is the starting biome; further out the noises choose.
  function biomeAt(x, z) {
    const peak = peakOf(x, z);
    if (peak > 0.5) return 'peaks';
    const home = homeOf(x, z);
    const [wet, heat] = [wetOf(x, z, home), heatOf(x, z, home)];
    const biome = BIOME.table[wet > BIOME.cuts[0] ? 0 : wet > BIOME.cuts[1] ? 1 : 2][heat < BIOME.heat[0] ? 0 : heat > BIOME.heat[1] ? 2 : 1];
    // Round 250: a plateau keeps the biome it lies in, but a desert raised into one is red rock and brown earth.
    return biome === 'desert' && plateauMask(x, z, peak)[0] > 0.5 ? 'mesa' : biome;
  }

  // Round 246: the villages and towns, which level the ground they stand on.
  // Round 250: none stands in a canyon (its plot's heights are read 44 m apart, and would step over a river).
  const towns = createTowns({
    seed: s, hash: hash2, heightAt: baseHeightAt, biomeAt, settles: (biome) => BIOMES[biome]?.settled !== false,
    open: (x, z) => plateauMask(x, z)[1] === 0 || canyonOff(x, z) > L.canyon.rim + 12,
  });
  const heightAt = (x, z) => towns.settle(x, z, baseHeightAt(x, z));

  function slopeAt(x, z) {
    const e = 3;
    return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  }

  const moistureAt = (x, z) => fbm(x / 420 - 51.2, z / 420 + 18.9, s + 71, 3);

  function coverAt(x, z, h = heightAt(x, z)) {
    if (h < TERRAIN.waterY) return 'water';
    if (h < 1.6) return 'shore';
    // Round 246: in the high peaks a face too steep to hold snow is bare rock. Round 250: and on a chasm plateau a
    // canyon's wall or the plateau's cliff is bare rock at any height (the trees keep off it already: treesIn).
    const steep = () => Math.hypot(heightAt(x + 4, z) - h, heightAt(x, z + 4) - h) / 4;
    if (h > 58) return (peakOf(x, z) > 0.5 && steep() > P.steep) || (plateauMask(x, z)[1] > 0.2 && steep() > L.steep) ? 'highland' : 'snow';
    if (h > 36) return 'highland';
    if (plateauMask(x, z)[1] > 0.2 && steep() > L.steep) return 'highland';
    return moistureAt(x, z) > BIOMES[biomeAt(x, z)].wet ? 'forest' : 'meadow';
  }

  // Round 246: whether something may grow at (x, z) of a chunk a settlement reaches: nothing on a street, a plot, a
  // field or beside a feature, and in the gardens between the houses only some of what would.
  const grows = (x, z, draw) => { const open = towns.openAt(x, z); return open === 2 || (open === 1 && draw < 0.4); };

  function treesIn(cx, cz) {
    const trees = [];
    const { chunk, treeGrid } = TERRAIN;
    const per = chunk / treeGrid;
    const settled = towns.inBox(cx * chunk, cz * chunk, (cx + 1) * chunk, (cz + 1) * chunk).length > 0;
    for (let i = 0; i < per; i += 1) {
      for (let j = 0; j < per; j += 1) {
        const gx = cx * per + i;
        const gz = cz * per + j;
        const x = (gx + 0.15 + 0.7 * hash2(gx, gz, s + 301)) * treeGrid;
        const z = (gz + 0.15 + 0.7 * hash2(gx, gz, s + 302)) * treeGrid;
        const y = heightAt(x, z);
        const cover = coverAt(x, z, y);
        const biome = BIOMES[biomeAt(x, z)];
        if (hash2(gx, gz, s + 303) >= biome.density[cover]) continue;
        if (slopeAt(x, z) > 0.7) continue;
        if (settled && !grows(x, z, hash2(gx, gz, s + 307))) continue;
        // High ground is fir country in every biome but the hot ones; lower down the biome's own trees grow, by a
        // hashed draw (round 246: those of the kind of ground, where the biome names some).
        const draw = hash2(gx, gz, s + 304);
        const kind = y > 30 && biome.firs !== false ? 'fir' : (biome.treesBy?.[cover] ?? biome.trees).find(([share]) => draw < share)[1];
        const [least, spread] = TREE_HEIGHT[kind];
        trees.push({
          x, z, y,
          height: least + spread * hash2(gx, gz, s + 305),
          kind,
          tint: hash2(gx, gz, s + 306),
        });
      }
    }
    return trees;
  }

  /** Round 192: the undergrowth of chunk (cx, cz): [{ x, z, y, kind: 'fern' | 'flower' | 'bush', size, hue, tint }]. */
  function undergrowthIn(cx, cz) {
    const plants = [];
    const { grid, chance, biome: share, size: sizes } = UNDERGROWTH;
    const per = Math.round(TERRAIN.chunk / grid);
    const step = TERRAIN.chunk / per;
    const settled = towns.inBox(cx * TERRAIN.chunk, cz * TERRAIN.chunk, (cx + 1) * TERRAIN.chunk, (cz + 1) * TERRAIN.chunk).length > 0;
    for (let i = 0; i < per; i += 1) {
      for (let j = 0; j < per; j += 1) {
        const gx = cx * per + i;
        const gz = cz * per + j;
        const x = (gx + 0.1 + 0.8 * hash2(gx, gz, s + 501)) * step;
        const z = (gz + 0.1 + 0.8 * hash2(gx, gz, s + 502)) * step;
        const y = heightAt(x, z);
        const cover = coverAt(x, z, y);
        if (cover === 'water' || cover === 'snow' || slopeAt(x, z) > 0.8) continue;
        if (settled && !grows(x, z, 0)) continue;
        const scale = share[biomeAt(x, z)] ?? share.woodland;
        // One draw against the kinds' chances end to end, so a candidate is one kind or none.
        let draw = hash2(gx, gz, s + 503);
        const kind = ['fern', 'flower', 'bush'].find((name) => { draw -= chance[name][cover] * scale[name]; return draw < 0; });
        if (!kind) continue;
        const [least, spread] = sizes[kind];
        plants.push({ x, z, y, kind, size: least + spread * hash2(gx, gz, s + 504), hue: hash2(gx, gz, s + 505), tint: hash2(gx, gz, s + 506) });
      }
    }
    return plants;
  }

  const surfaceAt = (x, z) => Math.max(heightAt(x, z), TERRAIN.waterY);

  return Object.freeze({ seed: s, waterY: TERRAIN.waterY, heightAt, baseHeightAt, slopeAt, coverAt, biomeAt, plateauAt: plateauOf, canyonAt: canyonOff, biomes: BIOMES, moistureAt, treesIn, undergrowthIn, surfaceAt, towns });
}
