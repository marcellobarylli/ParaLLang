// Round 259 (the owner): Ta Prohm in the land once its gate is passed. It stands between the ways, never on a site:
// in the widest space near the gate's site that no way crosses, so the player sees it in the distance. Whatever of
// it reaches out (its trees' crowns too) keeps a tree's width off every way; its ground is flattened under it, and
// the land's own trees give way to the ones it brings. Pure (graph and terrain in, numbers out): tested in Node.
//
// `graph` is server/src/road/graph.js's, `terrain` server/src/road/terrain.js's (or the pulled land's).

// Round 259, amended (the owner, 2026-12-02): off for now. The server still keeps the dungeons passed (`road.ruins`),
// but the road's view builds no ruin, and so flattens no ground and clears no trees. True draws Ta Prohm again.
export const RUINS_SHOWN = false;

export const RUIN_SITE = Object.freeze({
  tree: 5, // metres: a tree's width, kept between the ruin (crowns included) and a way's edge
  way: 0.8, // metres: half a way's width (wayClearance.js)
  search: 160, // metres from the gate's site searched (inside the fog's far edge, so it can be seen)
  near: 30, // metres from the gate's site it never comes nearer than
  step: 6, // metres between the places tried
  minScale: 0.6, // a ruin smaller than this share of its size is not built; another place is looked for
  relief: 7, // metres: the most the ground under it may rise and fall before it is flattened
  dry: 1.5, // metres it keeps above the water
  blend: 14, // metres over which the flattened ground goes back to the land's
  margin: 3, // metres of flat ground beyond what stands on it
});

function segmentDistance(x, z, [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const span2 = dx * dx + dz * dz || 1;
  const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / span2));
  return Math.hypot(x - (ax + dx * u), z - (az + dz * u));
}

/** Every segment of the ways of the sites within `cells` cells of (x, z). */
function segmentsNear(graph, x, z, cells) {
  const segments = [];
  const seen = new Set();
  for (const node of graph.nodesNear(x, z, cells)) {
    for (const other of graph.neighbours(node.id)) {
      const pair = node.id < other ? `${node.id}|${other}` : `${other}|${node.id}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      const points = graph.pathPoints(node.id, other) ?? [];
      for (let n = 1; n < points.length; n += 1) segments.push([points[n - 1], points[n]]);
    }
  }
  return segments;
}

const ring = (x, z, r, count = 8) => [[x, z], ...Array.from({ length: count }, (unused, k) => [x + r * Math.cos((k / count) * 2 * Math.PI), z + r * Math.sin((k / count) * 2 * Math.PI)])];

/**
 * Where a ruin of `radius` (all of it) and `ground` (what stands on the ground) metres goes, near the site `nodeId`:
 * { x, z, y, yaw, scale, flat, blend, reach } or null when nowhere near will do. `y` is the flattened ground's
 * height, `yaw` turns its front (+z) towards the site, `flat` is the radius of the flat ground and `blend` the ring
 * round it where the ground goes back to the land's; `reach` is how far the ruin reaches (its trees replace the
 * land's inside it). `avoid`: [{ x, z, reach }] that it keeps off (the fairy rings).
 */
export function ruinSite({ graph, terrain, nodeId, radius, ground, avoid = [] }) {
  const site = graph.node(nodeId);
  if (!site) return null;
  const S = RUIN_SITE;
  const segments = segmentsNear(graph, site.x, site.z, Math.ceil(S.search / graph.cell) + 2);
  const inTown = (x, z) => Boolean(terrain.towns?.near?.(x, z));
  const water = (x, z) => terrain.waterAt?.(x, z) ?? terrain.waterY;
  // The ways by buckets of BUCKET metres: a place only asks those within `cap` of it (beyond that the ruin is whole).
  const BUCKET = 24;
  const cap = radius + S.tree + S.way + 1;
  const buckets = new Map();
  for (const segment of segments) {
    const [[ax, az], [bx, bz]] = segment;
    for (let bi = Math.floor(Math.min(ax, bx) / BUCKET); bi <= Math.floor(Math.max(ax, bx) / BUCKET); bi += 1) {
      for (let bj = Math.floor(Math.min(az, bz) / BUCKET); bj <= Math.floor(Math.max(az, bz) / BUCKET); bj += 1) {
        const key = `${bi},${bj}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(segment);
      }
    }
  }
  const reachBuckets = Math.ceil(cap / BUCKET);
  const clearAt = (x, z) => {
    let least = cap;
    const [ci, cj] = [Math.floor(x / BUCKET), Math.floor(z / BUCKET)];
    for (let bi = ci - reachBuckets; bi <= ci + reachBuckets; bi += 1) {
      for (let bj = cj - reachBuckets; bj <= cj + reachBuckets; bj += 1) {
        for (const [a, b] of buckets.get(`${bi},${bj}`) ?? []) least = Math.min(least, segmentDistance(x, z, a, b));
      }
    }
    return least - S.way;
  };
  let best = null;
  const span = Math.floor(S.search / S.step);
  for (let i = -span; i <= span; i += 1) {
    for (let j = -span; j <= span; j += 1) {
      // On a grid of the world's, so the same place is found from wherever it is asked.
      const x = (Math.round(site.x / S.step) + i) * S.step;
      const z = (Math.round(site.z / S.step) + j) * S.step;
      const away = Math.hypot(x - site.x, z - site.z);
      if (away > S.search || away < S.near) continue;
      const clear = clearAt(x, z);
      const scale = Math.min(1, (clear - S.tree) / radius);
      if (scale < S.minScale) continue;
      // The best it could score (on ground with no relief): no better than the best so far, the ground is not read.
      if (best && scale * 10 - 2 * (away / S.search) <= best.score) continue;
      const flat = ground * scale + S.margin;
      const samples = ring(x, z, flat, 12).concat(ring(x, z, flat / 2, 6).slice(1));
      if (samples.some(([px, pz]) => inTown(px, pz) || (terrain.plateauAt?.(px, pz) ?? 0) > 0.5)) continue;
      const heights = samples.map(([px, pz]) => terrain.heightAt(px, pz));
      if (samples.some(([px, pz], n) => heights[n] < water(px, pz) + S.dry)) continue;
      const relief = Math.max(...heights) - Math.min(...heights);
      if (relief > S.relief) continue;
      if (avoid.some((thing) => Math.hypot(thing.x - x, thing.z - z) < radius * scale + thing.reach)) continue;
      // The whole ruin first, then the flattest ground, then the nearest to the site.
      const score = scale * 10 - relief * 0.4 - 2 * (away / S.search);
      if (!best || score > best.score) best = { x, z, scale, flat, clear, heights, score };
    }
  }
  if (!best) return null;
  const y = best.heights.reduce((sum, h) => sum + h, 0) / best.heights.length;
  // The ground goes back to the land's before a way: the track is laid on the land as it is.
  const blend = Math.max(2, Math.min(S.blend, best.clear - best.flat - 2));
  return Object.freeze({
    x: best.x, z: best.z, y, scale: best.scale, flat: best.flat, blend, reach: radius * best.scale,
    yaw: Math.atan2(site.x - best.x, site.z - best.z),
  });
}

const smooth01 = (value) => { const u = Math.min(1, Math.max(0, value)); return u * u * (3 - 2 * u); };

/**
 * `terrain` with the ground flattened under each ruin of `sites` (ruinSite's) and the land's trees and undergrowth
 * gone from where a ruin reaches. The level is built on it; the graph and the road's track keep the land as it is
 * (a ruin's blend ends before any way).
 */
export function withRuins(terrain, sites) {
  // `sites` is read on every call: a ruin placed later (the gate passed while the view is up) counts from then on.
  const list = sites;
  const heightAt = (x, z) => {
    if (!list.length) return terrain.heightAt(x, z);
    let h = terrain.heightAt(x, z);
    for (const s of list) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.flat + s.blend) h = s.y + (h - s.y) * smooth01((d - s.flat) / s.blend);
    }
    return h;
  };
  const within = (x, z, pad = 0) => list.some((s) => Math.hypot(x - s.x, z - s.z) < Math.max(s.flat, s.reach) + pad);
  return Object.freeze({
    ...terrain,
    heightAt,
    surfaceAt: (x, z) => (list.some((s) => Math.hypot(x - s.x, z - s.z) < s.flat + s.blend) ? Math.max(heightAt(x, z), terrain.surfaceAt(x, z) - terrain.heightAt(x, z) + heightAt(x, z)) : terrain.surfaceAt(x, z)),
    treesIn: (cx, cz) => terrain.treesIn(cx, cz).filter((tree) => !within(tree.x, tree.z, 2)),
    undergrowthIn: (cx, cz) => (terrain.undergrowthIn?.(cx, cz) ?? []).filter((plant) => !within(plant.x, plant.z)),
  });
}
