// Round 259 (the owner): a legacy dungeon's gate stands at one site ahead: not walked to before, outside the villages
// and towns, off the mountains and the chasm plateaus; the conditions give way only when no site meets them, the
// village last.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain } from '../src/road/terrain.js';
import { createGraph } from '../src/road/graph.js';
import { gateSiteOf } from '../src/road/service.js';

const graph = createGraph(createTerrain(4242));
const near = graph.nodesNear(0, 0, 30);
const plainSites = near.filter((node) => !node.town && !['highland', 'snow'].includes(node.cover) && !node.plateau).map((node) => node.id);
const town = near.find((node) => node.town)?.id;
const mountain = near.find((node) => !node.town && ['highland', 'snow'].includes(node.cover))?.id;
const road = (walked = []) => ({ seed: 4242, step: 7, at: plainSites[0], walk: walked, trail: walked, cleared: walked });
const sites = (ids) => ids.map((id) => ({ id, from: plainSites[0] }));

test('the gate takes a plain, unwalked site over a town, a mountain or a site walked to', () => {
  assert.ok(town && mountain && plainSites.length > 4, 'the test land has all three');
  const walked = plainSites[1];
  const fresh = plainSites[2];
  assert.equal(gateSiteOf(graph, road([walked]), sites([town, mountain, walked, fresh])), fresh);
  // The mountains give way first, then the walking, and a village last of all.
  assert.equal(gateSiteOf(graph, road([walked]), sites([town, mountain, walked])), mountain);
  assert.equal(gateSiteOf(graph, road([walked]), sites([town, walked])), walked);
  assert.equal(gateSiteOf(graph, road([]), sites([town])), town);
});

test('the pick is one site, and the same while the learner stands where they are', () => {
  const ahead = sites(plainSites.slice(1, 6));
  const pick = gateSiteOf(graph, road(), ahead);
  assert.ok(ahead.some((site) => site.id === pick));
  assert.equal(gateSiteOf(graph, road(), [...ahead].reverse()), pick);
});
