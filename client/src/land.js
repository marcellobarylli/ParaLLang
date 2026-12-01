// Round 213 (issue #23): the land of a road as this browser stands on it: the landscape of the road's seed with the
// pulls the learner has watched (server/src/road/pulls.js). The map, the 3D level and the world event all take it
// from here, so they agree. The last few are kept: a pull is solved once.
import { createTerrain } from '../../server/src/road/terrain.js';
import { createGraph, spacingOf } from '../../server/src/road/graph.js';
import { pullKey, withPulls } from '../../server/src/road/pulls.js';
import { mushroomsOf } from '../../server/src/road/mushrooms.js';

const kept = new Map();

/** What identifies a land: its seed, its pulls and (round 255) its graph's spacing (none written at 1x). */
export const landKey = (seed, pulled = [], spacing = 1) => `${seed}${spacingOf(spacing) === 1 ? '' : `@${spacingOf(spacing)}`}#${pullKey(pulled ?? [])}`;

/**
 * { terrain, graph, plain, key }: the pulled land and its graph (the plain ones when nothing is pulled), and
 * `plain`, the same land with no pulls ({ terrain, graph }). Round 255: `spacing`, the road's (graph.js). Round 239: `mushrooms`, the fairy rings that came up
 * after the pulls (server/src/road/mushrooms.js), worked out when first asked for.
 */
export function landOf(seed, pulled = [], spacing = 1) {
  const key = landKey(seed, pulled, spacing);
  if (kept.has(key)) return kept.get(key);
  const plainKey = landKey(seed, [], spacing);
  // Round 255: one landscape for every spacing of its graph.
  const terrainOf = () => [...kept.values()].find((land) => land.seed === seed)?.plain.terrain ?? createTerrain(seed);
  const plain = kept.get(plainKey)?.plain ?? (() => { const terrain = terrainOf(); return { terrain, graph: createGraph(terrain, { spacing }) }; })();
  const made = withPulls(plain.terrain, plain.graph, pulled ?? []);
  let mushrooms = null;
  const land = Object.freeze({ terrain: made.terrain, graph: made.graph, plain, key, seed, get mushrooms() { mushrooms ??= mushroomsOf(plain.graph, pulled ?? []); return mushrooms; } });
  if (kept.size >= 6) kept.delete(kept.keys().next().value);
  kept.set(key, land);
  return land;
}
