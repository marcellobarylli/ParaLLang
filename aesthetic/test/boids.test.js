// Round 244: the boid flocks over the endless level. A flock's size is drawn from N(20, 10), its members share one
// pastel colour and one solid shape; the boids fly slowly, together, never under the ground or the water, and keep
// out of the trees and the great mushrooms; a flock swoops low now and then; a flock left behind is replaced.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BOIDS, BOID_SHAPES, boidShape, createBoids, createEndlessWorld, flockSize, pastel } from '../src/index.js';
import { createTerrain } from '../../server/src/road/terrain.js';
import { createRandom } from '../src/util/random.js';

const plain = createTerrain(4242);
const kept = new Map();
// The same terrain, its trees kept per chunk (the checks below ask for them often).
const terrain = { ...plain, treesIn: (cx, cz) => { const key = `${cx},${cz}`; if (!kept.has(key)) kept.set(key, plain.treesIn(cx, cz)); return kept.get(key); } };
const treesAround = (x, z) => {
  const out = [];
  for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) out.push(...terrain.treesIn(Math.floor(x / 48) + i, Math.floor(z / 48) + j));
  return out;
};
// A spot over land with many trees round it, and one with few.
// Round 246: the land has more biomes, and within 1200 m of this seed's origin no ground is bare any more; the
// search goes on further out, on a wider grid.
function spot(wanted) {
  const fits = (x, z) => { if (terrain.heightAt(x, z) <= 2) return false; const n = treesAround(x, z).length; return wanted === 'forest' ? n > 150 : n < 6; };
  for (let i = 0; i < 900; i += 1) {
    const [x, z] = [(i % 30) * 80 - 1200, Math.floor(i / 30) * 80 - 1200];
    if (fits(x, z)) return [x, z];
  }
  for (let i = 0; i < 1600; i += 1) {
    const [x, z] = [(i % 40) * 200 - 4000, Math.floor(i / 40) * 200 - 4000];
    if (fits(x, z)) return [x, z];
  }
  throw new Error(`no ${wanted} spot`);
}
const cameraAt = ([x, z]) => ({ position: { x, y: terrain.heightAt(x, z) + 3, z } });

describe('the boid flocks', () => {
  test('a flock\'s size is drawn from a normal distribution of mean 20 and SD 10, at least 1', () => {
    const rng = createRandom(5);
    const sizes = Array.from({ length: 20000 }, () => flockSize(rng.next));
    const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    const sd = Math.sqrt(sizes.reduce((a, b) => a + (b - mean) ** 2, 0) / sizes.length);
    assert.ok(Math.abs(mean - 20) < 0.4, `mean ${mean}`);
    assert.ok(Math.abs(sd - 10) < 0.5, `SD ${sd}`); // a little under 10: the few draws below 1 are raised to 1
    assert.ok(Math.min(...sizes) >= 1);
    assert.ok(sizes.every(Number.isInteger));
    assert.deepEqual(BOIDS.size, { mean: 20, sd: 10, least: 1 });
  });

  test('colours are pastel and go round the rainbow', () => {
    for (let hue = 0; hue < 1; hue += 0.05) {
      const rgb = pastel(hue);
      assert.ok(rgb.every((c) => c >= 0.6 && c <= 0.96), `${hue}: ${rgb}`);
      assert.ok(Math.max(...rgb) - Math.min(...rgb) > 0.2, 'a colour, not a grey');
    }
    const [red, green, blue] = [pastel(0), pastel(1 / 3), pastel(2 / 3)];
    assert.ok(red[0] > red[1] && red[0] > red[2]);
    assert.ok(green[1] > green[0] && green[1] > green[2]);
    assert.ok(blue[2] > blue[0] && blue[2] > blue[1]);
  });

  test('every shape is a closed solid of flat faces, about a boid across', () => {
    for (const name of Object.keys(BOID_SHAPES)) {
      const { positions, normals } = boidShape(name);
      assert.equal(positions.length % 9, 0, name);
      assert.ok(positions.length / 9 >= 4, `${name}: at least four faces`);
      for (let i = 0; i < normals.length; i += 3) assert.ok(Math.abs(Math.hypot(normals[i], normals[i + 1], normals[i + 2]) - 1) < 1e-4, name);
      const reach = Math.max(...positions.map(Math.abs));
      assert.ok(reach > 0.2 && reach < BOIDS.scale, `${name}: ${reach}`);
    }
  });

  test('each flock is one mesh, one colour and one shape; the flocks differ', () => {
    const world = createEndlessWorld({ terrain });
    const boids = createBoids(world, { seed: 3, flocks: 6 });
    const meshes = world.scene.getObjectByName('boids').children;
    assert.equal(meshes.length, 6);
    boids.update(0.016, cameraAt(spot('open')));
    boids.flocks.forEach((flock, f) => {
      const mesh = meshes[f];
      assert.deepEqual([...mesh.material.uniforms.uTint.value.toArray()].map((c) => +c.toFixed(5)), flock.colour.map((c) => +(c * BOIDS.bright).toFixed(5)));
      assert.equal(mesh.geometry.attributes.position.count, flock.size * boidShape(flock.shape).positions.length / 3);
      for (const name of ['position', 'normal', 'uv', 'color']) assert.ok(mesh.geometry.attributes[name], name);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    });
    assert.ok(new Set(boids.flocks.map((f) => f.hue.toFixed(3))).size === 6, 'six colours');
    assert.ok(new Set(boids.flocks.map((f) => f.shape)).size > 1, 'more than one shape');
    assert.equal(boids.stats.boids, boids.flocks.reduce((n, f) => n + f.size, 0));
  });

  for (const where of ['open', 'forest']) {
    test(`over ${where} ground: slow, together, over the ground, out of the trees and the mushrooms, swooping now and then`, () => {
      const at = spot(where);
      const camera = cameraAt(at);
      const mushrooms = [{ x: at[0] + 40, z: at[1], height: 65, cap: 23, stem: 5 }];
      const world = createEndlessWorld({ terrain });
      const boids = createBoids(world, { seed: 4, obstacles: mushrooms });
      const surface = (x, z) => Math.max(terrain.heightAt(x, z), 0);
      let lowest = Infinity;
      const faults = { under: 0, tree: 0, mushroom: 0, speed: 0, apart: 0 };
      for (let frame = 0; frame < 90 * 20; frame += 1) {
        boids.update(1 / 20, camera);
        if (frame % 5) continue;
        for (const flock of boids.boids) {
          const middle = [0, 1, 2].map((k) => flock.reduce((sum, b) => sum + b.p[k], 0) / flock.length);
          for (const { p, v } of flock) {
            const over = p[1] - surface(p[0], p[2]);
            lowest = Math.min(lowest, over);
            if (over < BOIDS.altitude.clear * 0.5 - 1e-6) faults.under += 1;
            const speed = Math.hypot(...v);
            if (speed < BOIDS.speed.least - 1e-6 || speed > BOIDS.speed.most + 1e-6) faults.speed += 1;
            if (Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]) > 40) faults.apart += 1;
            for (const t of treesAround(p[0], p[2])) {
              if (p[1] < t.y + t.height * 0.9 && Math.hypot(p[0] - t.x, p[2] - t.z) < Math.max(0.6, t.height * 0.15)) faults.tree += 1;
            }
            for (const m of mushrooms) {
              const ground = terrain.heightAt(m.x, m.z);
              const radius = p[1] > ground + m.height * 0.68 ? m.cap : m.stem;
              if (p[1] < ground + m.height && Math.hypot(p[0] - m.x, p[2] - m.z) < radius) faults.mushroom += 1;
            }
          }
        }
      }
      assert.deepEqual(faults, { under: 0, tree: 0, mushroom: 0, speed: 0, apart: 0 });
      // A swoop comes low: within a few metres of open ground, or just over the treetops.
      assert.ok(lowest < (where === 'open' ? 7 : 12), `lowest ${lowest}`);
      assert.ok(boids.stats.boids > 0);
    });
  }

  test('flocks left behind are replaced by new ones round the camera', () => {
    const world = createEndlessWorld({ terrain });
    const boids = createBoids(world, { seed: 9 });
    const camera = cameraAt(spot('open'));
    boids.update(0.05, camera);
    const before = boids.flocks.map((f) => `${f.size}:${f.shape}:${f.hue}`);
    // The camera walks 1.2 km, far faster than a boid flies.
    for (let frame = 0; frame < 600; frame += 1) {
      camera.position.x += 2;
      camera.position.y = terrain.heightAt(camera.position.x, camera.position.z) + 3;
      boids.update(0.05, camera);
    }
    const after = boids.flocks.map((f) => `${f.size}:${f.shape}:${f.hue}`);
    assert.ok(after.some((f, k) => f !== before[k]), 'a new flock came');
    for (const flock of boids.boids) {
      const middle = [0, 2].map((k) => flock.reduce((sum, b) => sum + b.p[k], 0) / flock.length);
      assert.ok(Math.hypot(middle[0] - camera.position.x, middle[1] - camera.position.z) <= BOIDS.away + 10);
    }
    assert.equal(world.scene.getObjectByName('boids').children.length, BOIDS.flocks, 'the old meshes are gone');
  });
});

// Round 245: the follower of the boids is the follower of the void's figure dressed for a safari.
describe('the follower of the boids\' figure', () => {
  test('the follower\'s mannequin with a pith helmet, binoculars and a safari\'s colours, lit; the void\'s look unchanged', async () => {
    const { FOLLOWER_LOOKS, createFollower } = await import('../src/index.js');
    const { materials } = createEndlessWorld({ terrain });
    const safari = createFollower(materials, { look: 'safari' });
    const black = createFollower(materials);
    const mesh = (made) => made.group.children[0];
    assert.equal(safari.group.name, 'follower-safari');
    assert.equal(black.group.name, 'follower');
    assert.equal(mesh(safari).material, materials.plain, 'lit as the land is');
    assert.equal(mesh(black).material, materials.void);
    assert.equal(safari.points, 0);
    assert.equal(black.points, 9);
    // Its colours are the safari's: no black, khaki and skin among them.
    const colours = new Set();
    const c = mesh(safari).geometry.attributes.color;
    for (let i = 0; i < c.count; i += 1) colours.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(2)).join(','));
    assert.ok(colours.has(FOLLOWER_LOOKS.safari.colours.shirt.map((v) => v.toFixed(2)).join(',')), 'the khaki shirt');
    assert.ok(colours.has(FOLLOWER_LOOKS.safari.colours.skin.map((v) => v.toFixed(2)).join(',')), 'skin');
    assert.ok(![...colours].includes('0.00,0.00,0.00'), 'nothing black');
    // The helmet's brim is wider than the head; it stands no taller than the follower with its cap.
    const box = mesh(safari).geometry.boundingBox ?? (mesh(safari).geometry.computeBoundingBox(), mesh(safari).geometry.boundingBox);
    assert.ok(box.max.y < 2 && box.max.y > 1.9, `top ${box.max.y}`);
    assert.ok(box.max.x > 0.24, 'the binoculars stand out in front');
  });
});
