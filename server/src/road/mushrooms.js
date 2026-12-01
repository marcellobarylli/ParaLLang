// Round 239: the fairy rings (docs/lore-book.md, "What grows in the void"). After each pull a ring of great mushrooms
// comes up round the pulled land: on the first sites out from it whose ground did not move. They stay for good.
//
// Pure and deterministic, as the pulls are: the rings are a function of the graph and the save's list of pulls, so
// the map, the 3D level and the world event put every mushroom in the same place.
//
// A site's ground moves under a pull exactly when it lies within the pull's radius of a pulled site (each site's
// bump is compactly supported: pulls.js). So the ring of pull k is found by walking the graph out from the sites
// pulled so far (the pulls up to and including k), through the sites that moved, and stopping at the first that did
// not. Those are the ring. A mushroom stands a little off its site, on the side away from the site's ways, so the
// way and the place where a character waits stay clear.

import { TALLEST_TREE } from './terrain.js';
import { GRAPH } from './graph.js';
import { PULL, SPREAD, siteDepths, spreadDepths } from './pulls.js';

export const MUSHROOM = Object.freeze({
  height: 5 * TALLEST_TREE, // metres: five times the tallest tree (the owner's measure)
  cap: 0.36, // the cap's radius, as a share of the height
  stem: 0.075, // the stem's radius at the foot, as a share of the height
  off: 1.4, // how far it stands off its site, in stem radii beyond the stem itself
  most: 600, // mushrooms kept at most
});

const hashOf = (text) => {
  let h = 2166136261;
  for (let n = 0; n < text.length; n += 1) { h ^= text.charCodeAt(n); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
};

/**
 * The ring round `sites` (node ids that were pulled): the ids of the first sites out from them, over the ways, whose
 * ground is not moved by a pull of those sites. `radius` is the pull's reach in metres.
 */
export function ringAround(graph, sites, { radius = PULL.radius * (graph.cell ?? GRAPH.cell), spread = [], limit = 20000 } = {}) { // round 255: the graph's own cell
  const stitched = sites.map((id) => graph.node(id)).filter(Boolean);
  if (!stitched.length) return [];
  // Round 256: the sites the void spread to (`spread`) move the ground SPREAD.reach cells round them, less than a
  // stitched site's reach; each site keeps its own reach.
  const pulled = [...stitched.map((node) => ({ node, reach: radius })), ...spread.map((id) => graph.node(id)).filter(Boolean).map((node) => ({ node, reach: SPREAD.reach * (graph.cell ?? GRAPH.cell) }))];
  // The pulled sites by square of `radius`, so "is this site moved" asks only the squares round it.
  const buckets = new Map();
  const keyOf = (bx, bz) => `${bx},${bz}`;
  for (const entry of pulled) {
    const key = keyOf(Math.floor(entry.node.x / radius), Math.floor(entry.node.z / radius));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(entry);
  }
  const moved = (node) => {
    const [bx, bz] = [Math.floor(node.x / radius), Math.floor(node.z / radius)];
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) {
      for (const { node: other, reach } of buckets.get(keyOf(bx + i, bz + j)) ?? []) if (Math.hypot(node.x - other.x, node.z - other.z) < reach) return true;
    }
    return false;
  };
  const seen = new Set(pulled.map((entry) => entry.node.id));
  const queue = [...seen];
  const ring = [];
  for (let n = 0; n < queue.length && n < limit; n += 1) {
    for (const next of graph.neighbours(queue[n])) {
      if (seen.has(next)) continue;
      seen.add(next);
      const node = graph.node(next);
      if (!node) continue;
      if (moved(node)) queue.push(next);
      else ring.push(next);
    }
  }
  return ring.sort();
}

// Where a mushroom stands off its site: the direction from the site with the most room between its ways, leaning
// away from the pulled land it rings.
function placeOff(graph, node, centre, distance) {
  const ways = graph.neighbours(node.id).map((id) => graph.node(id)).filter(Boolean).map((other) => Math.atan2(other.z - node.z, other.x - node.x));
  const outward = Math.atan2(node.z - centre.z, node.x - centre.x);
  let best = outward;
  let bestScore = -Infinity;
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * Math.PI * 2;
    const gap = ways.length ? Math.min(...ways.map((way) => Math.abs(Math.atan2(Math.sin(a - way), Math.cos(a - way))))) : Math.PI;
    const away = Math.cos(a - outward);
    const score = gap + 0.6 * away;
    if (score > bestScore) { bestScore = score; best = a; }
  }
  return { x: node.x + Math.cos(best) * distance, z: node.z + Math.sin(best) * distance };
}

/**
 * Every mushroom of the save's pulls, oldest ring first: [{ id, site, ring, x, z, height, cap, stem, turn, tint, order }].
 * `ring` is the index of the pull it came up after; `order` (0 to 1) is its place round its ring, going round from
 * the east, which is the order the world event raises them in. `id` is the site's id and the ring's.
 */
export function mushroomsOf(graph, pulled = []) {
  const out = [];
  const taken = new Set();
  for (let k = 0; k < pulled.length; k += 1) {
    // Round 256: every site the pulls have lowered, the void's spread too, so the ring is still on unmoved ground.
    const stitched = siteDepths(pulled.slice(0, k + 1));
    const lowered = [...spreadDepths(graph, pulled.slice(0, k + 1)).keys()];
    const sites = [...stitched.keys()];
    const spread = lowered.filter((id) => !stitched.has(id));
    const nodes = sites.map((id) => graph.node(id)).filter(Boolean);
    if (!nodes.length) continue;
    const centre = { x: nodes.reduce((sum, node) => sum + node.x, 0) / nodes.length, z: nodes.reduce((sum, node) => sum + node.z, 0) / nodes.length };
    const ring = ringAround(graph, sites, { spread }).filter((id) => !taken.has(id));
    for (const id of ring) {
      taken.add(id);
      const node = graph.node(id);
      const tint = hashOf(`${id}#${k}`);
      const height = MUSHROOM.height;
      const stem = MUSHROOM.stem * height;
      const at = placeOff(graph, node, centre, stem * (1 + MUSHROOM.off));
      const angle = Math.atan2(node.z - centre.z, node.x - centre.x);
      out.push({
        id, site: id, ring: k, x: at.x, z: at.z, height,
        cap: MUSHROOM.cap * height * (0.9 + 0.2 * tint), stem, turn: tint * Math.PI * 2, tint,
        order: (angle < 0 ? angle + Math.PI * 2 : angle) / (Math.PI * 2),
      });
    }
  }
  return out.slice(-MUSHROOM.most);
}
