// Round 213 (issue #23): the pulls. At each change of level in the curriculum the land is pulled down at every site
// of the walk so far, for good (docs/lore-book.md, "The pulls"). Pure and deterministic, as the landscape is: the
// save holds which sites were pulled and how far (`road.pulled`), and the ground is still a function of the seed and
// of that list, so the web client stands on the same ground wherever it reads it.
//
// The geometry. The graph is read off the landscape, so a site is a point of it: (x, z) and a height. A pull says
// "this site is now `depth` metres lower", for every site of the walk: a set of constraints on the ground. The
// ground that meets them is the old ground plus a displacement field D(x, z):
//
//   D(site k) = -depth k exactly, for every pulled site
//   D is smooth, and nothing beyond PULL.radius cells of the walk
//   between the sites D is rough the way the land is (fractal noise), so the hollow is country, not a bowl
//
// D is a sum of one compactly supported bump per site (Wendland's (1 - r)^4 (4r + 1), which is positive definite
// in the plane), D = -sum(w k * bump(distance to site k / radius)). Bumps of neighbouring sites overlap (that is what
// joins the hollows of a line of sites into a valley), so the weights are not the depths: they are the solution of
// the linear system "the sum at site j is depth j", solved by conjugate gradients on the sparse matrix of the bumps.
// The noise is multiplied by a gate that is nothing at every site, so the constraints still hold to the millimetre.
//
// Round 215: what sinks is the ground, and the sea does not: its surface stays where it was (the owner: "drowning the
// sites makes sense. It should be realistic"). Ground pulled under the sea's level is under water from then on, so a
// pull along a low coast floods it, and a walk that began by the water becomes a channel. What kind of ground a point
// is follows its new height (shore by the new water, water under it); the trees that stood on drowned ground are
// gone, the others stand lower. The graph does not move: sites and ways are read from the unpulled land, so every id,
// way and saved walk stays valid. A site whose ground is drowned is still a site, at the water's surface (`drowned`).

//
// Round 243: the abyss (the lore book, "What a pull does, and where the pulls are going"). The owner's amendment of
// the same day is how it stands: the pulls add up without limit (a site of the first stitching has sunk N times
// after N of them), and where they have drawn the surface the land had (its ground, or the sea over ground that was
// already under it) ABYSS.depth metres under the sea's level, the sea is gone: what is left is a dry pit, the pulled
// ground itself, with a little black fog lying in its lowest part. The fog's top is ABYSS.fog.band metres over the
// lowest pulled site, so it sinks with every stitching. The sea does not end in mid air beside the pit: over the
// last ABYSS.lip metres before that depth its surface is dragged down with the land, to the ground at the pit's
// edge, and ends there, so the water is seen to run into it. All of it is read from one number, `underAt`:
//
//   underAt(x, z)   metres the surface the land had lies under the sea's level now (less than nothing on dry land)
//   waterAt(x, z)   the sea's surface there: its level, lower where it bends into the abyss, the ground in the abyss
//   abyssAt(x, z)   whether the point is in the abyss (the sea is gone there)
//
// The pulled terrain also carries `abyss` (ABYSS below and `fogTop`, the height of the fog's top, or null while no
// ground is that low), so that the level's builder, which does not read this file, knows the measures.

import { TALLEST_TREE, fbm } from './terrain.js';
import { GRAPH } from './graph.js';

export const PULL = Object.freeze({
  depth: 2 * TALLEST_TREE, // metres one pull lowers a site: two of the tallest trees (the owner's measure)
  radius: 2.4, // cells of the graph: how far round a site its hollow reaches
  rough: 0.3, // how far the fractal noise moves the hollow between the sites, as a share of its depth there
  grain: 70, // metres: the size of that noise
  still: 0.4, // the share of the radius round a site over which the noise comes in
  sites: 4000, // pulled sites kept at most (the oldest of a very long walk are let go)
  solve: Object.freeze({ tolerance: 1e-7, iterations: 400 }),
});

// Round 243: the abyss (above). `depth` is the owner's measure ("remove the sea after 50m below sea level"; the
// first order of the day had the abyss black from 25 m).
export const ABYSS = Object.freeze({
  depth: 50, // metres under the sea's level: where the land's surface was pulled lower than this, the sea is gone
  // Metres short of that over which the sea's surface is drawn down to the abyss's edge. Wide (the owner, on the
  // third look: the land should warp smoothly, not look "cut with a knife"): the sea begins to sag where the land is
  // 10 m under it and goes down with it in one long curve.
  lip: 40,
  // The black fog at the bottom: its top is `band` metres over the lowest pulled site and it thickens downward; it
  // is drawn as `layers` translucent sheets, each `opacity` black.
  fog: Object.freeze({ band: 5, layers: 5, opacity: 0.24 }),
});

/**
 * Round 243: how far down towards its bed the sea's surface is drawn, as a share, where the surface the land had is
 * `under` metres under the sea's level: nothing until the lip, all the way at the abyss's edge and beyond (the water
 * meets the ground there and ends). The square of the way across the lip: it leaves the level without a crease and
 * steepens steadily, so the sea is dragged down with the land in one curve.
 */
export function seaShare(under) {
  const u = Math.min(1, Math.max(0, (under - (ABYSS.depth - ABYSS.lip)) / ABYSS.lip));
  return u * u;
}

/** Round 243: the sea's surface over ground at `ground` metres, where the land's surface is `under` under the sea: never under the ground. */
export function seaAt(under, ground, waterY = 0) {
  return ground >= waterY ? waterY : waterY - (waterY - ground) * seaShare(under);
}

/**
 * Round 243: the height of the black fog's top in a land whose lowest pulled site stands at `floor` metres, or null
 * while that is not yet in the abyss: the fog lies only in the dry pit, never under the sea.
 */
export function fogTopOf(floor, waterY = 0) {
  const top = floor + ABYSS.fog.band;
  return Number.isFinite(top) && top < waterY - ABYSS.depth ? top : null;
}

/** Round 243: the answers above for a terrain that may have no pulls: { underAt, waterAt, abyssAt, fogTop }. */
export function abyssOf(terrain) {
  return {
    underAt: terrain.underAt ?? ((x, z, h = terrain.heightAt(x, z)) => -Math.max(h - terrain.waterY, 0)),
    waterAt: terrain.waterAt ?? (() => terrain.waterY),
    abyssAt: terrain.abyssAt ?? (() => false),
    fogTop: terrain.abyss?.fogTop ?? null,
  };
}

const bump = (r) => (r >= 1 ? 0 : (1 - r) ** 4 * (4 * r + 1));

/**
 * How far each site has sunk: Map(node id -> metres). `pulled` is the save's list, oldest first:
 * [{ step, depth, sites: [node ids] }]. An entry names the sites walked since the pull before it; every pull draws
 * the sites of the earlier entries down again, so a site's depth is the sum of its own pull and all later ones.
 * Round 243 (the owner): with no limit. "Stitchings are additive: a node traversed at the beginning will experience N
 * altitude drops after N stitchings." (Round 213 stopped a site at three pulls.)
 */
export function siteDepths(pulled = []) {
  const depths = new Map();
  let later = 0;
  for (let n = pulled.length - 1; n >= 0; n -= 1) {
    later += Number(pulled[n].depth) || 0;
    for (const id of pulled[n].sites ?? []) if (!depths.has(id)) depths.set(id, later);
  }
  return depths;
}

// Round 256 (the owner): the void spreads. A pull lowers the sites it stitches by its depth, as before, and the sites
// round them a little too: "the nodes adjacent to the ones that were lowered via encounter should experience a slight
// lowering too. This causes a chain reaction with decreasing effect size. The lowerings should depend both on k-hop
// proximity to stitched sites primarily, and secondarily to proximity to sites that are lowered." So, at each pull of
// depth d, a site that is not stitched sinks
//
//   d * min(most, near * fall^(h - 1) + chain * (depth of its deepest neighbour) / d)
//
// where h (1 to `hops`) is its distance in ways from the nearest stitched site (nothing beyond `hops`), and the depths
// are those the pulls before this one left (stitched and spread alike): a ring that sank at one pull pulls its own
// outer neighbours at the next, so the dark goes out a ring a pull, fastest where it is deepest (beside ground that has
// sunk several pulls' worth, a site sinks as much as `most` allows). Less than `least` of
// a pull is nothing, which is where the chain dies out.
// The spread is a field of its own (`reach` cells round each site it reaches, much less than a stitching's, so it stays
// well conditioned however close the sites), added to the stitched one and closed off within `shut` cells of a
// stitched site, where the stitching's own depth holds exactly.
export const SPREAD = Object.freeze({ reach: 1.3, shut: 0.45, hops: 3, near: 0.25, fall: 0.45, chain: 0.15, most: 0.5, least: 0.02, sites: 4000 }); // sites: kept at most, apart from the stitched ones' cap

/**
 * Round 256: how far every lowered site has sunk, stitched or spread to: Map(node id -> metres). A stitched site's
 * depth is what siteDepths gives it, plus whatever it had sunk by spreading before it was stitched itself (the ground
 * never comes back up). `graph` gives the ways (`neighbours`); a site it does not know is passed over.
 */
export function spreadDepths(graph, pulled = []) {
  const depth = new Map();
  const stitched = new Set();
  const neighbours = new Map();
  const around = (id) => { if (!neighbours.has(id)) neighbours.set(id, graph.neighbours?.(id) ?? []); return neighbours.get(id); };
  for (const entry of pulled) {
    const d = Number(entry.depth) || 0;
    for (const id of entry.sites ?? []) if (graph.node(id)) stitched.add(id);
    if (!d || !stitched.size) continue;
    // Hops from the stitched sites, out to SPREAD.hops.
    const hop = new Map([...stitched].map((id) => [id, 0]));
    let ring = [...stitched];
    for (let h = 1; h <= SPREAD.hops; h += 1) {
      const next = [];
      for (const id of ring) for (const other of around(id)) if (!hop.has(other)) { hop.set(other, h); next.push(other); }
      ring = next;
    }
    // The sites that may sink besides: those near the stitched ones, and those beside any site already lowered.
    const candidates = new Set([...hop.keys()].filter((id) => hop.get(id) > 0));
    for (const id of depth.keys()) for (const other of around(id)) if (!stitched.has(other)) candidates.add(other);
    const sinks = [];
    for (const id of candidates) {
      if (stitched.has(id)) continue;
      const h = hop.get(id);
      const primary = h ? SPREAD.near * SPREAD.fall ** (h - 1) : 0;
      const beside = around(id);
      const secondary = (SPREAD.chain * Math.max(0, ...beside.map((other) => depth.get(other) ?? 0))) / d;
      const share = Math.min(SPREAD.most, primary + secondary);
      if (share >= SPREAD.least) sinks.push([id, share * d]);
    }
    for (const id of stitched) depth.set(id, (depth.get(id) ?? 0) + d);
    for (const [id, metres] of sinks) depth.set(id, (depth.get(id) ?? 0) + metres);
  }
  return depth;
}

/**
 * The pulled sites of `graph` as points: [{ id, x, z, depth, spread }]: the stitched ones first (the newest first, as
 * siteDepths has them, at most PULL.sites), then (round 256) the sites the void spread to, the deepest first (at most
 * SPREAD.sites: the two kept apart, so a long walk never crowds out the spread), each with the depth the spread gives
 * it (withPulls adds that to the hollow the stitched sites make). `sunk` (Map id -> metres), when given, is how far
 * each site had really sunk when it was first stitched (sunkBefore); a stitched site's depth is that plus its pulls.
 */
export function pullPoints(graph, pulled = [], { sunk = null } = {}) {
  const depths = spreadDepths(graph, pulled);
  const stitched = siteDepths(pulled);
  const pointOf = ([id, depth], spread) => { const node = graph.node(id); return node && depth > 0 ? { id, x: node.x, z: node.z, y: node.y, depth, ...(spread ? { spread: true } : {}) } : null; };
  const own = [...stitched.keys()].map((id) => pointOf([id, sunk ? stitched.get(id) + (sunk.get(id) ?? 0) : depths.get(id) ?? 0], false)).filter(Boolean);
  const spread = [...depths].filter(([id]) => !stitched.has(id)).sort((x, y) => y[1] - x[1]).map((entry) => pointOf(entry, true)).filter(Boolean);
  return [...own.slice(0, PULL.sites), ...spread.slice(0, SPREAD.sites)];
}

// Round 256 (Codex critique 2, finding 1): a site stitched after the land round it had sunk (a neighbour's hollow, the
// void's spread) keeps what it had sunk and goes a pull lower; its stitching never brings it back up. What it had sunk
// is read off the land of the pulls before its own, so those lands are kept, by terrain and list of pulls.
const earlier = new WeakMap();
function landBefore(terrain, graph, pulled) {
  if (!earlier.has(terrain)) earlier.set(terrain, new Map());
  const lands = earlier.get(terrain);
  const key = pullKey(pulled);
  if (!lands.has(key)) {
    if (lands.size >= 16) lands.clear();
    lands.set(key, withPulls(terrain, graph, pulled));
  }
  return lands.get(key);
}

/** How far each site had sunk when it was first stitched: Map(id -> metres), only those that had. */
export function sunkBefore(terrain, graph, pulled = []) {
  const sunk = new Map();
  for (let k = 1; k < pulled.length; k += 1) {
    const land = landBefore(terrain, graph, pulled.slice(0, k));
    for (const id of pulled[k].sites ?? []) {
      const node = graph.node(id);
      const metres = node ? -land.terrain.pullAt(node.x, node.z) : 0;
      if (metres > 1e-6) sunk.set(id, metres);
    }
  }
  return sunk;
}

/** What identifies a list of pulls: the same key, the same ground. */
export const pullKey = (pulled = []) => pulled.map((entry) => `${entry.step}:${entry.depth}:${(entry.sites ?? []).length}:${entry.sites?.[0] ?? ''}`).join('|');

/**
 * The displacement field of `points` ([{ x, z, depth }]): { pullAt(x, z), points, weights }. `pullAt` is metres,
 * never above nothing, and exactly -depth at each point.
 */
export function createPull(points, seed = 1, { radius = PULL.radius * GRAPH.cell } = {}) {
  const count = points.length;
  if (!count) return Object.freeze({ pullAt: () => 0, points: [], weights: [], radius });
  // The points by square of `radius` metres: a point's bump reaches its own square and the eight round it.
  const buckets = new Map();
  const keyOf = (bx, bz) => `${bx},${bz}`;
  points.forEach((point, n) => {
    const key = keyOf(Math.floor(point.x / radius), Math.floor(point.z / radius));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(n);
  });
  const near = (x, z) => {
    const [bx, bz] = [Math.floor(x / radius), Math.floor(z / radius)];
    const out = [];
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) { const found = buckets.get(keyOf(bx + i, bz + j)); if (found) out.push(...found); }
    return out;
  };
  // The matrix of the bumps, row by row, only where it is not nothing.
  const rows = points.map((point, n) => {
    const row = [];
    for (const m of near(point.x, point.z)) {
      const value = bump(Math.hypot(point.x - points[m].x, point.z - points[m].z) / radius);
      if (value > 0 || m === n) row.push([m, m === n ? 1 : value]);
    }
    return row;
  });
  const times = (vector) => rows.map((row) => row.reduce((sum, [m, value]) => sum + value * vector[m], 0));
  const dot = (a, b) => a.reduce((sum, value, n) => sum + value * b[n], 0);
  // Conjugate gradients: the matrix is symmetric and positive definite, so this converges, and fast.
  const wanted = points.map((point) => point.depth);
  const weights = new Array(count).fill(0);
  let residual = [...wanted];
  let direction = [...residual];
  let error = dot(residual, residual);
  const enough = PULL.solve.tolerance ** 2 * Math.max(1e-12, dot(wanted, wanted));
  for (let turn = 0; turn < PULL.solve.iterations && error > enough; turn += 1) {
    const along = times(direction);
    const stride = error / dot(direction, along);
    for (let n = 0; n < count; n += 1) { weights[n] += stride * direction[n]; residual[n] -= stride * along[n]; }
    const next = dot(residual, residual);
    direction = residual.map((value, n) => value + (next / error) * direction[n]);
    error = next;
  }
  const deepest = Math.max(...wanted);
  const quiet = radius * PULL.still;

  function pullAt(x, z) {
    const close = near(x, z);
    if (!close.length) return 0;
    let sum = 0;
    let gate = 1;
    for (const n of close) {
      const distance = Math.hypot(x - points[n].x, z - points[n].z);
      if (distance >= radius) continue;
      sum += weights[n] * bump(distance / radius);
      if (distance < quiet) gate *= 1 - bump(distance / quiet);
    }
    if (sum <= 0) return 0;
    // Rough between the sites, the land's own way, and mostly shallower there, so the sites are the low points (cloth
    // dips at the stitch); exact at each of them, where the gate is shut.
    const noise = gate > 0 ? (2 * fbm(x / PULL.grain, z / PULL.grain, seed + 901, 3) - 1.3) * PULL.rough * gate : 0;
    return -Math.min(deepest * 1.4, sum * (1 + noise));
  }

  return Object.freeze({ pullAt, points, weights, radius });
}

/**
 * The land and its graph with the save's pulls: { terrain, graph, pull }. With no pulls they are the ones given.
 * The pulled terrain answers as the terrain does (server/src/road/terrain.js), on the lowered ground, and besides:
 *
 *   pullAt(x, z)     how far the ground at (x, z) has sunk, as a height: 0 or less
 *   base             the terrain without the pulls
 *   deepest          metres: no ground has sunk further than this
 *
 * The pulled graph is the same graph (ids, ways, routes). A site's `y` is where it stands now: its lowered ground,
 * or the water's surface when that ground is under it (`drowned`); `ground` is the ground itself. Round 243: a site
 * in the abyss stands on its ground, the sea being gone there (`abyss`).
 */
export function withPulls(terrain, graph, pulled = [], { extra = null } = {}) {
  const all = extra ?? pullPoints(graph, pulled, { sunk: sunkBefore(terrain, graph, pulled) });
  if (!all.length) return { terrain, graph, pull: null };
  const cell = graph.cell ?? GRAPH.cell; // round 255: the graph's own cell
  // Round 256: the stitched sites' field, exact at each of them, and the spread's on top of it, shut at each of them.
  const points = all.filter((point) => !point.spread);
  const spreadPoints = all.filter((point) => point.spread);
  const own = createPull(points, terrain.seed, { radius: PULL.radius * cell });
  const spreadField = spreadPoints.length ? createPull(spreadPoints, terrain.seed + 256, { radius: SPREAD.reach * cell }) : null;
  const shut = SPREAD.shut * cell;
  const near = new Map();
  for (const point of points) { const key = `${Math.floor(point.x / shut)},${Math.floor(point.z / shut)}`; if (!near.has(key)) near.set(key, []); near.get(key).push(point); }
  const open = (x, z) => {
    let gate = 1;
    const [bx, bz] = [Math.floor(x / shut), Math.floor(z / shut)];
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (const point of near.get(`${bx + i},${bz + j}`) ?? []) { const r = Math.hypot(x - point.x, z - point.z) / shut; if (r < 1) gate *= 1 - bump(r); }
    return gate;
  };
  const pullAt = spreadField ? (x, z) => { const extraDepth = spreadField.pullAt(x, z); return own.pullAt(x, z) + (extraDepth ? extraDepth * open(x, z) : 0); } : own.pullAt;
  const pull = Object.freeze({ ...own, pullAt, points: all, spread: spreadField });
  const heightAt = (x, z) => terrain.heightAt(x, z) + pullAt(x, z);
  // Round 243: how far under the sea's level the surface the land had now lies. `h` is the pulled ground there, when
  // the caller has it already.
  const underAt = (x, z, h = heightAt(x, z)) => { const pull = pullAt(x, z); return -pull - Math.max(h - pull - terrain.waterY, 0); };
  const waterAt = (x, z, h = heightAt(x, z)) => seaAt(underAt(x, z, h), h, terrain.waterY);
  const abyssAt = (x, z, h) => underAt(x, z, h) >= ABYSS.depth;
  // The lowest pulled site, and the fog that lies over it once it is in the abyss.
  const floor = Math.min(...points.map((point) => (point.y ?? terrain.heightAt(point.x, point.z)) - point.depth));
  const abyss = Object.freeze({ ...ABYSS, fogTop: fogTopOf(floor, terrain.waterY) });
  // What stood on ground that is now under water is gone; the rest stands as much lower as its ground.
  const lower = (items) => items.map((item) => ({ ...item, y: item.y + pullAt(item.x, item.z) })).filter((item) => item.y > terrain.waterY);
  const pulledTerrain = Object.freeze({
    ...terrain,
    base: terrain,
    deepest: (Math.max(0, ...points.map((point) => point.depth)) + Math.max(0, ...spreadPoints.map((point) => point.depth))) * 1.4,
    pullAt,
    heightAt,
    abyss, underAt, waterAt, abyssAt,
    surfaceAt: (x, z) => { const h = heightAt(x, z); return Math.max(h, waterAt(x, z, h)); },
    slopeAt(x, z) {
      const e = 3;
      return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    },
    coverAt: (x, z, h = heightAt(x, z)) => terrain.coverAt(x, z, h),
    treesIn: (cx, cz) => lower(terrain.treesIn(cx, cz)),
    undergrowthIn: (cx, cz) => lower(terrain.undergrowthIn(cx, cz)),
  });
  const lowered = new Map();
  const site = (node) => {
    if (!node) return null;
    if (!lowered.has(node.id)) {
      if (lowered.size >= GRAPH.cache) lowered.clear();
      const ground = node.y + pullAt(node.x, node.z);
      const water = waterAt(node.x, node.z, ground);
      const abyss = abyssAt(node.x, node.z, ground);
      lowered.set(node.id, Object.freeze({ ...node, y: Math.max(ground, water), ground, drowned: ground <= water && !abyss, abyss }));
    }
    return lowered.get(node.id);
  };
  const pulledGraph = Object.freeze({
    ...graph,
    terrain: pulledTerrain,
    base: graph,
    nodeAt: (i, j) => site(graph.nodeAt(i, j)),
    node: (id) => site(graph.node(id)),
    nodesNear: (x, z, cells) => graph.nodesNear(x, z, cells).map(site),
  });
  return { terrain: pulledTerrain, graph: pulledGraph, pull };
}
