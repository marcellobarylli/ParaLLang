// Round 256: what is left of the road, at the end of the game. After the B2 test the last follower of the void flies
// the player back over the whole journey to where it began and goes down with them through the dark for a minute; the
// narrator: "In the darkness, you find the road, or what is left of it. Tangled and broken root fragments are
// floating in the space around you." This is that: a broken stretch of the road hanging in the dark, with nothing
// under it, its ends snapped off, a few pieces of it drifting away from them, and tangled, broken roots floating
// round it, turning slowly. The follower lands on it, and the final conversation is held there.
//
// Loaded on its own (package export '@parallang/aesthetic/voidRoad'), built only for the finale, and drawn by the road's
// own renderer and PS1 pipeline with the road's uniforms (the fog: black, set by `veil`; the road view puts the
// surface's back when the finale is over). Unlit: vertex colours and the writing on the roots, so the only light is
// what the colours are, and the black fog takes everything a little way off.
//
//   shape   the first way of the journey ([x, z] points, any scale): the stretch follows its bends, so it is the
//           road the player first walked, laid out straight ahead of the camera
//   shot    where the camera stands (`eye`), what it looks at (`look`), where the follower stands (`follower`)
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Mesh, Scene, Vector3 } from 'three';
import { createPS1Material } from '../ps1/material.js';
import { writingTexture } from '../ps1/textures.js';
import { createRandom } from '../util/random.js';
import { MeshBuilder, taperedTube } from './geometry.js';
import { createFollower } from './endless.js';

export const VOID_ROAD = Object.freeze({
  length: 34, // metres of road left
  width: 3.2,
  thick: 0.8, // the road's bed under its surface
  step: 0.8, // metres between rows of the strip
  jag: 1.6, // metres the broken ends zig-zag
  talk: 6.5, // the follower this far in front of the camera (round 247's distance at a site)
  eye: 1.55,
  shards: 8, // broken pieces drifting off the ends
  roots: 7, // clusters of tangled roots
  fog: Object.freeze({ near: 10, far: 75 }),
  surface: Object.freeze([0.36, 0.33, 0.29]), // the road's dirt, the only pale thing down here
  rut: Object.freeze([0.27, 0.25, 0.22]),
  bed: Object.freeze([0.09, 0.08, 0.07]),
  root: Object.freeze([0.4, 0.37, 0.33]), // the roots catch what little there is, so they read against the black
  writing: 0.5,
});

const smooth01 = (value) => { const u = Math.min(1, Math.max(0, value)); return u * u * (3 - 2 * u); };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * The centreline of the stretch: `shape` resampled to VOID_ROAD.length metres, centred, its overall direction along
 * +x, its bends kept (scaled down if the way is longer than the stretch). [{ x, z }] every `step` metres. Pure.
 */
export function stretchLine(shape, { length = VOID_ROAD.length, step = VOID_ROAD.step } = {}) {
  const points = (shape ?? []).filter((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]));
  const line = points.length >= 2 ? points : [[0, 0], [1, 0]];
  const [x0, z0] = line[0];
  const [x1, z1] = line.at(-1);
  const angle = Math.atan2(z1 - z0, x1 - x0);
  const [c, s] = [Math.cos(-angle), Math.sin(-angle)];
  const turned = line.map(([x, z]) => [(x - x0) * c - (z - z0) * s, (x - x0) * s + (z - z0) * c]);
  const span = Math.max(1e-6, turned.at(-1)[0]);
  const scale = length / span;
  // The bends, a little damped, so the stretch stays walkable in a short shot.
  const at = (u) => {
    const x = u * span;
    let k = 1;
    while (k < turned.length - 1 && turned[k][0] < x) k += 1;
    const [a, b] = [turned[k - 1], turned[k]];
    const t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
    return lerp(a[1], b[1], Math.min(1, Math.max(0, t))) * Math.min(1, scale) * 0.6;
  };
  const rows = Math.round(length / step);
  return Array.from({ length: rows + 1 }, (unused, n) => ({ x: (n / rows - 0.5) * length, z: at(n / rows) }));
}

/** The broken road in the dark. Returns { scene, shot, standing, flying, update(dt), veil(share), stats, dispose }. */
export function createVoidRoad({ uniforms, shape = null, seed = 256 }) {
  const rng = createRandom(seed);
  const writing = writingTexture(seed);
  const material = (options) => createPS1Material(uniforms, { lit: false, ...options });
  const materials = {
    road: material({ name: 'void-road', doubleSided: true }),
    root: material({ name: 'void-root', map: writing }),
    void: material({ name: 'void', fog: 0 }),
  };
  const line = stretchLine(shape);
  const { width, thick, jag } = VOID_ROAD;
  const half = width / 2;
  // The road: a strip whose surface is the dirt (paler in the ruts' middle, darker at the edges) and whose bed under
  // it is dark earth; its sides ragged, its two ends snapped off in a zig-zag.
  const positions = [];
  const colours = [];
  const push = (point, colour) => { positions.push(...point); colours.push(...colour); };
  const quad = (a, b, c, d, ca, cb = ca, cc = ca, cd = ca) => { push(a, ca); push(b, cb); push(c, cc); push(a, ca); push(c, cc); push(d, cd); };
  const rows = line.length;
  const edge = Array.from({ length: rows }, () => [half * (0.85 + 0.25 * rng.next()), half * (0.85 + 0.25 * rng.next())]);
  // Where each side breaks off, at each end: the zig-zag of the snapped ends.
  const breakAt = [[jag * rng.next(), jag * rng.next()], [jag * rng.next(), jag * rng.next()]];
  const lift = (n) => 0.25 * Math.sin(n * 0.21) + 0.12 * Math.sin(n * 0.53 + 1); // the bed sags and twists a little
  const frame = (n) => {
    const p = line[n];
    const q = line[Math.min(rows - 1, n + 1)];
    const o = line[Math.max(0, n - 1)];
    const [dx, dz] = [q.x - o.x, q.z - o.z];
    const d = Math.hypot(dx, dz) || 1;
    return { p, nx: -dz / d, nz: dx / d, y: lift(n) };
  };
  const startX = line[0].x;
  const endX = line.at(-1).x;
  const cut = (n, side) => { const x = line[n].x; return x - startX >= breakAt[0][side] && endX - x >= breakAt[1][side]; };
  for (let n = 0; n < rows - 1; n += 1) {
    const [f0, f1] = [frame(n), frame(n + 1)];
    for (const side of [0, 1]) {
      if (!cut(n, side) || !cut(n + 1, side)) continue;
      const sign = side === 0 ? 1 : -1;
      const out = (f, w) => [f.p.x + f.nx * w * sign, f.y, f.p.z + f.nz * w * sign];
      const mid = (f) => [f.p.x, f.y - 0.02, f.p.z];
      const [w0, w1] = [edge[n][side], edge[n + 1][side]];
      const tone = (u) => [0, 1, 2].map((i) => lerp(VOID_ROAD.surface[i], VOID_ROAD.rut[i], u) * (0.92 + 0.16 * rng.next()));
      quad(mid(f0), out(f0, w0), out(f1, w1), mid(f1), tone(0), tone(0.9), tone(0.9), tone(0));
      // The side and the bed under it, rough.
      const low = (f, w, k) => [f.p.x + f.nx * w * 0.8 * sign, f.y - thick * (0.7 + 0.6 * ((n + k) % 3) / 2), f.p.z + f.nz * w * 0.8 * sign];
      quad(out(f0, w0), low(f0, w0, 0), low(f1, w1, 1), out(f1, w1), VOID_ROAD.bed);
      quad(low(f0, w0, 0), [f0.p.x, f0.y - thick * 1.4, f0.p.z], [f1.p.x, f1.y - thick * 1.4, f1.p.z], low(f1, w1, 1), VOID_ROAD.bed);
    }
  }
  // The clods hanging under the bed: earth and stones still clinging, pointing down into the dark.
  const builder = new MeshBuilder(rng);
  for (let k = 0; k < 18; k += 1) {
    const n = 2 + Math.floor(rng.next() * (rows - 4));
    const f = frame(n);
    const side = (rng.next() * 2 - 1) * half * 0.6;
    const top = new Vector3(f.p.x + f.nx * side, f.y - thick * 1.1, f.p.z + f.nz * side);
    const length = 0.6 + 2.2 * rng.next();
    const geometry = taperedTube(new CatmullRomCurve3([top, top.clone().add(new Vector3((rng.next() - 0.5) * 0.6, -length * 0.5, (rng.next() - 0.5) * 0.6)), top.clone().add(new Vector3((rng.next() - 0.5), -length, (rng.next() - 0.5)))]), 4, 5, 0.25 + 0.3 * rng.next(), 0.03);
    builder.add('road', geometry, { uv: 'box', color: VOID_ROAD.bed, jitter: 0.2 });
    geometry.dispose();
  }
  const scene = new Scene();
  scene.name = 'void-road';
  scene.background = new Color(0, 0, 0);
  const strip = builder.build(materials, 'void-road-clods');
  scene.add(strip);
  const roadMesh = new Mesh(stripGeometry(positions, colours), materials.road);
  roadMesh.name = 'void-road:surface';
  scene.add(roadMesh);
  // The pieces that broke off: slabs of the road drifting away from its ends, turning.
  const drifting = [];
  for (let k = 0; k < VOID_ROAD.shards; k += 1) {
    const end = k % 2 ? 1 : -1;
    const size = 0.7 + 1.8 * rng.next();
    const ps = [];
    const cs = [];
    const corners = Array.from({ length: 5 }, (unused, c) => { const a = (c / 5) * Math.PI * 2 + rng.next() * 0.8; const r = size * (0.5 + 0.5 * rng.next()); return [Math.cos(a) * r, Math.sin(a) * r]; });
    for (let c = 0; c < 5; c += 1) {
      const [a, b] = [corners[c], corners[(c + 1) % 5]];
      const tri = (p, q, r, colour) => { ps.push(...p, ...q, ...r); cs.push(...colour, ...colour, ...colour); };
      tri([0, 0, 0], [a[0], 0, a[1]], [b[0], 0, b[1]], VOID_ROAD.surface);
      tri([a[0], 0, a[1]], [a[0] * 0.7, -0.5, a[1] * 0.7], [b[0], 0, b[1]], VOID_ROAD.bed);
      tri([b[0], 0, b[1]], [a[0] * 0.7, -0.5, a[1] * 0.7], [b[0] * 0.7, -0.5, b[1] * 0.7], VOID_ROAD.bed);
      tri([0, -0.7, 0], [b[0] * 0.7, -0.5, b[1] * 0.7], [a[0] * 0.7, -0.5, a[1] * 0.7], VOID_ROAD.bed);
    }
    const mesh = new Mesh(stripGeometry(ps, cs), materials.road);
    const away = 2 + 9 * rng.next();
    mesh.position.set(end * (VOID_ROAD.length / 2 + away), -1 - 6 * rng.next() + away * 0.3, (rng.next() * 2 - 1) * 5);
    mesh.rotation.set(rng.next() * 0.8, rng.next() * 6, rng.next() * 0.8);
    mesh.name = 'void-road:shard';
    scene.add(mesh);
    drifting.push({ object: mesh, spin: [(rng.next() - 0.5) * 0.06, (rng.next() - 0.5) * 0.1, (rng.next() - 0.5) * 0.06], drift: (rng.next() - 0.5) * 0.12, y0: mesh.position.y, phase: rng.next() * 6 });
  }
  // The roots: clusters of tangled, broken pieces round the road, each a few tubes wound about one another.
  let rootTubes = 0;
  for (let k = 0; k < VOID_ROAD.roots; k += 1) {
    const cluster = new MeshBuilder(rng);
    const angle = (k / VOID_ROAD.roots) * Math.PI * 2 + rng.next() * 0.6;
    const distance = 7 + 15 * rng.next();
    const centre = new Vector3(Math.cos(angle) * distance, (rng.next() * 2 - 1) * 6 + 1.5, Math.sin(angle) * distance * 0.8);
    const strands = 2 + Math.floor(rng.next() * 3);
    const span = 5 + 12 * rng.next();
    const axis = new Vector3(rng.next() - 0.5, (rng.next() - 0.5) * 0.8, rng.next() - 0.5).normalize();
    for (let s = 0; s < strands; s += 1) {
      const points = [];
      const turn = rng.next() * 6;
      const twist = 1.5 + 2 * rng.next();
      for (let p = 0; p <= 6; p += 1) {
        const u = p / 6 - 0.5;
        const wrap = 0.6 + 0.5 * rng.next();
        points.push(axis.clone().multiplyScalar(u * span).add(new Vector3(Math.cos(turn + u * twist * 6) * wrap, Math.sin(turn + u * twist * 6) * wrap, Math.sin(turn * 2 + u * 9) * wrap)));
      }
      const r0 = 0.25 + 0.55 * rng.next();
      const geometry = taperedTube(new CatmullRomCurve3(points), 18, 6, r0, r0 * (0.2 + 0.3 * rng.next())); // broken at the thin end
      cluster.add('root', geometry, { uv: 'box', uvScale: VOID_ROAD.writing, color: VOID_ROAD.root, jitter: 0.12 });
      geometry.dispose();
      rootTubes += 1;
    }
    const group = cluster.build(materials, `void-road-roots-${k}`);
    group.position.copy(centre);
    scene.add(group);
    drifting.push({ object: group, spin: [(rng.next() - 0.5) * 0.04, (rng.next() - 0.5) * 0.05, (rng.next() - 0.5) * 0.04], drift: (rng.next() - 0.5) * 0.08, y0: centre.y, phase: rng.next() * 6 });
  }
  // The follower: standing, for the conversation, and in the T-pose it comes down in.
  const standing = createFollower(materials);
  const flying = createFollower(materials, { pose: 'T' });
  for (const figure of [standing, flying]) scene.add(figure.group);
  const cameraX = -VOID_ROAD.talk / 2;
  const followerX = VOID_ROAD.talk / 2;
  const groundAt = (x) => {
    const n = Math.max(0, Math.min(rows - 1, Math.round(((x - startX) / (endX - startX)) * (rows - 1))));
    return { y: lift(n), z: line[n].z };
  };
  const footing = groundAt(followerX);
  standing.group.position.set(followerX, footing.y, footing.z);
  standing.group.rotation.y = Math.PI; // its front (+x) towards the camera
  flying.group.rotation.y = Math.PI;
  flying.group.visible = false;
  const camGround = groundAt(cameraX);
  const shot = Object.freeze({
    eye: new Vector3(cameraX, camGround.y + VOID_ROAD.eye, camGround.z),
    look: new Vector3(followerX, footing.y + standing.focus * 0.85, footing.z),
    follower: new Vector3(followerX, footing.y, footing.z),
  });
  let time = 0;
  /** The fog: from all black (0) to the road's own dark (1), where the stretch shows and the dark takes the rest. */
  function veil(share) {
    const b = smooth01(share);
    uniforms.uFogColor.value.set(0, 0, 0);
    uniforms.uFogNear.value = lerp(0, VOID_ROAD.fog.near, b);
    uniforms.uFogFar.value = lerp(0.5, VOID_ROAD.fog.far, b);
  }
  veil(0);
  return {
    scene,
    shot,
    standing,
    flying,
    veil,
    /** The pieces and the roots turn and drift, slowly. */
    update(dt) {
      time += dt;
      for (const piece of drifting) {
        piece.object.rotation.x += piece.spin[0] * dt;
        piece.object.rotation.y += piece.spin[1] * dt;
        piece.object.rotation.z += piece.spin[2] * dt;
        piece.object.position.y = piece.y0 + Math.sin(time * 0.15 + piece.phase) * 0.6 + piece.drift * time * 0.05;
      }
    },
    stats: Object.freeze({ shards: VOID_ROAD.shards, roots: rootTubes, rows }),
    dispose() {
      scene.traverse((object) => object.geometry?.dispose?.());
      for (const each of Object.values(materials)) each.dispose();
      writing.dispose();
    },
  };
}

/** A plain triangle soup with vertex colours and flat normals, as the rest of the level is drawn. */
function stripGeometry(positions, colours) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
