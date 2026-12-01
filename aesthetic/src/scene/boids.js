import {
  BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute, Group,
  IcosahedronGeometry, Matrix4, Mesh, OctahedronGeometry, TetrahedronGeometry, Vector3,
} from 'three';
import { createPS1Material } from '../ps1/material.js';
import { createRandom } from '../util/random.js';

// Round 244: flocks of boids over the endless level (the owner: "pretty slow and peaceful and just kinda fly and
// flock around the sky, sometimes swooping closer to the ground and avoiding collision objects"). Each boid follows
// Reynolds' three rules (separation, alignment, cohesion) within its own flock, seeks its flock's goal, keeps off the
// ground and the water, and steers round the trees and the great mushrooms. A flock's size is drawn from a normal
// distribution (mean 20, SD 10, at least 1); its members share one pastel colour and one solid shape, and flocks
// differ. A flock follows the camera loosely: its goal is picked near it, and a flock left far behind is replaced by
// a new one (drawn afresh) in the fog round the camera. All of a flock is one mesh, its vertices written each frame (no
// instancing in the PS1 shader).
//
// Round 248: the trees and mushrooms are kept further off (5 m) and steered round smoothly, every push growing from
// nothing and the steering eased in, so a boid no longer jerks near a tree. And two hunters fly among the flocks:
// single boids three times the size and 1.3 times as fast, which rest, then chase the nearest flock; the boids flee
// them, so a flock opens round a hunter and closes again behind it.

export const BOIDS = Object.freeze({
  flocks: 3,
  size: Object.freeze({ mean: 20, sd: 10, least: 1 }),
  scale: 0.9, // metres across a boid
  bright: 1.25, // the tint over the pastel colour
  speed: Object.freeze({ least: 2, cruise: 3.2, most: 4.4 }), // metres a second: slow
  steer: 1.6, // the most acceleration, m/s²: gentle turns
  sight: 10, // a boid sees the flockmates within this many metres
  apart: 2.8, // and keeps this far from them
  weights: Object.freeze({ cohesion: 0.4, alignment: 0.7, separation: 1.8, goal: 0.55, ground: 3, obstacle: 2.6, flee: 5, chase: 1.2 }),
  // Height over the ground or the water: where a flock cruises, how low a swoop goes, and the least it keeps.
  altitude: Object.freeze({ cruise: Object.freeze([10, 28]), swoop: Object.freeze([2.5, 5]), clear: 1.8 }),
  swoop: Object.freeze({ every: Object.freeze([20, 45]), lasts: Object.freeze([10, 16]) }), // seconds
  roam: Object.freeze({ least: 30, most: 110, swoop: 55 }), // how far from the camera a flock's goal is picked
  facing: 0.85, // the share of goals picked in front of the camera (within `arc` radians of the way it looks)
  arc: 1.1,
  retarget: 28, // seconds before a goal not reached is picked again
  away: 240, // a flock whose middle is further than this from the camera comes back
  behind: Object.freeze({ far: 130, angle: 1.75 }), // so does one this far off and this far (radians) round from the view
  jump: 45, // metres a second: a camera faster than this (the arrival from the sky, a cut) has the flocks placed again
  back: Object.freeze([120, 175]), // in the fog this far from the camera
  // Round 248: the trees and the mushrooms are kept further off, and steered round smoothly (the owner: "they move
  // jarringly when they get close to trees"). `margin` is kept clear of an obstacle's side and top; a gentle push
  // begins `soft` metres beyond it; the path is looked along `look` seconds ahead.
  margin: 5,
  soft: 4,
  ahead: 1.4, // seconds of flight looked ahead for the ground
  look: 4,
  smooth: 0.3, // seconds: the steering is eased in over about this long, so no turn starts or stops at once
  turn: 0.25, // seconds: and the way a boid faces, and its bank, follow its flight over about this long
  // Round 248: the hunters (the owner: "single, larger boids (3x the size) that chase the boids, 1.3 times as fast").
  // Each flies alone, rests a while, then picks the nearest flock and chases its nearest boid until it is close or
  // tires; a boid flees one that comes near, so a flock opens round a hunter and closes again behind it.
  hunters: Object.freeze({
    count: 2,
    scale: 3, // times a boid
    speed: 1.3, // times a boid's speeds
    agility: 1, // times a boid's acceleration: the same push at a higher speed turns wider, so a boid can out-turn it
    sight: 90, // metres: a resting hunter picks a flock within this, else the nearest
    catch: 4, // metres: as close as a chase gets before it breaks off (its momentum carries it a little closer)
    chase: Object.freeze([10, 22]), // seconds a chase lasts at most, counted once it is within `strike` of its prey
    strike: 35, // metres
    approach: 40, // seconds it may take to come within `strike` before it gives up
    rest: Object.freeze([8, 22]), // seconds between chases
    altitude: Object.freeze([14, 34]), // where it rests, over the ground
    apart: 12, // metres: hunters keep this far from each other
    fear: 18, // metres: a boid flees a hunter this near
    lead: 0.6, // seconds: a boid flees from where the hunter will be
  }),
  chunk: 48, // the terrain's chunk (the trees are asked for per chunk)
});

// The shapes a flock may take: solids of euclidean space, each about one unit across, the long ones along +z (the
// way a boid flies).
const SHEAR = new Matrix4().set(1, 0, 0.45, 0, 0, 1, 0.3, 0, 0, 0, 1, 0, 0, 0, 0, 1);
const ALONG = new Matrix4().makeRotationX(Math.PI / 2); // a cylinder's or a cone's axis (y) turned to z
function bipyramid(sides, length, radius) {
  const out = [];
  const ring = (k) => [Math.cos((k / sides) * Math.PI * 2) * radius, Math.sin((k / sides) * Math.PI * 2) * radius, 0];
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [ring(k), ring(k + 1)];
    out.push(...a, ...b, 0, 0, length / 2, ...b, ...a, 0, 0, -length / 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(out, 3));
  return g;
}
export const BOID_SHAPES = Object.freeze({
  tetrahedron: () => new TetrahedronGeometry(0.62, 0),
  cube: () => new BoxGeometry(0.62, 0.62, 0.62),
  octahedron: () => new OctahedronGeometry(0.55, 0).scale(0.9, 0.8, 1.2),
  dodecahedron: () => new DodecahedronGeometry(0.5, 0),
  icosahedron: () => new IcosahedronGeometry(0.52, 0),
  rhombohedron: () => new BoxGeometry(0.5, 0.5, 0.6).applyMatrix4(SHEAR),
  'rhombic bipyramid': () => bipyramid(4, 1.2, 0.36),
  'triangular bipyramid': () => bipyramid(3, 1.1, 0.42),
  'pentagonal bipyramid': () => bipyramid(5, 1, 0.42),
  'square pyramid': () => new ConeGeometry(0.45, 0.9, 4).applyMatrix4(ALONG),
  'triangular prism': () => new CylinderGeometry(0.4, 0.4, 0.9, 3).applyMatrix4(ALONG),
  'hexagonal prism': () => new CylinderGeometry(0.36, 0.36, 0.7, 6).applyMatrix4(ALONG),
  cuboid: () => new BoxGeometry(0.4, 0.3, 0.95),
});

// The owner (2026-12-01): a hunter is a red tetrahedron, the same size as before, one point forward (along +z, the way
// it flies): a three-sided pyramid. It is not one of the flocks' shapes.
function pointed() {
  const tip = [0, 0, 0.6];
  const back = [0, 1, 2].map((k) => [Math.cos((k / 3) * Math.PI * 2 + Math.PI / 2) * 0.48, Math.sin((k / 3) * Math.PI * 2 + Math.PI / 2) * 0.48, -0.35]);
  const faces = [[tip, back[0], back[1]], [tip, back[1], back[2]], [tip, back[2], back[0]], [back[0], back[2], back[1]]];
  const middle = [0, 0, (0.6 - 0.35 * 3) / 4];
  const out = [];
  for (const [a, b, c] of faces) {
    // Each face turned outward: its normal points away from the middle.
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const outward = [0, 1, 2].reduce((sum, k) => sum + n[k] * ((a[k] + b[k] + c[k]) / 3 - middle[k]), 0) > 0;
    out.push(...a, ...(outward ? b : c), ...(outward ? c : b));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(out, 3));
  return g;
}
export const HUNTER = Object.freeze({ shape: 'pointed tetrahedron', colour: Object.freeze([0.86, 0.12, 0.1]) });
const SHAPES = { ...BOID_SHAPES, [HUNTER.shape]: pointed };

/** A shape's triangles, flat-shaded: { positions, normals } as flat arrays, one vertex per corner of a face. */
export function boidShape(name, scale = BOIDS.scale) {
  let g = SHAPES[name]();
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('normal');
  g.scale(scale, scale, scale);
  g.computeVertexNormals(); // non-indexed: each face its own normal
  return { positions: Array.from(g.attributes.position.array), normals: Array.from(g.attributes.normal.array) };
}

/** A pastel colour of the rainbow at `hue` (0 to 1): light and soft, as rgb from 0 to 1. */
export function pastel(hue, saturation = 0.72, lightness = 0.8) {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const f = (n) => { const k = (n + hue * 12) % 12; return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

/** A flock's size: a draw from the normal distribution of BOIDS.size, rounded, at least `least`. */
export function flockSize(next, { mean, sd, least } = BOIDS.size) {
  const z = Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()); // Box–Muller
  return Math.max(least, Math.round(mean + sd * z));
}

const smooth01 = (value) => { const u = Math.min(1, Math.max(0, value)); return u * u * (3 - 2 * u); };

const clampLength = (v, most) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  if (l > most) { v[0] *= most / l; v[1] *= most / l; v[2] *= most / l; }
  return v;
};

/**
 * Flocks of boids for the endless level, added to `world.scene`. Options:
 *   terrain     { heightAt, treesIn, waterY } (the level's own: world.terrain)
 *   obstacles   the great mushrooms ([{ x, z, height, cap, stem }], server/src/road/mushrooms.js)
 *   flocks, seed
 * Returns { group, flocks, update(dt, camera), stats }. Flocks are placed round the camera on the first update.
 */
export function createBoids(world, { terrain = world.terrain, obstacles = [], flocks: count = BOIDS.flocks, seed = 11 } = {}) {
  const rng = createRandom(seed);
  const group = new Group();
  group.name = 'boids';
  world.scene.add(group);
  const surface = (x, z) => Math.max(terrain.heightAt(x, z), terrain.waterY ?? 0);
  const names = Object.keys(BOID_SHAPES);

  // The trees, asked for per chunk and kept for a while (they never change).
  const trees = new Map();
  const treesNear = (x, z) => {
    const [cx, cz] = [Math.floor(x / BOIDS.chunk), Math.floor(z / BOIDS.chunk)];
    const out = [];
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        const key = `${cx + i},${cz + j}`;
        if (!trees.has(key)) {
          if (trees.size > 96) trees.delete(trees.keys().next().value);
          const list = (terrain.treesIn?.(cx + i, cz + j) ?? []).map((t) => ({
            x: t.x, z: t.z, top: t.y + t.height, radius: Math.max(1.2, t.height * 0.32), cap: null,
          }));
          trees.set(key, list);
        }
        out.push(...trees.get(key));
      }
    }
    return out;
  };
  // A mushroom is a stem up to under its cap and a cap above.
  const mushrooms = obstacles.map((m) => {
    const ground = terrain.heightAt(m.x, m.z);
    return { x: m.x, z: m.z, top: ground + m.height, radius: m.stem, cap: { radius: m.cap, from: ground + m.height * 0.68 } };
  });

  // A new flock in slot `f`: its size, shape and colour drawn afresh, and its mesh made for them.
  function hatch(f) {
    const old = flocks[f];
    if (old) {
      group.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.dispose();
    }
    const size = flockSize(rng.next);
    const shape = names[Math.floor(rng.next() * names.length)];
    const hue = rng.next();
    const colour = pastel(hue);
    const base = boidShape(shape);
    const corners = base.positions.length / 3;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(size * corners * 3), 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(new Float32Array(size * corners * 3), 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(size * corners * 2), 2));
    geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(size * corners * 3).fill(1), 3));
    // A little brighter than the colour, as the flowers are (round 192): the light and the fog take some away.
    const material = createPS1Material(world.uniforms, { name: `boids-${f}`, tint: colour.map((c) => c * BOIDS.bright) });
    const mesh = new Mesh(geometry, material);
    mesh.name = `flock:${f}`;
    mesh.frustumCulled = false; // the vertices move every frame; the flock is small
    group.add(mesh);
    flocks[f] = {
      size, shape, hue, colour, base, corners, mesh,
      boids: Array.from({ length: size }, () => ({ p: [0, 0, 0], v: [0, 0, 0], a: [0, 0, 0] })),
      goal: [0, 0, 0], since: 0, swooping: false, placed: false,
      nextSwoop: old ? rng.range(...BOIDS.swoop.every) : rng.range(...BOIDS.swoop.every) * (0.3 + 0.7 * f / Math.max(1, count)),
    };
    return flocks[f];
  }
  const flocks = [];
  for (let f = 0; f < count; f += 1) hatch(f);

  // How far `q` is inside an obstacle's reach (its radius and the margin), horizontally: > 0 inside, else 0.
  function inside(obstacle, q) {
    if (q[1] > obstacle.top + BOIDS.margin) return 0;
    const radius = obstacle.cap && q[1] > obstacle.cap.from - BOIDS.margin ? obstacle.cap.radius : obstacle.radius;
    return Math.max(0, radius + BOIDS.margin - Math.hypot(q[0] - obstacle.x, q[2] - obstacle.z));
  }

  // A goal near the camera, not in a tree or a mushroom: a swoop's goal is low over open ground, or, among trees,
  // just over their tops.
  function pickGoal(flock, camera) {
    let goal = null;
    // Mostly in front of the camera, where the flock is seen.
    const look = camera.getWorldDirection?.(new Vector3());
    const facing = look && Math.hypot(look.x, look.z) > 0.1 ? Math.atan2(look.z, look.x) : null;
    for (let tries = 0; tries < 8 && !goal; tries += 1) {
      const a = facing !== null && rng.next() < BOIDS.facing ? facing + rng.range(-BOIDS.arc, BOIDS.arc) : rng.range(0, Math.PI * 2);
      const d = flock.swooping ? rng.range(BOIDS.roam.least, BOIDS.roam.swoop) : rng.range(BOIDS.roam.least, BOIDS.roam.most);
      const [x, z] = [camera.position.x + Math.cos(a) * d, camera.position.z + Math.sin(a) * d];
      const lift = flock.swooping ? rng.range(...BOIDS.altitude.swoop) : rng.range(...BOIDS.altitude.cruise);
      const q = [x, surface(x, z) + lift, z];
      if (mushrooms.some((m) => inside(m, q) > 0)) continue;
      const trees = treesNear(x, z).filter((t) => inside(t, q) > 0);
      if (trees.length && tries < 7) continue;
      if (trees.length) q[1] = Math.max(...trees.map((t) => t.top)) + BOIDS.margin + 1;
      goal = q;
    }
    if (goal) flock.goal = goal;
    flock.since = 0;
  }

  // The flock in a loose ball at a spot `distance` from the camera, all flying one way.
  function place(flock, camera, [least, most]) {
    const spread = 2 + Math.sqrt(flock.size) * 1.2;
    // A spot clear of the mushrooms, flock and all, and over the trees.
    let x;
    let z;
    const look = camera.getWorldDirection?.(new Vector3());
    const facing = look && Math.hypot(look.x, look.z) > 0.1 ? Math.atan2(look.z, look.x) : null;
    for (let tries = 0; tries < 12; tries += 1) {
      const a = facing !== null && rng.next() < BOIDS.facing ? facing + rng.range(-BOIDS.arc, BOIDS.arc) : rng.range(0, Math.PI * 2);
      const d = rng.range(least, most);
      [x, z] = [camera.position.x + Math.cos(a) * d, camera.position.z + Math.sin(a) * d];
      if (!mushrooms.some((m) => Math.hypot(x - m.x, z - m.z) < m.cap.radius + BOIDS.margin + spread)) break;
    }
    const tops = treesNear(x, z).filter((t) => Math.hypot(x - t.x, z - t.z) < t.radius + BOIDS.margin + spread).map((t) => t.top);
    const y = Math.max(surface(x, z) + rng.range(...BOIDS.altitude.cruise), ...tops.map((top) => top + BOIDS.margin + spread * 0.4));
    const heading = rng.range(0, Math.PI * 2);
    for (const boid of flock.boids) {
      boid.p = [x + rng.range(-spread, spread), y + rng.range(-spread, spread) * 0.4, z + rng.range(-spread, spread)];
      const turn = heading + rng.range(-0.3, 0.3);
      boid.v = [Math.cos(turn) * BOIDS.speed.cruise, 0, Math.sin(turn) * BOIDS.speed.cruise];
      boid.a = [0, 0, 0];
      boid.f = null;
    }
    flock.swooping = false;
    flock.placed = true;
    pickGoal(flock, camera);
  }

  // Round 248: steers a flier (a boid or a hunter, `extra` metres wider than a boid) round an obstacle, a vertical
  // cylinder to its top and a mushroom's cap above, smoothly: every push grows from nothing, so no turn starts at once.
  // Two parts: a field that pushes out from the obstacle's side, from `soft` metres beyond the margin to full at the
  // side; and a turn aside from the path, by how close the path will pass and how soon. Over a tree's top the push
  // fades out within the margin, and near the top it also lifts.
  function avoid(acc, { p, v }, obstacle, extra = 0) {
    const margin = BOIDS.margin + extra;
    const vertical = 1 - smooth01((p[1] - obstacle.top) / margin);
    if (vertical <= 0) return;
    // A mushroom's stem widens into its cap over the margin under the cap.
    const radius = obstacle.cap
      ? obstacle.radius + (obstacle.cap.radius - obstacle.radius) * smooth01((p[1] - obstacle.cap.from + margin) / margin)
      : obstacle.radius;
    const [rx, rz] = [p[0] - obstacle.x, p[2] - obstacle.z];
    const d = Math.hypot(rx, rz) || 1e-3;
    const reach = radius + margin;
    if (d > reach + BOIDS.soft + Math.hypot(v[0], v[2]) * BOIDS.look) return;
    const field = 1 - smooth01((d - radius) / (margin + BOIDS.soft));
    // Within the margin the push steepens, so neither flockmates nor a goal can press a flier on into the side.
    const deep = Math.max(0, 1 - (d - radius) / margin) ** 3 * 3;
    let [ax, az] = [(rx / d) * (field * field + deep), (rz / d) * (field * field + deep)];
    const s2 = v[0] * v[0] + v[2] * v[2];
    if (s2 > 1e-4) {
      const t = -(rx * v[0] + rz * v[2]) / s2; // seconds to the closest approach
      if (t > 0 && t < BOIDS.look) {
        const [cx, cz] = [rx + v[0] * t, rz + v[2] * t];
        const m = Math.hypot(cx, cz);
        if (m < reach) {
          const sv = Math.sqrt(s2);
          const [lx, lz] = m > 0.05 ? [cx / m, cz / m] : [v[2] / sv, -v[0] / sv]; // dead on: to its right
          const w = (1 - m / reach) * (1 - smooth01(t / BOIDS.look)) * smooth01(t / 0.6);
          ax += lx * w;
          az += lz * w;
        }
      }
    }
    const k = BOIDS.weights.obstacle * BOIDS.steer * vertical;
    acc[0] += ax * k;
    acc[2] += az * k;
    const near = Math.max(field, 1 - smooth01((d - radius) / margin));
    if (!obstacle.cap) acc[1] += near * k * 0.5 * smooth01((p[1] - obstacle.top + 4) / 4); // up and over a top that is near
    // Under a mushroom's cap and rising into it: level off beneath it.
    else if (p[1] < obstacle.cap.from && d < obstacle.cap.radius + margin) acc[1] -= k * smooth01((p[1] - obstacle.cap.from + margin + BOIDS.soft) / BOIDS.soft);
  }

  // Round 248: a boid flees the hunters near it, from where each will be in a moment: the nearer, the harder (a
  // chasing hunter more than a resting one), and a little upward.
  function flee(acc, boid) {
    for (const hunter of hunters) {
      const lead = BOIDS.hunters.lead;
      const d = [boid.p[0] - hunter.p[0] - hunter.v[0] * lead, boid.p[1] - hunter.p[1] - hunter.v[1] * lead, boid.p[2] - hunter.p[2] - hunter.v[2] * lead];
      const l = Math.hypot(d[0], d[1], d[2]) || 1e-3;
      if (l > BOIDS.hunters.fear) continue;
      const w = (1 - l / BOIDS.hunters.fear) ** 2 * BOIDS.weights.flee * BOIDS.steer * (hunter.mode === 'chase' ? 1 : 0.5);
      acc[0] += (d[0] / l) * w;
      acc[1] += (d[1] / l) * w + w * 0.15;
      acc[2] += (d[2] / l) * w;
    }
  }

  // The ground and the water, under a flier and where it will be: pushed up within twice `clear` (plus `extra`).
  function keepUp(acc, { p, v }, extra = 0) {
    const ahead = [p[0] + v[0] * BOIDS.ahead, p[1] + v[1] * BOIDS.ahead, p[2] + v[2] * BOIDS.ahead];
    const floor = Math.max(surface(p[0], p[2]), surface(ahead[0], ahead[2])) + extra;
    const over = Math.min(p[1], ahead[1]) - floor;
    const keep = BOIDS.altitude.clear * 2;
    if (over < keep) acc[1] += (1 - Math.max(0, over) / keep) * BOIDS.weights.ground * BOIDS.steer;
  }

  function steer(flock, boid, near) {
    const { weights } = BOIDS;
    const [cohesion, alignment, separation] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    let seen = 0;
    for (const other of flock.boids) {
      if (other === boid) continue;
      const d = [other.p[0] - boid.p[0], other.p[1] - boid.p[1], other.p[2] - boid.p[2]];
      const l = Math.hypot(d[0], d[1], d[2]);
      if (l > BOIDS.sight) continue;
      seen += 1;
      for (let k = 0; k < 3; k += 1) { cohesion[k] += d[k]; alignment[k] += other.v[k]; }
      if (l < BOIDS.apart && l > 0) for (let k = 0; k < 3; k += 1) separation[k] -= (d[k] / l) * (1 - l / BOIDS.apart);
    }
    const acc = [0, 0, 0];
    if (seen) {
      for (let k = 0; k < 3; k += 1) {
        acc[k] += (cohesion[k] / seen) * weights.cohesion * 0.25;
        acc[k] += (alignment[k] / seen - boid.v[k]) * weights.alignment;
        acc[k] += separation[k] * weights.separation * BOIDS.steer;
      }
    }
    // The flock's goal: fly towards it at cruising speed.
    const g = [flock.goal[0] - boid.p[0], flock.goal[1] - boid.p[1], flock.goal[2] - boid.p[2]];
    const gl = Math.hypot(g[0], g[1], g[2]) || 1;
    for (let k = 0; k < 3; k += 1) acc[k] += ((g[k] / gl) * BOIDS.speed.cruise - boid.v[k]) * weights.goal;
    keepUp(acc, boid);
    for (const obstacle of near) avoid(acc, boid, obstacle);
    flee(acc, boid);
    return clampLength(acc, BOIDS.steer * 4);
  }

  function move(flock, dt, camera) {
    // The goal: reached, stale, or a swoop starting or ending.
    flock.since += dt;
    flock.nextSwoop -= dt;
    if (flock.nextSwoop <= 0) {
      flock.swooping = !flock.swooping;
      flock.nextSwoop = flock.swooping ? rng.range(...BOIDS.swoop.lasts) : rng.range(...BOIDS.swoop.every);
      pickGoal(flock, camera);
    }
    const middle = [0, 0, 0];
    for (const boid of flock.boids) for (let k = 0; k < 3; k += 1) middle[k] += boid.p[k] / flock.size;
    const toGoal = Math.hypot(middle[0] - flock.goal[0], middle[2] - flock.goal[2]);
    if (toGoal < 10 || flock.since > BOIDS.retarget) pickGoal(flock, camera);
    // Far off behind the view, where it would not be seen for a minute or more: as one left behind.
    const look = camera.getWorldDirection?.(new Vector3());
    const off = look && Math.hypot(look.x, look.z) > 0.1
      ? Math.abs(Math.atan2(Math.sin(Math.atan2(middle[2] - camera.position.z, middle[0] - camera.position.x) - Math.atan2(look.z, look.x)), Math.cos(Math.atan2(middle[2] - camera.position.z, middle[0] - camera.position.x) - Math.atan2(look.z, look.x))))
      : 0;
    const far = Math.hypot(middle[0] - camera.position.x, middle[2] - camera.position.z);
    if (far > BOIDS.away || (far > BOIDS.behind.far && off > BOIDS.behind.angle)) {
      // Left behind: another flock comes in its place, in the fog.
      place(hatch(flocks.indexOf(flock)), camera, BOIDS.back);
      return;
    }
    // The obstacles near the flock's middle: the mushrooms, and the trees whatever the height (round 248: their push
    // fades out over their tops, so none comes or goes at once).
    const near = obstaclesNear(middle);
    const raw = flock.boids.map((boid) => steer(flock, boid, near));
    flock.boids.forEach((boid, i) => { fly(boid, raw[i], dt, BOIDS.speed, 0); clear(boid, near, 0); });
  }

  let guarded = 0; // how many times the last guard moved a flier (it should hardly ever have to)
  // The last guard, as the ground's is: a flier is never inside a trunk, a stem or a cap (it is moved out to its side).
  function clear(flier, near, extra, least = BOIDS.speed.least) {
    for (const obstacle of near) {
      if (flier.p[1] > obstacle.top + extra) continue;
      const capped = obstacle.cap && flier.p[1] > obstacle.cap.from - extra;
      const side = (capped ? obstacle.cap.radius : obstacle.radius) + 0.4 + extra;
      const [rx, rz] = [flier.p[0] - obstacle.x, flier.p[2] - obstacle.z];
      const d = Math.hypot(rx, rz);
      if (d >= side) continue;
      const [ux, uz] = d > 1e-3 ? [rx / d, rz / d] : [1, 0];
      guarded += 1;
      flier.p[0] = obstacle.x + ux * side;
      flier.p[2] = obstacle.z + uz * side;
      const inward = flier.v[0] * ux + flier.v[2] * uz;
      if (inward < 0) {
        flier.v[0] -= inward * ux;
        flier.v[2] -= inward * uz;
        // Round 250: and it keeps its least speed, along the trunk's side.
        const speed = Math.hypot(flier.v[0], flier.v[1], flier.v[2]);
        if (speed > 1e-6 && speed < least) for (let k = 0; k < 3; k += 1) flier.v[k] *= least / speed;
      }
    }
  }

  // The obstacles round a point: the mushrooms within reach of it and the trees of the chunks round it.
  function obstaclesNear(at) {
    const near = mushrooms.filter((m) => Math.hypot(m.x - at[0], m.z - at[2]) < m.cap.radius + 60);
    near.push(...treesNear(at[0], at[2]));
    return near;
  }

  // One step of a flier: its acceleration eased towards what the steering asks (round 248), its speed kept within
  // `speeds`, and never under the ground or the water.
  function fly(flier, wanted, dt, speeds, extra) {
    const ease = 1 - Math.exp(-dt / BOIDS.smooth);
    for (let k = 0; k < 3; k += 1) {
      flier.a[k] += (wanted[k] - flier.a[k]) * ease;
      flier.v[k] += flier.a[k] * dt;
    }
    flier.v[1] *= 1 - Math.min(1, dt * 0.25); // level flight is the rest
    const speed = Math.hypot(flier.v[0], flier.v[1], flier.v[2]) || 1;
    const s = Math.min(speeds.most, Math.max(speeds.least, speed)) / speed;
    for (let k = 0; k < 3; k += 1) { flier.v[k] *= s; flier.p[k] += flier.v[k] * dt; }
    const least = surface(flier.p[0], flier.p[2]) + BOIDS.altitude.clear * 0.5 + extra;
    if (flier.p[1] < least) {
      flier.p[1] = least;
      flier.v[1] = Math.max(0, flier.v[1]);
      // Round 250: a flier diving onto rising ground (a canyon's wall) keeps its speed by climbing.
      const level = Math.hypot(flier.v[0], flier.v[2]);
      if (Math.hypot(level, flier.v[1]) < speeds.least) flier.v[1] = Math.sqrt(speeds.least ** 2 - Math.min(level, speeds.least) ** 2);
    }
  }

  // Where a flier faces: its velocity, followed over BOIDS.turn seconds (round 248), and its bank into the turn.
  function face(flier, dt) {
    const speed = Math.hypot(flier.v[0], flier.v[1], flier.v[2]) || 1;
    const ease = flier.f ? 1 - Math.exp(-dt / BOIDS.turn) : 1;
    const f = (flier.f ?? [0, 0, 1]).map((value, k) => value + (flier.v[k] / speed - value) * ease);
    const l = Math.hypot(f[0], f[1], f[2]) || 1;
    flier.f = f.map((value) => value / l);
    const bank = Math.max(-0.6, Math.min(0.6, (flier.a[0] * flier.f[2] - flier.a[2] * flier.f[0]) * 0.35));
    flier.bank = (flier.bank ?? bank) + (bank - (flier.bank ?? bank)) * ease;
  }

  // A flier's corners written into `array` from `offset`: turned to face the way it faces and banked, moved to where it is.
  function write(flier, base, pos, nor, offset) {
    const { positions, normals } = base;
    const f = flier.f;
    // Right = up × forward, then up again from forward × right; the up leans with the bank.
    let r = [f[2], 0, -f[0]];
    const rl = Math.hypot(r[0], r[2]) || 1;
    r = [r[0] / rl, 0, r[2] / rl];
    let u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const [c, s] = [Math.cos(flier.bank), Math.sin(flier.bank)];
    [r, u] = [r.map((v, k) => v * c + u[k] * s), u.map((v, k) => v * c - r[k] * s)];
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
      const [nx, ny, nz] = [normals[i], normals[i + 1], normals[i + 2]];
      for (let k = 0; k < 3; k += 1) {
        pos.array[offset + i + k] = flier.p[k] + r[k] * x + u[k] * y + f[k] * z;
        nor.array[offset + i + k] = r[k] * nx + u[k] * ny + f[k] * nz;
      }
    }
  }

  function draw(flock, dt) {
    const pos = flock.mesh.geometry.attributes.position;
    const nor = flock.mesh.geometry.attributes.normal;
    flock.boids.forEach((boid, b) => { face(boid, dt); write(boid, flock.base, pos, nor, b * flock.corners * 3); });
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  }

  // ---- Round 248: the hunters ----
  const H = BOIDS.hunters;
  const hunterSpeeds = { least: BOIDS.speed.least * H.speed, cruise: BOIDS.speed.cruise * H.speed, most: BOIDS.speed.most * H.speed };
  const hunterExtra = (BOIDS.scale * H.scale) / 2; // half its size: what it keeps clear beyond a boid's margin
  const hunters = [];
  function hatchHunter(h) {
    const old = hunters[h];
    if (old) {
      group.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.mesh.material.dispose();
    }
    // A red tetrahedron (HUNTER). The two draws that once chose its shape and hue are still made, so the flocks' draws
    // after them are what they were.
    rng.next();
    rng.next();
    const [shape, hue] = [HUNTER.shape, 0];
    const colour = [...HUNTER.colour];
    const base = boidShape(shape, BOIDS.scale * H.scale);
    const corners = base.positions.length / 3;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(corners * 3), 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(new Float32Array(corners * 3), 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(corners * 2), 2));
    geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(corners * 3).fill(1), 3));
    const mesh = new Mesh(geometry, createPS1Material(world.uniforms, { name: `hunter-${h}`, tint: colour.map((c) => c * BOIDS.bright) }));
    mesh.name = `hunter:${h}`;
    mesh.frustumCulled = false;
    group.add(mesh);
    hunters[h] = { shape, hue, colour, base, corners, mesh, p: [0, 0, 0], v: [0, 0, 0], a: [0, 0, 0], mode: 'rest', timer: 0, target: null, goal: [0, 0, 0], placed: false, chases: 0, passes: 0 };
    return hunters[h];
  }
  for (let h = 0; h < (BOIDS.hunters.count ?? 0); h += 1) hatchHunter(h);

  function restGoal(hunter, camera) {
    const look = camera.getWorldDirection?.(new Vector3());
    const facing = look && Math.hypot(look.x, look.z) > 0.1 ? Math.atan2(look.z, look.x) : null;
    const a = facing !== null && rng.next() < BOIDS.facing ? facing + rng.range(-BOIDS.arc, BOIDS.arc) : rng.range(0, Math.PI * 2);
    const d = rng.range(BOIDS.roam.least, BOIDS.roam.most);
    const [x, z] = [camera.position.x + Math.cos(a) * d, camera.position.z + Math.sin(a) * d];
    hunter.goal = [x, surface(x, z) + rng.range(...H.altitude), z];
  }

  function placeHunter(hunter, camera, [least, most]) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(least, most);
    const [x, z] = [camera.position.x + Math.cos(a) * d, camera.position.z + Math.sin(a) * d];
    const tops = treesNear(x, z).filter((t) => Math.hypot(x - t.x, z - t.z) < t.radius + BOIDS.margin + 4).map((t) => t.top + BOIDS.margin + hunterExtra);
    hunter.p = [x, Math.max(surface(x, z) + rng.range(...H.altitude), ...tops), z];
    const heading = rng.range(0, Math.PI * 2);
    hunter.v = [Math.cos(heading) * hunterSpeeds.cruise, 0, Math.sin(heading) * hunterSpeeds.cruise];
    hunter.a = [0, 0, 0];
    hunter.f = null;
    hunter.mode = 'rest';
    hunter.timer = rng.range(2, H.rest[1] * 0.6); // the first chase comes soon
    hunter.target = null;
    hunter.placed = true;
    restGoal(hunter, camera);
  }

  // A hunter's step: resting, it cruises to a goal near the camera; when its rest is over it picks the nearest flock
  // within sight (else the nearest of all) and chases that flock's nearest boid, flying at where the boid will be,
  // until it is within `catch` of one or the chase has lasted its time; then it rests again. It keeps off the ground
  // and the obstacles as a boid does, wider by half its size.
  function moveHunter(hunter, dt, camera) {
    hunter.timer -= dt;
    const flockMiddle = (flock) => [0, 1, 2].map((k) => flock.boids.reduce((sum, b) => sum + b.p[k], 0) / flock.size);
    if (hunter.mode === 'rest' && hunter.timer <= 0 && flocks.some((f) => f.placed)) {
      // A flock no other hunter is after, when there is one.
      const taken = new Set(hunters.filter((other) => other !== hunter && other.mode === 'chase').map((other) => other.target));
      const free = flocks.filter((f) => f.placed && !taken.has(f));
      const placed = (free.length ? free : flocks.filter((f) => f.placed)).map((flock) => ({ flock, d: Math.hypot(...flockMiddle(flock).map((v, k) => v - hunter.p[k])) }));
      const seen = placed.filter((entry) => entry.d < H.sight);
      const pick = (seen.length ? seen : placed).sort((a, b) => a.d - b.d)[0];
      Object.assign(hunter, { mode: 'chase', target: pick.flock, timer: rng.range(...H.chase), chases: hunter.chases + 1, closing: 0 });
    }
    const want = [0, 0, 0];
    if (hunter.mode === 'chase') {
      if (!flocks.includes(hunter.target)) hunter.target = null; // the flock was replaced
      let prey = null;
      let best = Infinity;
      for (const boid of hunter.target?.boids ?? []) {
        const d = Math.hypot(boid.p[0] - hunter.p[0], boid.p[1] - hunter.p[1], boid.p[2] - hunter.p[2]);
        if (d < best) { best = d; prey = boid; }
      }
      // Closing in from afar, the chase's time is not yet counted (but the approach has its own limit).
      if (prey && best > H.strike) { hunter.timer += dt; hunter.closing = (hunter.closing ?? 0) + dt; }
      if (!prey || best < H.catch || hunter.timer <= 0 || (hunter.closing ?? 0) > H.approach) {
        // Close enough, or tired: away upward to rest.
        if (prey && best < H.catch) hunter.passes += 1; // it reached the flock
        Object.assign(hunter, { mode: 'rest', target: null, timer: rng.range(...H.rest), closing: 0 });
        restGoal(hunter, camera);
      } else {
        const lead = Math.min(1.5, best / hunterSpeeds.most);
        const aim = [0, 1, 2].map((k) => prey.p[k] + prey.v[k] * lead - hunter.p[k]);
        const l = Math.hypot(aim[0], aim[1], aim[2]) || 1;
        for (let k = 0; k < 3; k += 1) want[k] += ((aim[k] / l) * hunterSpeeds.most - hunter.v[k]) * BOIDS.weights.chase;
      }
    }
    if (hunter.mode === 'rest') {
      const g = [0, 1, 2].map((k) => hunter.goal[k] - hunter.p[k]);
      const l = Math.hypot(g[0], g[1], g[2]) || 1;
      if (Math.hypot(g[0], g[2]) < 12) restGoal(hunter, camera);
      for (let k = 0; k < 3; k += 1) want[k] += ((g[k] / l) * hunterSpeeds.cruise - hunter.v[k]) * BOIDS.weights.goal;
    }
    // The other hunters: kept apart, as flockmates are, at a hunter's size.
    for (const other of hunters) {
      if (other === hunter) continue;
      const d = [0, 1, 2].map((k) => hunter.p[k] - other.p[k]);
      const l = Math.hypot(d[0], d[1], d[2]) || 1e-3;
      const apart = H.apart;
      if (l < apart) for (let k = 0; k < 3; k += 1) want[k] += (d[k] / l) * (1 - l / apart) ** 2 * BOIDS.weights.separation * BOIDS.steer * 2;
    }
    keepUp(want, hunter, hunterExtra);
    for (const obstacle of obstaclesNear(hunter.p)) avoid(want, hunter, obstacle, hunterExtra);
    clampLength(want, BOIDS.steer * 3 * H.agility);
    fly(hunter, want, dt, hunterSpeeds, hunterExtra);
    clear(hunter, obstaclesNear(hunter.p), hunterExtra, hunterSpeeds.least);
  }

  function drawHunter(hunter, dt) {
    const pos = hunter.mesh.geometry.attributes.position;
    const nor = hunter.mesh.geometry.attributes.normal;
    face(hunter, dt);
    write(hunter, hunter.base, pos, nor, 0);
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  }

  let last = null;
  function update(dt, camera) {
    if (!camera) return;
    // A camera that moved too fast for any flock to follow (it came down from the sky, or cut): the flocks again round
    // where it is now, in front of it.
    const { x, z } = camera.position;
    if (last && dt > 0 && Math.hypot(x - last[0], z - last[1]) / dt > BOIDS.jump) for (const flier of [...flocks, ...hunters]) flier.placed = false;
    last = [x, z];
    // Small steps, so a long frame does not throw a boid through a tree. (A step may replace a flock: slot f.)
    const steps = Math.max(1, Math.ceil(dt / 0.05));
    for (let f = 0; f < flocks.length; f += 1) if (!flocks[f].placed) place(flocks[f], camera, [30, 110]);
    for (const hunter of hunters) if (!hunter.placed) placeHunter(hunter, camera, [40, 120]);
    for (let n = 0; n < steps; n += 1) {
      for (let f = 0; f < flocks.length; f += 1) move(flocks[f], dt / steps, camera);
      for (let h = 0; h < hunters.length; h += 1) {
        // A hunter left behind is another, in the fog round the camera, as a flock is.
        const far = Math.hypot(hunters[h].p[0] - x, hunters[h].p[2] - z);
        if (far > BOIDS.away) placeHunter(hatchHunter(h), camera, BOIDS.back);
        moveHunter(hunters[h], dt / steps, camera);
      }
    }
    for (const flock of flocks) draw(flock, dt);
    for (const hunter of hunters) drawHunter(hunter, dt);
  }

  return {
    group,
    /** The flocks flying now (a flock left behind is replaced by a new one). */
    get flocks() { return flocks.map(({ size, shape, hue, colour }) => ({ size, shape, hue, colour })); },
    update,
    /** For tests and the playthrough script: every boid's place and velocity, by flock. */
    get boids() { return flocks.map((flock) => flock.boids.map(({ p, v }) => ({ p: [...p], v: [...v] }))); },
    /** Round 248: the hunters: each one's shape, colour, place, velocity, mode ('rest' or 'chase'), chases so far, and how many of them reached their flock. */
    get hunters() { return hunters.map(({ shape, hue, colour, p, v, mode, chases, passes }) => ({ shape, hue, colour, p: [...p], v: [...v], mode, chases, passes })); },
    get stats() {
      return {
        flocks: flocks.length, boids: flocks.reduce((n, f) => n + f.size, 0), swooping: flocks.filter((f) => f.swooping).length,
        hunters: hunters.length, chasing: hunters.filter((h) => h.mode === 'chase').length, guarded,
        triangles: flocks.reduce((n, f) => n + (f.size * f.corners) / 3, 0) + hunters.reduce((n, h) => n + h.corners / 3, 0),
      };
    },
  };
}
