// Round 255: the Hollow, the cave under the world (docs/lore-book.md, "Under the world"), as the player sees it from
// inside a cracked world tree after the stitching from A2 to B1. Loaded on its own (package export
// '@parallang/aesthetic/hollow'), built only for the descent, and drawn by the road's own renderer and PS1 pipeline
// with the road's uniforms, which the road view saves and puts back.
//
//   the cave    a floor (where this world touches the other: pale, the light comes from it) and a roof (the
//               underside of the world: dark), `HOLLOW.height` apart
//   the trees   one at every site of the road's graph, at the site's own position (spread about the player's tree
//               by `spread`, a developer setting), from floor to roof, flared at both ends; only the sites in the
//               crack's view (a wedge round `facing`, out to where the fog is full) are built
//   the roots   along the roof, from tree to tree, one for each way of the graph between two built sites
//   the writing a faint texture of invented glyphs on trees, roots and the inside of the player's tree
//   the inside the player's own tree: a dark shaft with a tall jagged crack facing `facing` (away from the journey),
//               a ledge in it, and the follower of the void standing on the ledge, black against the pale blue
//
// Everything is unlit (vertex colour and the writing), so the cave's light is the floor's colour, the gradient on
// the trunks and Ash Lake's pale blue fog. All trunks are one merged mesh, all roots another (MeshBuilder): a handful
// of draw calls in all.
import { BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, Float32BufferAttribute, LatheGeometry, Mesh, Scene, Vector2, Vector3 } from 'three';
import { createPS1Material } from '../ps1/material.js';
import { writingTexture } from '../ps1/textures.js';
import { createRandom, hash2 } from '../util/random.js';
import { M, MeshBuilder, taperedTube } from './geometry.js';
import { createFollower } from './endless.js';

const DEG = Math.PI / 180;
export const HOLLOW = Object.freeze({
  height: 700, // metres from the floor to the roof
  reach: 3200, // metres: the farthest tree built (the fog is full before it)
  wedge: 72 * DEG, // half the angle round the crack's facing in which trees are built
  turn: 30 * DEG, // how far the crack may turn from the facing asked for, towards the clearest line of sight
  trunk: Object.freeze({ radius: 30, vary: 0.3, // the owner: twice as wide (it was 15)
    flare: 2.4, flareTop: 0.9, flareShare: 0.12, sides: 10, rows: 16, far: 1100 }), // the top flares less: it runs into its roots
  // The roots along the roof (the owner: they should read): thick where they leave a tree, thinner halfway, sagging.
  roots: Object.freeze({ radius: 15, middle: 0.5, sag: 45, wander: 30, sides: 7, tubular: 8, reach: 2200 }),
  fog: Object.freeze({ near: 300, far: 3000, colour: Object.freeze([0.63, 0.75, 0.8]) }),
  floor: Object.freeze([0.2, 0.25, 0.28]), // the owner: the floor as dark as the trees; the light is the space between
  roof: Object.freeze([0.09, 0.12, 0.15]),
  bark: Object.freeze({ low: Object.freeze([0.24, 0.3, 0.34]), high: Object.freeze([0.07, 0.09, 0.12]) }),
  rootColour: Object.freeze([0.045, 0.055, 0.07]), // darker than the roof, so they show against it
  writing: 0.125, // texture repeats per metre (a glyph a little over a metre tall)
  inside: Object.freeze({ radius: 10, wall: 2.2, sides: 48, colour: Object.freeze([0.025, 0.028, 0.032]), rim: Object.freeze([0.3, 0.4, 0.47]), glow: 0.7, writing: 0.3 }),
  crack: Object.freeze({ width: 8, height: 58, below: 9, rows: 48, jag: 0.35 }), // the owner: twice as wide
  // The inner root the player and the follower stand on, across the inside of the tree and out through the crack's
  // foot; the follower `talk` metres in front of the camera (the road's distance at a site, round 247).
  root: Object.freeze({ radius: 1.8, talk: 6.5, camera: 0.7, eye: 1.55, lookUp: 1 }), // `lookUp`: metres over the follower's middle the shot looks at, for more of the roof
  ledgeAt: 0.5, // of the cave's height: where the ledge (and the follower) is
  black: Object.freeze({ far: 160 }), // metres the black fog clears to before the blue comes
});

const smooth01 = (value) => { const u = Math.min(1, Math.max(0, value)); return u * u * (3 - 2 * u); };
const lerp = (a, b, t) => a + (b - a) * t;
const mixColour = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * The sites of `graph` in the crack's view from site `at`: [{ id, node, x, z }] with x, z relative to `at` and
 * multiplied by `spread`. `facing` is [x, z] (any length). Pure and deterministic.
 */
export function hollowSites(graph, at, facing, { spread = 1, reach = HOLLOW.reach, wedge = HOLLOW.wedge } = {}) {
  const origin = graph.node(at);
  if (!origin) return [];
  const length = Math.hypot(facing[0], facing[1]) || 1;
  const [fx, fz] = [facing[0] / length, facing[1] / length];
  const cell = graph.cell ?? 88; // the graph's own cell where it has one (the developer's spacing setting)
  const cells = Math.ceil(reach / (cell * spread)) + 1;
  const [ci, cj] = [Math.floor(origin.x / cell), Math.floor(origin.z / cell)];
  const out = [];
  for (let i = ci - cells; i <= ci + cells; i += 1) {
    for (let j = cj - cells; j <= cj + cells; j += 1) {
      // A cell wholly outside the wedge is never asked for its site (that costs the terrain).
      const [cx, cz] = [((i + 0.5) * cell - origin.x) * spread, ((j + 0.5) * cell - origin.z) * spread];
      const centre = Math.hypot(cx, cz);
      if (centre - cell * spread > reach) continue;
      if (centre > cell * spread * 1.5 && Math.acos(Math.max(-1, Math.min(1, (cx * fx + cz * fz) / centre))) > wedge + Math.asin(Math.min(1, (cell * spread) / centre))) continue;
      const node = graph.nodeAt(i, j);
      if (!node || node.id === origin.id) continue;
      const [x, z] = [(node.x - origin.x) * spread, (node.z - origin.z) * spread];
      const distance = Math.hypot(x, z);
      if (distance > reach || Math.acos(Math.max(-1, Math.min(1, (x * fx + z * fz) / distance))) > wedge) continue;
      out.push({ id: node.id, node, x, z, distance });
    }
  }
  return out.sort((a, b) => a.distance - b.distance);
}

// A world tree's trunk, from the floor (y = 0) to the roof, flared at both ends.
// Far trunks (beyond HOLLOW.trunk.far, deep in the fog) are coarser.
function trunkGeometry(radius, far = false) {
  const { flare, flareTop, flareShare } = HOLLOW.trunk;
  const [sides, rows] = far ? [6, 8] : [HOLLOW.trunk.sides, HOLLOW.trunk.rows];
  const points = [];
  for (let k = 0; k <= rows; k += 1) {
    const t = k / rows;
    const near = flare * Math.max(0, 1 - t / flareShare) ** 2 + flareTop * Math.max(0, 1 - (1 - t) / flareShare) ** 2;
    points.push(new Vector2(radius * (1 + near), t * HOLLOW.height));
  }
  return new LatheGeometry(points, sides);
}

// The inside of the player's tree: a shaft from the floor to the roof, open in a jagged crack round angle `theta0`
// from `y0` to `y1`, with the wall's thickness shown at the crack's sides. [geometry, the crack's half-width at y].
function insideGeometry(theta0, ledge, seed) {
  const { radius, wall, sides, colour, rim, glow } = HOLLOW.inside;
  const { width, height, below, rows, jag } = HOLLOW.crack;
  const rng = createRandom(seed);
  const [y0, y1] = [ledge - below, ledge + height];
  // The crack's half-width (metres along the wall) at a height: a long lens, wide at the ledge and above it, closing
  // to nothing at both ends, jagged row by row.
  const jagged = Array.from({ length: rows + 1 }, () => 1 + (rng.next() * 2 - 1) * jag);
  const halfAt = (y, row) => {
    if (y <= y0 || y >= y1) return 0;
    const t = y < ledge ? (y - y0) / below * 0.55 : 0.55 + 0.45 * Math.sin(Math.min(1, (y - ledge) / height) * Math.PI) ** 0.6;
    const end = y < ledge ? 1 : Math.min(1, (y1 - y) / (height * 0.2));
    return (width / 2) * Math.min(1, t) * end * jagged[row];
  };
  const heights = [0, y0 - 40, ...Array.from({ length: rows + 1 }, (unused, row) => y0 + (row / rows) * (y1 - y0)), y1 + 60, HOLLOW.height];
  const positions = [];
  const colours = [];
  const uvs = [];
  const vertex = (theta, y, r, c) => {
    positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
    colours.push(...c);
    uvs.push(theta * radius * HOLLOW.inside.writing, y * HOLLOW.inside.writing);
  };
  const quad = (a, b, c, d) => { for (const [theta, y, r, col] of [a, b, c, a, c, d]) vertex(theta, y, r, col); };
  const rimShade = (distance) => mixColour(mixColour(colour, rim, 0.55), colour, smooth01(distance / glow)); // only the very edge catches the blue
  for (let k = 0; k < heights.length - 1; k += 1) {
    const [ya, yb] = [heights[k], heights[k + 1]];
    const rowA = Math.round(((ya - y0) / (y1 - y0)) * rows);
    const rowB = Math.round(((yb - y0) / (y1 - y0)) * rows);
    const [ha, hb] = [halfAt(ya, Math.max(0, Math.min(rows, rowA))) / radius, halfAt(yb, Math.max(0, Math.min(rows, rowB))) / radius];
    // The solid wall runs round from the crack's right edge to its left one.
    for (let m = 0; m < sides; m += 1) {
      const [s0, s1] = [m / sides, (m + 1) / sides];
      const at = (h, s) => theta0 + h + s * (2 * Math.PI - 2 * h);
      const [ta0, ta1, tb0, tb1] = [at(ha, s0), at(ha, s1), at(hb, s0), at(hb, s1)];
      const shade = (theta, y) => {
        const off = Math.abs(((theta - theta0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * radius;
        const open = halfAt(y, Math.max(0, Math.min(rows, Math.round(((y - y0) / (y1 - y0)) * rows))));
        return open > 0 ? rimShade(off - open) : colour;
      };
      quad([ta0, ya, radius, shade(ta0, ya)], [ta1, ya, radius, shade(ta1, ya)], [tb1, yb, radius, shade(tb1, yb)], [tb0, yb, radius, shade(tb0, yb)]);
    }
    // The wall's thickness at the crack's two edges, where the blue catches it.
    if (ha > 0 || hb > 0) {
      for (const sign of [1, -1]) {
        const [ta, tb] = [theta0 + sign * ha, theta0 + sign * hb];
        quad([ta, ya, radius, rim], [ta, ya, radius + wall, rim], [tb, yb, radius + wall, rim], [tb, yb, radius, rim]);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The Hollow round site `at` of `graph`, its crack facing `facing` ([x, z]). `uniforms` are the road's PS1 uniforms
 * (its fog is set by `veil`); `spread` multiplies the trees' distances. Returns { scene, shot, veil, stats, dispose }:
 * `shot` has the points the camera needs ({ ledge, eye, look, top }), in the scene's frame (the player's tree at the
 * origin, the floor at y = 0).
 */
/**
 * Round 255: which way the crack looks: within HOLLOW.turn of `facing`, the direction whose line of sight runs
 * farthest before it meets a trunk (a near tree straight ahead would fill the crack), the nearer to `facing` on a tie.
 * `sites` are hollowSites' (round `facing`, wide enough); `radiusOf(site)` a trunk's radius. Returns [x, z].
 */
export function clearestFacing(sites, facing, radiusOf, { turn = HOLLOW.turn, steps = 12 } = {}) {
  const base = Math.atan2(facing[1], facing[0]);
  let best = { clear: -1, angle: base };
  for (let k = 0; k <= 2 * steps; k += 1) {
    const offset = ((k - steps) / steps) * turn;
    const [dx, dz] = [Math.cos(base + offset), Math.sin(base + offset)];
    let clear = HOLLOW.reach;
    for (const site of sites) {
      const ahead = site.x * dx + site.z * dz;
      if (ahead <= 0 || ahead >= clear) continue;
      if (Math.abs(site.x * dz - site.z * dx) < radiusOf(site) * 1.3 + HOLLOW.crack.width) clear = ahead;
    }
    if (clear > best.clear + 1 || (Math.abs(clear - best.clear) <= 1 && Math.abs(offset) < Math.abs(best.angle - base))) best = { clear, angle: base + offset };
  }
  return [Math.cos(best.angle), Math.sin(best.angle)];
}

export function createHollow({ graph, at, facing: asked, uniforms, spread = 1, seed = 255 }) {
  const radiusOf = (site) => HOLLOW.trunk.radius * (1 + (hash2(site.node.i * 7 + 3, site.node.j * 11 + 5, seed) * 2 - 1) * HOLLOW.trunk.vary);
  const around = hollowSites(graph, at, asked, { spread, wedge: HOLLOW.wedge + HOLLOW.turn });
  const facing = clearestFacing(around, asked, radiusOf);
  const [fx, fz] = facing;
  const theta0 = Math.atan2(fz, fx);
  const writing = writingTexture(seed);
  const material = (options) => createPS1Material(uniforms, { lit: false, ...options });
  const materials = {
    bark: material({ name: 'hollow-bark', map: writing }),
    root: material({ name: 'hollow-root', map: writing }),
    floor: material({ name: 'hollow-floor' }),
    roof: material({ name: 'hollow-roof', doubleSided: true }),
    inside: material({ name: 'hollow-inside', map: writing, doubleSided: true }),
    void: material({ name: 'void', fog: 0 }),
  };
  const rng = createRandom(seed);
  const builder = new MeshBuilder(rng);
  const { height } = HOLLOW;
  const sites = around.filter((site) => Math.acos(Math.max(-1, Math.min(1, (site.x * fx + site.z * fz) / site.distance))) <= HOLLOW.wedge);
  const barkAt = (x, y) => mixColour(HOLLOW.bark.low, HOLLOW.bark.high, smooth01(y / height));
  for (const site of sites) {
    const radius = radiusOf(site);
    const geometry = trunkGeometry(radius, site.distance > HOLLOW.trunk.far);
    builder.add('bark', geometry, { matrix: M(site.x, 0, site.z, hash2(site.node.i, site.node.j, seed + 1) * Math.PI * 2), uvScale: HOLLOW.writing, color: barkAt, jitter: 0.06 });
    geometry.dispose();
  }
  // The roots: the graph's ways between built sites, on the roof.
  const byId = new Map(sites.map((site) => [site.id, site]));
  let roots = 0;
  for (const site of sites) {
    if (site.distance > HOLLOW.roots.reach) continue;
    for (const other of graph.neighbours(site.id)) {
      const end = byId.get(other);
      if (!end || end.distance > HOLLOW.roots.reach || other < site.id) continue;
      const r = HOLLOW.roots.radius * (0.7 + 0.6 * hash2(site.node.i + end.node.i, site.node.j + end.node.j, seed + 2));
      const top = height - r * 0.35;
      const [dx, dz] = [end.x - site.x, end.z - site.z];
      const span = Math.hypot(dx, dz) || 1;
      const [nx, nz] = [-dz / span, dx / span];
      const swing = (hash2(site.node.i * 3 + end.node.i, site.node.j * 5 + end.node.j, seed + 3) * 2 - 1) * HOLLOW.roots.wander;
      const at = (t) => { const bend = Math.sin(t * Math.PI); return new Vector3(site.x + dx * t + nx * swing * bend, top - HOLLOW.roots.sag * bend * Math.min(1, span / 300), site.z + dz * t + nz * swing * bend); };
      // One tube, thick at each tree and thinner midway, the radius easing between them (no seam).
      const radiusAt = (t) => r * (HOLLOW.roots.middle + (1 - HOLLOW.roots.middle) * (2 * t - 1) ** 2);
      const geometry = taperedTube(new CatmullRomCurve3([0, 0.17, 0.34, 0.5, 0.66, 0.83, 1].map(at)), 2 * HOLLOW.roots.tubular, HOLLOW.roots.sides, radiusAt);
      builder.add('root', geometry, { uv: 'box', uvScale: HOLLOW.writing, color: HOLLOW.rootColour, jitter: 0.08 });
      geometry.dispose();
      roots += 1;
    }
  }
  // The floor and the roof: discs as far as the trees go.
  const disc = (y, flip) => { const geometry = new CircleGeometry(HOLLOW.reach * 1.25, 32); geometry.applyMatrix4(M(0, y, 0, 0, 1, 1, 1, flip ? Math.PI / 2 : -Math.PI / 2)); return geometry; };
  builder.add('floor', disc(0, false), { uv: 'keep', color: HOLLOW.floor, jitter: 0 });
  builder.add('roof', disc(height, true), { uv: 'keep', color: HOLLOW.roof, jitter: 0 });
  const scene = new Scene();
  scene.name = 'hollow';
  scene.background = new Color(0, 0, 0);
  const built = builder.build(materials, 'hollow');
  scene.add(built);
  // The player's tree, from inside.
  const ledge = height * HOLLOW.ledgeAt;
  const inside = new Mesh(insideGeometry(theta0, ledge, seed + 4), materials.inside);
  inside.name = 'hollow:inside';
  scene.add(inside);
  // The inner root across the tree, the player and the follower on it: an organic root, not a ledge. It runs from
  // the wall behind the camera, under the camera and the follower, and out through the foot of the crack; a branch
  // goes to the side wall and a thinner one hangs down into the dark of the trunk below.
  const { radius } = HOLLOW.inside;
  const { radius: rootRadius, talk, camera: back, eye } = HOLLOW.root;
  const [sx, sz] = [-fz, fx];
  const along = (a, side, y) => new Vector3(fx * a + sx * side, y, fz * a + sz * side);
  const top = ledge - rootRadius; // the root's centre: its top is the ledge's height
  const cameraAt = -back * radius;
  const followerAt = cameraAt + talk;
  const inner = new MeshBuilder(rng);
  const rootColour = (x, y, z) => mixColour(HOLLOW.inside.colour, mixColour(HOLLOW.inside.colour, HOLLOW.inside.rim, 0.5), smooth01(((x * fx + z * fz) / radius - 0.1) / 1.1) * smooth01((y - top + rootRadius) / (2 * rootRadius)));
  const grow = (points, r0, r1, tubular = 24) => {
    const geometry = taperedTube(new CatmullRomCurve3(points), tubular, 9, r0, r1);
    inner.add('inside', geometry, { uv: 'box', uvScale: HOLLOW.inside.writing, color: rootColour, jitter: 0.1 });
    geometry.dispose();
  };
  grow([along(-1.15 * radius, 1.4, top - 3.2), along(-0.88 * radius, 0.7, top - 0.7), along(cameraAt, 0, top), along((cameraAt + followerAt) / 2, -0.6, top + 0.12), along(followerAt, 0, top), along(0.55 * radius, 0.5, top - 0.5), along(1.35 * radius, 0.2, top - 4.5)], rootRadius * 1.3, rootRadius * 0.75, 40);
  grow([along((cameraAt + followerAt) / 2, -0.8, top - 0.2), along(-0.25 * radius, -0.7 * radius, top - 1.8), along(-0.15 * radius, -1.08 * radius, top - 5)], rootRadius * 0.85, rootRadius * 0.45);
  grow([along(-0.86 * radius, 0.9, top - 0.6), along(-0.95 * radius, 2.5, top - 9), along(-0.97 * radius, 1.5, top - 24), along(-0.92 * radius, 2.2, top - 40)], rootRadius * 0.6, rootRadius * 0.2);
  scene.add(inner.build(materials, 'hollow-root-inside'));
  const { group: follower, focus, height: followerHeight } = createFollower(materials);
  follower.position.copy(along(followerAt, 0, ledge));
  follower.rotation.y = Math.atan2(fz, -fx); // its front (+x) towards the camera
  scene.add(follower);
  const shot = Object.freeze({
    ledge,
    follower: follower.position.clone(),
    // The crack shot: the camera at the far side of the shaft from the crack, at eye height, looking at the figure.
    eye: along(cameraAt, 0, ledge + eye),
    look: along(followerAt, 0, ledge + focus * 0.8 + HOLLOW.root.lookUp),
    // Where the camera comes into the tree from the shaft above, looking down.
    top: new Vector3(-fx * radius * 0.2, ledge + 70, -fz * radius * 0.2),
  });
  const fogColour = HOLLOW.fog.colour;
  /**
   * The fog: `black` (0 to 1) clears the black fog from nothing to HOLLOW.black.far metres; `blue` (0 to 1) then
   * turns it to the Hollow's pale blue and pushes it out to HOLLOW.fog. The background is the fog's colour.
   */
  function veil(black, blue = 0) {
    const b = smooth01(blue);
    const colour = mixColour([0, 0, 0], fogColour, b);
    uniforms.uFogColor.value.set(...colour);
    uniforms.uFogNear.value = lerp(0, HOLLOW.fog.near, b);
    uniforms.uFogFar.value = lerp(1 + HOLLOW.black.far * smooth01(black), HOLLOW.fog.far, b);
    scene.background.setRGB(...colour);
  }
  veil(0, 0);
  return {
    scene,
    shot,
    // 2026-12-06 (the owner): the follower itself, for the duel fought down here (its front, +x, towards the camera).
    figure: Object.freeze({ group: follower, height: followerHeight }),
    veil,
    stats: Object.freeze({ trees: sites.length, roots, sites: sites.map((site) => site.id), facing: [fx, fz] }),
    dispose() {
      scene.traverse((object) => object.geometry?.dispose?.());
      for (const each of Object.values(materials)) each.dispose();
      writing.dispose();
    },
  };
}
