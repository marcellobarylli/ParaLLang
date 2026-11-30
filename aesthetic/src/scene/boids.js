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
// a new one (drawn afresh) in the fog round the camera. All of a flock is one mesh, its vertices written each frame (no instancing in the PS1 shader).

export const BOIDS = Object.freeze({
  flocks: 3,
  size: Object.freeze({ mean: 20, sd: 10, least: 1 }),
  scale: 0.9, // metres across a boid
  bright: 1.25, // the tint over the pastel colour
  speed: Object.freeze({ least: 2, cruise: 3.2, most: 4.4 }), // metres a second: slow
  steer: 1.6, // the most acceleration, m/s²: gentle turns
  sight: 10, // a boid sees the flockmates within this many metres
  apart: 2.8, // and keeps this far from them
  weights: Object.freeze({ cohesion: 0.4, alignment: 0.7, separation: 1.8, goal: 0.55, ground: 3, obstacle: 3.5 }),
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
  margin: 2.5, // metres kept from a tree or a mushroom
  ahead: 1.4, // seconds of flight looked ahead for the ground
  look: 3, // and for the obstacles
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

/** A shape's triangles, flat-shaded: { positions, normals } as flat arrays, one vertex per corner of a face. */
export function boidShape(name, scale = BOIDS.scale) {
  let g = BOID_SHAPES[name]();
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
    }
    flock.swooping = false;
    flock.placed = true;
    pickGoal(flock, camera);
  }

  // Steers a boid round an obstacle (a vertical cylinder, and a mushroom's cap) on its path: it looks along its
  // velocity a few seconds ahead and turns aside, harder the sooner it would be in; one already in is pushed out.
  function avoid(acc, boid, obstacle) {
    const { p, v } = boid;
    const now = inside(obstacle, p);
    if (now > 0) {
      const [dx, dz] = [p[0] - obstacle.x, p[2] - obstacle.z];
      const d = Math.hypot(dx, dz) || 0.001;
      const push = BOIDS.weights.obstacle * BOIDS.steer * (1 + now);
      acc[0] += (dx / d) * push;
      acc[2] += (dz / d) * push;
      if (!obstacle.cap && obstacle.top - p[1] < 3) acc[1] += push * 0.5; // over a low tree's top
      return;
    }
    for (let t = 0.5; t <= BOIDS.look; t += 0.5) {
      const q = [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t];
      if (inside(obstacle, q) <= 0) continue;
      // Aside: the part of "away from the middle" across the way it flies (to its right when heading dead on).
      const speed = Math.hypot(v[0], v[2]) || 1;
      const [fx, fz] = [v[0] / speed, v[2] / speed];
      let [ax, az] = [q[0] - obstacle.x, q[2] - obstacle.z];
      const along = ax * fx + az * fz;
      [ax, az] = [ax - along * fx, az - along * fz];
      let l = Math.hypot(ax, az);
      if (l < 0.2) { [ax, az] = [fz, -fx]; l = 1; }
      const push = BOIDS.weights.obstacle * BOIDS.steer * (1.3 - t / BOIDS.look);
      // Under a mushroom's cap and rising into it: level off beneath it rather than go round it.
      if (obstacle.cap && p[1] < obstacle.cap.from - BOIDS.margin && Math.hypot(p[0] - obstacle.x, p[2] - obstacle.z) < obstacle.cap.radius + BOIDS.margin) {
        acc[1] -= push * 1.5;
        return;
      }
      acc[0] += (ax / l) * push;
      acc[2] += (az / l) * push;
      if (!obstacle.cap && obstacle.top - q[1] < 3) acc[1] += push * 0.6;
      return;
    }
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
    // The ground and the water, under the boid and where it will be.
    const ahead = [boid.p[0] + boid.v[0] * BOIDS.ahead, boid.p[1] + boid.v[1] * BOIDS.ahead, boid.p[2] + boid.v[2] * BOIDS.ahead];
    const floor = Math.max(surface(boid.p[0], boid.p[2]), surface(ahead[0], ahead[2]));
    const over = Math.min(boid.p[1], ahead[1]) - floor;
    const keep = BOIDS.altitude.clear * 2;
    if (over < keep) acc[1] += (1 - Math.max(0, over) / keep) * weights.ground * BOIDS.steer;
    for (const obstacle of near) avoid(acc, boid, obstacle);
    return clampLength(acc, BOIDS.steer * 3);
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
    // The obstacles near the flock's middle (trees only when the flock is low enough to meet them).
    const near = mushrooms.filter((m) => Math.hypot(m.x - middle[0], m.z - middle[2]) < m.cap.radius + 40);
    if (middle[1] - surface(middle[0], middle[2]) < 26) near.push(...treesNear(middle[0], middle[2]));
    for (const boid of flock.boids) boid.a = steer(flock, boid, near);
    for (const boid of flock.boids) {
      for (let k = 0; k < 3; k += 1) boid.v[k] += boid.a[k] * dt;
      boid.v[1] *= 1 - Math.min(1, dt * 0.25); // level flight is the rest
      const speed = Math.hypot(boid.v[0], boid.v[1], boid.v[2]) || 1;
      const s = Math.min(BOIDS.speed.most, Math.max(BOIDS.speed.least, speed)) / speed;
      for (let k = 0; k < 3; k += 1) { boid.v[k] *= s; boid.p[k] += boid.v[k] * dt; }
      // Never under the ground or the water, whatever the steering did.
      const least = surface(boid.p[0], boid.p[2]) + BOIDS.altitude.clear * 0.5;
      if (boid.p[1] < least) { boid.p[1] = least; boid.v[1] = Math.max(0, boid.v[1]); }
    }
  }

  // Each boid's corners, turned to face the way it flies (banked a little into its turn) and moved to where it is.
  function draw(flock) {
    const { positions, normals } = flock.base;
    const pos = flock.mesh.geometry.attributes.position;
    const nor = flock.mesh.geometry.attributes.normal;
    flock.boids.forEach((boid, b) => {
      const speed = Math.hypot(boid.v[0], boid.v[1], boid.v[2]) || 1;
      const f = [boid.v[0] / speed, boid.v[1] / speed, boid.v[2] / speed];
      // Right = up × forward, then up again from forward × right; the up leans with the sideways pull.
      const bank = Math.max(-0.6, Math.min(0.6, (boid.a[0] * f[2] - boid.a[2] * f[0]) * 0.35));
      let r = [f[2], 0, -f[0]];
      const rl = Math.hypot(r[0], r[2]) || 1;
      r = [r[0] / rl, 0, r[2] / rl];
      let u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      const [c, s] = [Math.cos(bank), Math.sin(bank)];
      [r, u] = [r.map((v, k) => v * c + u[k] * s), u.map((v, k) => v * c - r[k] * s)];
      const offset = b * flock.corners * 3;
      for (let i = 0; i < positions.length; i += 3) {
        const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
        const [nx, ny, nz] = [normals[i], normals[i + 1], normals[i + 2]];
        for (let k = 0; k < 3; k += 1) {
          pos.array[offset + i + k] = boid.p[k] + r[k] * x + u[k] * y + f[k] * z;
          nor.array[offset + i + k] = r[k] * nx + u[k] * ny + f[k] * nz;
        }
      }
    });
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  }

  let last = null;
  function update(dt, camera) {
    if (!camera) return;
    // A camera that moved too fast for any flock to follow (it came down from the sky, or cut): the flocks again round
    // where it is now, in front of it.
    const { x, z } = camera.position;
    if (last && dt > 0 && Math.hypot(x - last[0], z - last[1]) / dt > BOIDS.jump) for (const flock of flocks) flock.placed = false;
    last = [x, z];
    for (let f = 0; f < flocks.length; f += 1) {
      if (!flocks[f].placed) place(flocks[f], camera, [30, 110]);
      // Small steps, so a long frame does not throw a boid through a tree. (A step may replace the flock: slot f.)
      const steps = Math.max(1, Math.ceil(dt / 0.05));
      for (let n = 0; n < steps; n += 1) move(flocks[f], dt / steps, camera);
      draw(flocks[f]);
    }
  }

  return {
    group,
    /** The flocks flying now (a flock left behind is replaced by a new one). */
    get flocks() { return flocks.map(({ size, shape, hue, colour }) => ({ size, shape, hue, colour })); },
    update,
    /** For tests and the playthrough script: every boid's place and velocity, by flock. */
    get boids() { return flocks.map((flock) => flock.boids.map(({ p, v }) => ({ p: [...p], v: [...v] }))); },
    get stats() {
      return { flocks: flocks.length, boids: flocks.reduce((n, f) => n + f.size, 0), swooping: flocks.filter((f) => f.swooping).length, triangles: flocks.reduce((n, f) => n + (f.size * f.corners) / 3, 0) };
    },
  };
}
