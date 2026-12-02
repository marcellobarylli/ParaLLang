// Round 259: Ta Prohm in the land (scene/ruinSite.js). Between the ways, a tree's width off every one, on dry flat
// ground out of the settlements, near the gate's site; the ground flattened under it and the land's trees gone.
import { describe, expect, test } from 'vitest';
import { createTerrain } from '../../../server/src/road/terrain.js';
import { createGraph } from '../../../server/src/road/graph.js';
import { RUINS_SHOWN, RUIN_SITE, ruinSite, withRuins } from '../scene/ruinSite.js';

// The owner, 2026-12-02: off for now; the placement below is kept for when it is turned on.
test('Ta Prohm is not drawn in the land for now', () => expect(RUINS_SHOWN).toBe(false));

const RUIN = { radius: 30, ground: 27 }; // about createTaProhmRuin's

function segmentDistance(x, z, [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * u), z - (az + dz * u));
}

describe.each([1, 7, 4242])('seed %i', (seed) => {
  const terrain = createTerrain(seed);
  const graph = createGraph(terrain);
  const sites = [graph.start, ...graph.neighbours(graph.start).slice(0, 2)];

  test.each(sites)('near %s: clear of every way, dry, flat enough, in sight', (nodeId) => {
    const site = ruinSite({ graph, terrain, nodeId, ...RUIN });
    expect(site).not.toBeNull();
    const node = graph.node(nodeId);
    const away = Math.hypot(site.x - node.x, site.z - node.z);
    expect(away).toBeGreaterThanOrEqual(RUIN_SITE.near);
    expect(away).toBeLessThanOrEqual(RUIN_SITE.search);
    expect(site.scale).toBeGreaterThanOrEqual(RUIN_SITE.minScale);
    expect(site.scale).toBeLessThanOrEqual(1);
    // Every way near it: the ruin (crowns too) keeps a tree's width off its edge, and the flattening ends before it.
    let nearest = Infinity;
    for (const near of graph.nodesNear(site.x, site.z, 3)) {
      expect(Math.hypot(near.x - site.x, near.z - site.z)).toBeGreaterThan(site.reach); // never on a site
      for (const other of graph.neighbours(near.id)) {
        const points = graph.pathPoints(near.id, other);
        for (let n = 1; n < points.length; n += 1) nearest = Math.min(nearest, segmentDistance(site.x, site.z, points[n - 1], points[n]));
      }
    }
    expect(nearest - RUIN_SITE.way).toBeGreaterThanOrEqual(site.reach + RUIN_SITE.tree - 1e-6);
    expect(nearest - RUIN_SITE.way).toBeGreaterThan(site.flat + site.blend);
    expect(terrain.towns.near(site.x, site.z)).toBeFalsy();
    expect(terrain.heightAt(site.x, site.z)).toBeGreaterThan(terrain.waterY + RUIN_SITE.dry);
    // Its front turns to the gate's site.
    expect(Math.abs(Math.atan2(node.x - site.x, node.z - site.z) - site.yaw)).toBeLessThan(1e-9);
    // The same place, asked again.
    expect(ruinSite({ graph, terrain, nodeId, ...RUIN })).toEqual(site);
  });

  test('the ground is flat under it, goes back to the land\'s, and the land\'s trees give way', () => {
    const site = ruinSite({ graph, terrain, nodeId: graph.start, ...RUIN });
    const list = [];
    const flattened = withRuins(terrain, list);
    expect(flattened.heightAt(site.x, site.z)).toBe(terrain.heightAt(site.x, site.z)); // nothing until it is placed
    list.push(site);
    for (const [dx, dz] of [[0, 0], [site.flat * 0.9, 0], [0, -site.flat * 0.7]]) expect(flattened.heightAt(site.x + dx, site.z + dz)).toBeCloseTo(site.y, 6);
    const out = [site.x + site.flat + site.blend + 1, site.z];
    expect(flattened.heightAt(...out)).toBe(terrain.heightAt(...out));
    const [cx, cz] = [Math.floor(site.x / 48), Math.floor(site.z / 48)];
    const inside = (tree) => Math.hypot(tree.x - site.x, tree.z - site.z) < Math.max(site.flat, site.reach);
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) expect(flattened.treesIn(cx + i, cz + j).some(inside)).toBe(false);
  });
});
