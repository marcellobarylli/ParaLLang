// Round 246: the camera's walk through a village or a town. A walk that turns at a crossing is rounded off
// (roadPath.js), so it leaves the streets' middles and cuts inside the corner; nothing stands where it passes.
import { describe, expect, it } from 'vitest';
import { createTerrain } from '../../../../server/src/road/terrain.js';
import { createGraph, nodeId } from '../../../../server/src/road/graph.js';
import { ROAD_CAMERA } from '../roadDirector.js';
import { travelLine } from '../roadPath.js';

const RADIUS = { shrine: 3.2, temple: 16, well: 1.5, fountain: 2.8, stall: 2, stele: 1.1, lion: 1.3, haystack: 2.2 };
const inHouse = (house, x, z, margin) => {
  const [hx, hz] = house.along === 'x' ? [house.w / 2, house.d / 2] : [house.d / 2, house.w / 2];
  return Math.abs(x - house.x) < hx + margin && Math.abs(z - house.z) < hz + margin;
};

function settlements(terrain, cells = 40) {
  const found = new Map();
  for (let i = -cells; i <= cells; i += 1) for (let j = -cells; j <= cells; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) found.set(town.id, town); }
  return [...found.values()];
}

describe('a walk through a settlement', () => {
  it('keeps clear of every house and feature where it turns at a crossing, and so does the camera\'s circle round a crossing', () => {
    let turns = 0;
    for (const seed of [4242, 7, 99, 31337]) {
      const terrain = createTerrain(seed);
      const graph = createGraph(terrain);
      for (const town of settlements(terrain)) {
        const layout = terrain.towns.layoutOf(town);
        const hit = (x, z, margin) => layout.houses.find((house) => inHouse(house, x, z, margin)) ?? layout.features.find((feature) => Math.hypot(x - feature.x, z - feature.z) < RADIUS[feature.kind] + margin) ?? null;
        for (let a = 0; a < town.w; a += 1) {
          for (let b = 0; b < town.h; b += 1) {
            const [i, j] = [town.i0 + a, town.j0 + b];
            // The camera stands, and turns, round a crossing at the frame's distance (round 247: 6.5 to 14 m, by how
            // much of the screen is free), in whatever direction it came from: all of that disc is clear.
            for (const radius of [ROAD_CAMERA.frame.near, 9, 11.5, ROAD_CAMERA.frame.far]) {
              for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
                const [x, z] = [(i + 0.5) * 88 + Math.cos(angle) * radius, (j + 0.5) * 88 + Math.sin(angle) * radius];
                expect(hit(x, z, 0.5), `seed ${seed} ${town.name}: ${radius} m from ${i},${j}`).toBeNull();
              }
            }
            // Every walk of two streets that turns here.
            for (const [di, dj] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
              if (!terrain.towns.ofCell(i + di, j) || !terrain.towns.ofCell(i, j + dj)) continue;
              const line = travelLine(graph, nodeId(i + di, j), nodeId(i, j + dj));
              expect(line).not.toBeNull();
              turns += 1;
              for (const [x, z] of line.points) expect(hit(x, z, 0.8), `seed ${seed} ${town.name}: the walk ${line.sites.join(' → ')} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeNull();
            }
          }
        }
      }
    }
    expect(turns).toBeGreaterThan(40);
  }, 30000); // round 259: about 2 s here, over vitest's 5 s on the CI runner
});
