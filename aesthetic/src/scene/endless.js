import { AdditiveBlending, BufferGeometry, DodecahedronGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, Points, PointsMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPS1Material } from '../ps1/material.js';
import { hexToRgb } from '../palette.js';
import { MeshBuilder } from './geometry.js';
import { assembleWorld, createWorldKit } from './world.js';
import { stampModel } from './models.js';
import { TOWN_MATERIALS, buildSettlement } from './town.js';

// Round 144: the endless landscape of Journathan Returns, in the PS1 look. The ground is not built once: it is cut
// into square chunks, and only the chunks around a point (the camera) exist. `streamTo(x, z)` builds the missing ones
// nearest first, a few per call, and drops those left behind, so the level is as large as the walk and costs the same
// at every step.
//
// The package does not know the landscape: the host passes `terrain` ({ heightAt, coverAt, treesIn, waterY }), the
// pure functions of server/src/road/terrain.js, so the server's graph and this ground always agree. Trees are very
// simple on purpose: a trunk and a cone or two (a fir), or a trunk and a faceted ball (a round tree).

export const ENDLESS = Object.freeze({
  chunk: 48, // metres; must equal the terrain's chunk (the trees are asked for per chunk)
  cells: 8, // quads per side
  radius: 4, // chunks kept on each side of the camera's chunk
  detail: 5, // a chunk within this squared distance (in chunks) of the camera's has trunks and second cones
  // Round 162: a chunk within `models` (squared distance) has its trees as models, when the host has loaded some:
  // the camera's own chunk and the four beside it. One that was near keeps them until it is beyond `modelsKept`,
  // so a camera on a chunk's edge does not build the same chunks over and over.
  models: 1,
  modelsKept: 2,
  // Round 192: a chunk within `undergrowth` (squared distance) has its ferns, flowers and bushes; one that had them
  // keeps them until it is beyond `undergrowthKept`. Further out they would be lost in the fog.
  undergrowth: 1,
  undergrowthKept: 2,
  fog: Object.freeze({ near: 46, far: 186 }), // the far edge of the kept chunks is hidden in the fog
});

const SAND = [1.5, 1.22, 0.9]; // a tint over the grass texture, as the Angkor level tints its dirt
const COVER_TINT = { shore: SAND, meadow: [1.06, 1.04, 0.86], forest: [0.82, 0.92, 0.74], highland: [1, 1, 1], snow: [1, 1, 1], water: [0.9, 0.86, 0.72] };
const PIT_TINT = [0.74, 0.68, 0.6]; // round 243: the dry bed of the abyss, over the rock texture
// Round 250: a chasm plateau's walls. A cell of bare rock this steep (its corners' heights differ by more than this
// share of its side) on a plateau, or in a biome whose rock is layered, is laid with the layered rock, its rows by
// height, `STRATA.metres` of height to the texture; its tint is the biome's for high ground, or this one.
const STRATA = { steep: 0.8, metres: 14, tint: [1.02, 0.98, 0.92] };
const COVER_KEY = { shore: 'ground', meadow: 'ground', forest: 'ground', water: 'ground', highland: 'rock', snow: 'snow' };

function geometryFrom({ positions, normals, uvs, colors }) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.computeBoundingSphere();
  return g;
}
const bucket = () => ({ positions: [], normals: [], uvs: [], colors: [] });

// One flat-shaded triangle.
function tri(out, a, b, c, color, uv = [[0, 0], [1, 0], [0.5, 1]]) {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(nx, ny, nz) || 1;
  [nx, ny, nz] = [nx / length, ny / length, nz / length];
  out.positions.push(...a, ...b, ...c);
  out.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  out.uvs.push(...uv[0], ...uv[1], ...uv[2]);
  out.colors.push(...color, ...color, ...color);
}

// A cone of `sides` triangles, open at the base, each face a little lighter or darker than the next.
function cone(out, x, y, z, radius, height, sides, color, turn = 0) {
  const apex = [x, y + height, z];
  for (let k = 0; k < sides; k += 1) {
    const a0 = turn + (k / sides) * Math.PI * 2;
    const a1 = turn + ((k + 1) / sides) * Math.PI * 2;
    const shade = 0.86 + 0.28 * ((k * 7) % sides) / sides;
    tri(out, [x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius], [x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius], apex, color.map((v) => v * shade));
  }
}

// A trunk: a prism of `sides` quads, narrower at the top.
function trunk(out, x, y, z, radius, height, sides, color) {
  for (let k = 0; k < sides; k += 1) {
    const a0 = (k / sides) * Math.PI * 2;
    const a1 = ((k + 1) / sides) * Math.PI * 2;
    const p = (a, r, h) => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
    const shade = 0.8 + 0.4 * (k % 2);
    const c = color.map((v) => v * shade);
    tri(out, p(a1, radius, 0), p(a0, radius, 0), p(a0, radius * 0.7, height), c, [[1, 0], [0, 0], [0, 1]]);
    tri(out, p(a1, radius, 0), p(a0, radius * 0.7, height), p(a1, radius * 0.7, height), c, [[1, 0], [0, 1], [1, 1]]);
  }
}

// A faceted ball: two pyramids base to base (an octahedron stretched to taste).
function ball(out, x, y, z, radius, height, color, turn = 0) {
  const ring = [0, 1, 2, 3].map((k) => { const a = turn + (k / 4) * Math.PI * 2; return [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius]; });
  const [top, bottom] = [[x, y + height * 0.72, z], [x, y - height * 0.28, z]];
  for (let k = 0; k < 4; k += 1) {
    const [a, b] = [ring[k], ring[(k + 1) % 4]];
    tri(out, b, a, top, color.map((v) => v * (0.9 + 0.1 * k)));
    tri(out, a, b, bottom, color.map((v) => v * (0.62 + 0.06 * k)));
  }
}

// Round 160 (issue #8): the trees of the other biomes, as simple as the first two.
// A palm: a thin leaning trunk and a star of drooping fronds, each one triangle.
function palm(bark, leaves, x, y, z, height, color, turn, detail) {
  const lean = 0.12 * height;
  const [tx, tz] = [x + Math.cos(turn) * lean, z + Math.sin(turn) * lean];
  if (detail) {
    const r = 0.16 + height * 0.006;
    const base = [[x - r, y - 0.2, z], [x + r, y - 0.2, z], [x, y - 0.2, z + r]];
    const top = [tx, y + height, tz];
    for (let k = 0; k < 3; k += 1) tri(bark, base[(k + 1) % 3], base[k], top, [0.66, 0.56, 0.42].map((v) => v * (0.85 + 0.15 * k)), [[1, 0], [0, 0], [0.5, 1]]);
  }
  const fronds = detail ? 6 : 4;
  const reach = height * 0.34;
  for (let k = 0; k < fronds; k += 1) {
    const a = turn + (k / fronds) * Math.PI * 2;
    const [ax, az] = [Math.cos(a), Math.sin(a)];
    const [sx, sz] = [-az * reach * 0.22, ax * reach * 0.22];
    const crown = [tx, y + height, tz];
    const tip = [tx + ax * reach, y + height - reach * 0.42, tz + az * reach];
    const shade = color.map((v) => v * (0.82 + 0.18 * (k % 3) / 2));
    tri(leaves, [tx + sx, y + height + 0.05, tz + sz], tip, [tx - sx, y + height + 0.05, tz - sz], shade);
    tri(leaves, crown, [tx - sx, y + height + 0.05, tz - sz], tip, shade.map((v) => v * 0.8));
  }
}
// A broad-leaved tree of the jungle: a tall trunk and a wide, flat crown.
function broad(leaves, x, y, z, height, color, turn) {
  ball(leaves, x, y + height * 0.78, z, height * 0.5, height * 0.36, color, turn);
}

// Round 246: the trees of the new biomes.
// A redwood: a great straight trunk, bare for half its height, and a narrow crown of stacked cones far overhead.
function redwood(bark, leaves, x, y, z, height, color, turn, detail) {
  const girth = 0.75 + height * 0.022;
  trunk(bark, x, y - 0.4, z, girth, height * 0.62, detail ? 6 : 4, [1.12, 0.6, 0.42]);
  const tiers = detail ? 4 : 2;
  for (let k = 0; k < tiers; k += 1) {
    const t = k / tiers;
    cone(leaves, x, y + height * (0.46 + 0.5 * t), z, height * (0.15 - 0.07 * t), height * (0.56 / tiers + 0.1), 6, color.map((v) => v * (0.82 + 0.2 * t)), turn + k);
  }
}
// An acacia of the savanna: a thin trunk and a wide, flat crown.
function acacia(bark, leaves, x, y, z, height, color, turn, detail) {
  if (detail) trunk(bark, x, y - 0.2, z, 0.18 + height * 0.01, height * 0.82, 4, [0.6, 0.5, 0.4]);
  ball(leaves, x, y + height * 0.9, z, height * 0.62, height * 0.22, color, turn);
}
// A cactus: a ribbed column, and on the tall ones an arm or two that turn up.
function cactus(leaves, x, y, z, height, color, turn, detail) {
  const r = 0.2 + height * 0.05;
  trunk(leaves, x, y - 0.2, z, r, height, 5, color);
  cone(leaves, x, y + height - 0.2, z, r * 0.7, r * 0.8, 5, color.map((v) => v * 1.1), turn);
  if (!detail || height < 3.4) return;
  for (const side of height > 4.6 ? [0, Math.PI] : [0]) {
    const a = turn + side;
    const [ax, az] = [x + Math.cos(a) * r * 3.2, z + Math.sin(a) * r * 3.2];
    const from = y + height * (side ? 0.5 : 0.36);
    trunk(leaves, ax, from, az, r * 0.7, height * 0.3, 4, color.map((v) => v * 0.92));
    const [mx, mz] = [(x + ax) / 2, (z + az) / 2];
    ball(leaves, mx, from + r * 0.2, mz, r * 2, r * 1.5, color.map((v) => v * 0.86), a);
  }
}
// The colours of an emberwood's and a blossom grove's crowns, picked by the tree's own number. They lie over the
// leaves' green texture, so each is the colour wanted divided by that green: red, orange, gold, crimson and amber;
// pink, pale, rose and white.
const EMBERS = Object.freeze([[2.6, 0.51, 0.63], [3.0, 1.02, 0.63], [3.07, 1.53, 1.05], [2.07, 0.34, 0.74], [2.87, 1.23, 0.95]]);
const BLOSSOMS = Object.freeze([[3.17, 1.32, 3.9], [3.27, 1.83, 4.7], [3.0, 0.96, 3.16], [3.23, 2.0, 4.84]]);
// Round 246: the tint of a settlement's fields, by crop: corn, greens, ploughed earth.
const FIELD_TINT = Object.freeze([[1.5, 1.24, 0.5], [0.74, 1.12, 0.52], [1.02, 0.78, 0.56]]);
const YARD_TINT = [1.0, 1.02, 0.74];

// Round 192: the undergrowth. A flower clump's colours, picked by its `hue`: red, yellow, white, violet, blue, pink
// and orange, a little brighter than life, as the PS1 look has them.
const FLOWER_COLOURS = Object.freeze([[1.2, 0.26, 0.24], [1.25, 1.05, 0.3], [1.2, 1.18, 1.1], [0.72, 0.4, 1.05], [0.4, 0.6, 1.25], [1.25, 0.6, 0.85], [1.25, 0.62, 0.2]]);

// A fern: four or five fronds, each a long leaf of two triangles arching out and down from the middle.
function fern(leaves, x, y, z, radius, color, turn) {
  const fronds = 4 + Math.floor((turn * 7) % 2);
  for (let k = 0; k < fronds; k += 1) {
    const a = turn + (k / fronds) * Math.PI * 2;
    const [ax, az] = [Math.cos(a), Math.sin(a)];
    const [sx, sz] = [-az * radius * 0.16, ax * radius * 0.16];
    const base = [x, y + 0.02, z];
    const mid = [x + ax * radius * 0.5, y + radius * 0.55, z + az * radius * 0.5];
    const tip = [x + ax * radius, y + radius * 0.2, z + az * radius];
    const shade = color.map((v) => v * (0.82 + 0.18 * (k % 3) / 2));
    tri(leaves, base, [mid[0] + sx, mid[1], mid[2] + sz], [mid[0] - sx, mid[1], mid[2] - sz], shade);
    tri(leaves, [mid[0] - sx, mid[1], mid[2] - sz], [mid[0] + sx, mid[1], mid[2] + sz], tip, shade.map((v) => v * 0.9));
  }
}

// A clump of flowers: a low green tuft and three blooms over it, each a small bright pyramid of four faces, so it
// shows from the side as well as from above.
function flowers(leaves, petals, x, y, z, radius, color, turn) {
  cone(leaves, x, y, z, radius * 0.7, radius * 0.9, 3, [0.5, 0.9, 0.4], turn);
  for (let k = 0; k < 3; k += 1) {
    const a = turn * 3 + (k / 3) * Math.PI * 2;
    const [bx, bz] = [x + Math.cos(a) * radius * 0.55, z + Math.sin(a) * radius * 0.55];
    const r = 0.08 + radius * 0.32;
    cone(petals, bx, y + radius * (0.85 + 0.3 * k), bz, r, r * 0.9, 4, color.map((v) => v * (0.9 + 0.1 * k)), a);
  }
}

// Round 243: the part of a triangle where the fourth number of its points ([x, y, z, f, ...more]) is not below nothing:
// no points, the triangle, or what the line f = 0 leaves of it (three or four points, wound as the triangle was). A
// point made on that line has every number between its two ends', and is marked `cut`.
function clipTri(points) {
  const out = [];
  for (let n = 0; n < 3; n += 1) {
    const [a, b] = [points[n], points[(n + 1) % 3]];
    if (a[3] >= 0) out.push(a);
    if ((a[3] >= 0) !== (b[3] >= 0)) {
      const t = a[3] / (a[3] - b[3]);
      const made = a.map((value, k) => value + (b[k] - value) * t);
      made[3] = 0;
      made.cut = true;
      out.push(made);
    }
  }
  return out;
}

// The trees of a list ({ x, y, z, height, kind, tint }, as terrain.treesIn gives them) into the buckets `bark`,
// `leaves` and `solid` (trees stamped from models). 2026-12-05: out of buildChunk, so a level can plant the road's
// trees (createTrees).
function drawTrees(trees, { bark, leaves, solid }, { models = null, detail = true } = {}) {
  for (const tree of trees) {
    const { x, z, y, height } = tree;
    // Round 162 (issue #11): with models, a tree is one of its kind's, picked and turned by the tree's own number.
    const shapes = models?.[tree.kind];
    if (shapes?.length) {
      const shape = shapes[Math.min(shapes.length - 1, Math.floor(tree.tint * shapes.length))];
      const light = 0.86 + 0.28 * ((tree.tint * 7) % 1);
      stampModel(solid, shape, x, y - 0.15, z, height, tree.tint * Math.PI * 2, [light, light, light * 0.96]);
      continue;
    }
    const green = tree.kind === 'fir' ? [0.5 + 0.2 * tree.tint, 0.82 + 0.18 * tree.tint, 0.6 + 0.2 * tree.tint]
      : tree.kind === 'palm' ? [0.66 + 0.2 * tree.tint, 1.08, 0.5 + 0.16 * tree.tint]
        : tree.kind === 'broad' ? [0.56 + 0.22 * tree.tint, 0.96 + 0.1 * tree.tint, 0.5 + 0.18 * tree.tint]
          : tree.kind === 'shrub' ? [1.0 + 0.2 * tree.tint, 1.02, 0.6 + 0.2 * tree.tint]
            : [0.86 + 0.3 * tree.tint, 1.05, 0.62 + 0.3 * tree.tint];
    // Round 246: the trees of the new biomes.
    if (tree.kind === 'redwood') { redwood(bark, leaves, x, y, z, height, [0.42 + 0.14 * tree.tint, 0.7 + 0.14 * tree.tint, 0.46 + 0.12 * tree.tint], tree.tint * 6, detail); continue; }
    if (tree.kind === 'acacia') { acacia(bark, leaves, x, y, z, height, [0.74 + 0.2 * tree.tint, 0.92, 0.42 + 0.14 * tree.tint], tree.tint * 6, detail); continue; }
    if (tree.kind === 'cactus') { cactus(leaves, x, y, z, height, [0.5 + 0.12 * tree.tint, 0.86 + 0.1 * tree.tint, 0.5], tree.tint * 6, detail); continue; }
    if (tree.kind === 'ember' || tree.kind === 'blossom') {
      const palette = tree.kind === 'ember' ? EMBERS : BLOSSOMS;
      if (detail) trunk(bark, x, y - 0.2, z, 0.24 + height * 0.012, height * 0.44, 4, tree.kind === 'ember' ? [0.6, 0.5, 0.44] : [0.5, 0.4, 0.4]);
      ball(leaves, x, y + height * 0.62, z, height * (tree.kind === 'ember' ? 0.36 : 0.42), height * 0.6, palette[Math.floor(tree.tint * 7.3) % palette.length].map((v) => v * (0.88 + 0.2 * ((tree.tint * 13) % 1))), tree.tint * 6);
      continue;
    }
    // Round 160: the jungle's and the steppe's trees.
    if (tree.kind === 'palm') { palm(bark, leaves, x, y, z, height, green, tree.tint * 6, detail); continue; }
    if (tree.kind === 'shrub') { ball(leaves, x, y + height * 0.3, z, height * 0.62, height * 0.9, green, tree.tint * 6); continue; }
    if (tree.kind === 'broad') {
      if (detail) trunk(bark, x, y - 0.2, z, 0.3 + height * 0.014, height * 0.66, 4, [0.62, 0.54, 0.44]);
      broad(leaves, x, y, z, height, green, tree.tint * 6);
      continue;
    }
    if (detail) trunk(bark, x, y - 0.2, z, 0.26 + height * 0.012, height * 0.42, 4, [0.72, 0.62, 0.52]);
    if (tree.kind === 'fir') {
      cone(leaves, x, y + height * 0.22, z, height * 0.3, height * 0.5, 6, green, tree.tint * 6);
      if (detail) cone(leaves, x, y + height * 0.52, z, height * 0.2, height * 0.48, 6, green, tree.tint * 9);
    } else {
      ball(leaves, x, y + height * 0.62, z, height * 0.34, height * 0.62, green, tree.tint * 6);
    }
  }
}

/**
 * 2026-12-05 (the owner): the road's trees as one group in a level's materials (bark, leaves, plain): a legacy
 * dungeon entered from another biome than the jungle grows that biome's trees (scene/skins.js).
 */
export function createTrees(materials, trees, { detail = true } = {}) {
  const buckets = { bark: bucket(), leaves: bucket(), solid: bucket() };
  drawTrees(trees, buckets, { detail });
  const group = new Group();
  group.name = 'trees';
  for (const [key, material] of [['bark', materials.bark], ['leaves', materials.skinLeaves ?? materials.leaves], ['solid', materials.plain]]) {
    if (!buckets[key].positions.length) continue;
    const mesh = new Mesh(geometryFrom(buckets[key]), material);
    mesh.name = `trees:${material.name}`;
    group.add(mesh);
  }
  return group;
}

/**
 * Round 243: the height of the ground as a chunk's mesh has it at (x, z): the two flat triangles of the cell the
 * point lies in, which is a little off the terrain's own height between the cell's corners. What lies on the ground
 * (the hole a character goes down) is laid on this.
 */
export function chunkHeightAt(terrain, x, z) {
  const size = ENDLESS.chunk / ENDLESS.cells;
  const [i, j] = [Math.floor(x / size), Math.floor(z / size)];
  const [u, v] = [x / size - i, z / size - j];
  const h = (a, b) => terrain.heightAt((i + a) * size, (j + b) * size);
  // The cell's triangles are (0,0) (0,1) (1,1) and (0,0) (1,1) (1,0): the diagonal runs from (0,0) to (1,1).
  return v >= u ? h(0, 0) + u * (h(1, 1) - h(0, 1)) + v * (h(0, 1) - h(0, 0)) : h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(1, 1) - h(1, 0));
}

/** The meshes of one chunk: ground by material, water where the ground dips under it, and the chunk's trees. */
export function buildChunk(terrain, materials, cx, cz, { detail = true, models = null, undergrowth = false } = {}) {
  const { chunk, cells } = ENDLESS;
  const size = chunk / cells;
  const [x0, z0] = [cx * chunk, cz * chunk];
  // Heights one cell beyond the chunk on every side, so normals match the neighbouring chunk's along the seam.
  const heights = [];
  for (let i = -1; i <= cells + 1; i += 1) {
    const row = [];
    for (let j = -1; j <= cells + 1; j += 1) row.push(terrain.heightAt(x0 + i * size, z0 + j * size));
    heights.push(row);
  }
  const h = (i, j) => heights[i + 1][j + 1];
  const normal = (i, j) => {
    const [dx, dz] = [h(i + 1, j) - h(i - 1, j), h(i, j + 1) - h(i, j - 1)];
    const length = Math.hypot(dx, 2 * size, dz);
    return [-dx / length, (2 * size) / length, -dz / length];
  };
  const grounds = { ground: bucket(), rock: bucket(), snow: bucket(), sand: bucket(), strata: bucket() }; // `sand`: round 246, the desert; `strata`: round 250
  // Round 246: whether a settlement reaches into this chunk (its fields and yards tint the ground).
  const settled = terrain.towns?.inBox(x0, z0, x0 + chunk, z0 + chunk).length > 0;
  const water = bucket();
  // Round 243: the abyss (server/src/road/pulls.js). Where the pulls have drawn the land's surface `abyss.depth`
  // metres under the sea, the sea is gone and the pulled ground lies dry; over the `abyss.lip` metres before that the
  // sea's surface bends down to the ground and dims a little; and in the lowest part of the pit, under
  // `abyss.fogTop`, lies a black fog. `under` is how far under the sea each corner of the chunk's cells lies; a chunk
  // no pull has drawn that low is built as it always was.
  const abyss = terrain.abyss && terrain.underAt ? terrain.abyss : null;
  let under = null;
  if (abyss) {
    let deepest = -Infinity;
    const rows = [];
    for (let i = 0; i <= cells; i += 1) {
      const row = [];
      for (let j = 0; j <= cells; j += 1) { const value = terrain.underAt(x0 + i * size, z0 + j * size, h(i, j)); row.push(value); deepest = Math.max(deepest, value); }
      rows.push(row);
    }
    if (deepest > abyss.depth - abyss.lip) under = rows;
  }
  // How much of its light the sea keeps at a corner: all of it before the lip, some less at the abyss's edge.
  const fade = (i, j) => { const u = Math.min(1, Math.max(0, (under[i][j] - (abyss.depth - abyss.lip)) / abyss.lip)); return 1 - 0.45 * u * u * (3 - 2 * u); };
  const mist = bucket();
  let lowest = Infinity;
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < cells; j += 1) {
      const corners = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      const middle = (h(i, j) + h(i + 1, j) + h(i, j + 1) + h(i + 1, j + 1)) / 4;
      lowest = Math.min(lowest, h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
      const [mx, mz] = [x0 + (i + 0.5) * size, z0 + (j + 0.5) * size];
      const cover = terrain.coverAt(mx, mz, middle);
      // Round 243: the ground of the abyss, which the sea has left, is bare rock, darker the deeper it lies.
      const sunk = under ? (under[i][j] + under[i + 1][j] + under[i][j + 1] + under[i + 1][j + 1]) / 4 : -Infinity;
      const pit = under !== null && sunk >= abyss.depth;
      // Round 160: the grass takes the tint of the biome it grows in (a terrain without biomes keeps the first look).
      // Round 246: a biome may name the ground's material too (a desert is sand), and a settlement's fields and
      // yards have their own tints.
      const biome = terrain.biomes?.[terrain.biomeAt(mx, mz)];
      const made = settled && !pit && (cover === 'meadow' || cover === 'forest') ? terrain.towns.groundAt(mx, mz) : null;
      // Round 250: the walls of a chasm plateau's canyons and cliffs are layered rock, the beds level along them.
      const rise = Math.max(h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)) - Math.min(h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
      const layered = !pit && cover === 'highland' && rise > STRATA.steep * size && (biome?.strata || (terrain.plateauAt?.(mx, mz) ?? 0) > 0.05);
      const out = grounds[pit ? 'rock' : layered ? 'strata' : made ? 'ground' : biome?.ground?.[cover] ?? COVER_KEY[cover]];
      const tint = pit ? PIT_TINT : layered ? biome?.tint?.highland ?? STRATA.tint : made?.kind === 'field' ? FIELD_TINT[made.crop] : made ? YARD_TINT : biome?.tint?.[cover] ?? COVER_TINT[cover];
      // Along the wall: the texture's columns follow whichever way across the ground the wall runs more nearly.
      const along = layered && Math.abs(h(i + 1, j) + h(i + 1, j + 1) - h(i, j) - h(i, j + 1)) > Math.abs(h(i, j + 1) + h(i + 1, j + 1) - h(i, j) - h(i + 1, j)) ? 'z' : 'x';
      // A chequer of two shades, the faceted look of a PS1 field.
      const shade = (((cx * cells + i) + (cz * cells + j)) & 1 ? 0.94 : 1.03) * (pit ? 1 - 0.3 * Math.min(1, (sunk - abyss.depth) / 60) : middle < terrain.waterY ? 0.7 : 1);
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [vi, vj] = corners[k];
        out.positions.push(x0 + vi * size, h(vi, vj), z0 + vj * size);
        out.normals.push(...normal(vi, vj));
        if (layered) out.uvs.push((along === 'x' ? x0 + vi * size : z0 + vj * size) / 8, h(vi, vj) / STRATA.metres);
        else out.uvs.push((x0 + vi * size) / 8, (z0 + vj * size) / 8);
        out.colors.push(tint[0] * shade, tint[1] * shade, tint[2] * shade);
      }
    }
  }
  if (under) {
    // The sea of a chunk the abyss has reached, a cell at a time: its surface where the terrain says it is (bent down
    // towards the abyss), cut off at the abyss's edge, where it has come down to the ground. And the fog: sheets of
    // translucent black one under another from `fogTop` down, each over the ground that lies lower than it, in the
    // abyss only.
    const put = (out, points, colourOf, y = null) => {
      for (let n = 2; n < points.length; n += 1) {
        for (const point of [points[0], points[n - 1], points[n]]) {
          out.positions.push(point[0], y ?? point[1], point[2]);
          out.normals.push(0, 1, 0);
          out.uvs.push(point[0] / 8, point[2] / 8);
          out.colors.push(...colourOf(point));
        }
      }
    };
    const sheets = abyss.fogTop === null || abyss.fogTop === undefined || lowest >= abyss.fogTop ? []
      : Array.from({ length: abyss.fog.layers }, (unused, k) => abyss.fogTop - (k * abyss.fog.band) / abyss.fog.layers);
    for (let i = 0; i < cells; i += 1) {
      for (let j = 0; j < cells; j += 1) {
        const corners = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
        const at = ([vi, vj]) => ({ x: x0 + vi * size, z: z0 + vj * size, deep: under[vi][vj], light: fade(vi, vj), ground: h(vi, vj) });
        for (const three of [[0, 1, 2], [0, 2, 3]]) {
          const tri3 = three.map((k) => at(corners[k]));
          // The sea: where it is not yet abyss. A point made on the edge is on the ground there.
          const sea = clipTri(tri3.map(({ x, z, deep, light, ground }) => [x, deep >= abyss.depth ? ground : terrain.waterAt(x, z, ground), z, abyss.depth - deep, light, ground]))
            .map((point) => (point.cut ? [point[0], point[5], point[2], 0, point[4], point[5]] : point));
          put(water, sea, (point) => [point[4], point[4], point[4]]);
          // The fog: where the ground is under a sheet, and in the abyss.
          for (const y of sheets) {
            if (tri3.every(({ ground }) => ground >= y)) continue;
            put(mist, clipTri(tri3.map(({ x, z, deep, ground }) => [x, y, z, Math.min(y - ground, deep - abyss.depth)])), () => [0, 0, 0], y);
          }
        }
      }
    }
  } else if (lowest < terrain.waterY + 0.2) {
    const y = terrain.waterY;
    const corners = [[x0, y, z0], [x0, y, z0 + chunk], [x0 + chunk, y, z0 + chunk], [x0 + chunk, y, z0]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      water.positions.push(...corners[k]);
      water.normals.push(0, 1, 0);
      water.uvs.push(corners[k][0] / 8, corners[k][2] / 8);
      water.colors.push(1, 1, 1);
    }
  }
  const bark = bucket();
  const leaves = bucket();
  const solid = bucket(); // round 162: trees stamped from models, coloured by vertex alone
  drawTrees(terrain.treesIn(cx, cz), { bark, leaves, solid }, { models, detail });
  // Round 192: ferns, flowers and little bushes, on the near chunks only (further out they are lost in the fog).
  const petals = solid; // vertex colour alone, as the models are
  if (undergrowth && terrain.undergrowthIn) {
    for (const plant of terrain.undergrowthIn(cx, cz)) {
      const { x, y, z, size, tint } = plant;
      const turn = tint * Math.PI * 2;
      if (plant.kind === 'fern') fern(leaves, x, y, z, size * 1.5, [0.34 + 0.14 * tint, 0.72 + 0.14 * tint, 0.36 + 0.1 * tint], turn);
      else if (plant.kind === 'bush') ball(leaves, x, y + size * 0.3, z, size, size * 1.1, [0.5 + 0.2 * tint, 0.66 + 0.1 * tint, 0.36 + 0.12 * tint], turn);
      else flowers(leaves, petals, x, y, z, size, FLOWER_COLOURS[Math.floor(plant.hue * FLOWER_COLOURS.length) % FLOWER_COLOURS.length], turn);
    }
  }
  const group = new Group();
  group.name = `chunk:${cx},${cz}`;
  const add = (data, material, order) => {
    if (!data.positions.length) return;
    const mesh = new Mesh(geometryFrom(data), material);
    mesh.name = `${group.name}:${material.name}`;
    if (order) mesh.renderOrder = order;
    group.add(mesh);
  };
  for (const [key, data] of Object.entries(grounds)) add(data, materials[key] ?? materials.ground);
  // Round 246: the houses, streets and holy places of a village or town that lie in this chunk (scene/town.js).
  if (settled) {
    const built = buildSettlement(terrain.towns.piecesIn(x0, z0, x0 + chunk, z0 + chunk), terrain.heightAt, { bucket, tri }, { detail, waterY: terrain.waterY });
    for (const key of TOWN_MATERIALS) if (built[key]) add(built[key], materials[key] ?? materials.plain);
  }
  add(bark, materials.bark);
  add(leaves, materials.leaves);
  add(solid, materials.plain);
  add(water, materials.water, 5);
  add(mist, materials.mist, 6); // round 243: the black fog at the bottom of the abyss
  return group;
}

/**
 * The endless level. Same interface as the other levels' worlds (scene, uniforms, materials, setPreset, update),
 * plus:
 *
 *   streamTo(x, z, budget = 2)  keep the chunks around (x, z): builds up to `budget` missing chunks, nearest first,
 *                               and drops the chunks beyond the radius. Returns how many are still missing.
 *   chunkCount, triangleCount   what exists now
 */
export function createEndlessWorld({ terrain, seed = 7, preset = 'day', radius = ENDLESS.radius } = {}) {
  if (!terrain) throw new Error('createEndlessWorld needs the terrain (server/src/road/terrain.js)');
  const kit = createWorldKit(seed);
  const world = assembleWorld(kit, {
    name: 'the-long-way', props: new MeshBuilder(kit.rng), surface: new MeshBuilder(kit.rng), preset, reflections: false,
    waterY: terrain.waterY, layout: ENDLESS, tour: [], orbitTarget: [0, 10, 0],
  });
  world.uniforms.uFogNear.value = ENDLESS.fog.near;
  world.uniforms.uFogFar.value = ENDLESS.fog.far;
  const ground = new Group();
  ground.name = 'endless-ground';
  world.scene.add(ground);
  const chunks = new Map(); // "cx,cz" -> { group, level }
  let models = null; // round 162: templates by kind (models.js), once the host has loaded some
  const drop = (key) => {
    const { group } = chunks.get(key);
    ground.remove(group);
    group.traverse((object) => object.geometry?.dispose?.());
    chunks.delete(key);
  };
  // How much a chunk carries, by its squared distance from the camera's chunk: 2 its trees as models, 1 trunks and
  // second cones, 0 the least (it is in the fog).
  const levelAt = (distance) => (models && distance <= ENDLESS.models ? 2 : distance <= ENDLESS.detail ? 1 : 0);
  const build = (cx, cz, level, plants) => {
    const group = buildChunk(terrain, world.materials, cx, cz, { detail: level >= 1, models: level >= 2 ? models : null, undergrowth: plants });
    chunks.set(`${cx},${cz}`, { group, level, plants });
    ground.add(group);
  };

  function streamTo(x, z, budget = 2) {
    const [ccx, ccz] = [Math.floor(x / ENDLESS.chunk), Math.floor(z / ENDLESS.chunk)];
    for (const key of [...chunks.keys()]) {
      const [kx, kz] = key.split(',').map(Number);
      if (Math.max(Math.abs(kx - ccx), Math.abs(kz - ccz)) > radius + 1) drop(key);
    }
    // Missing chunks first, nearest first; then, round 162, chunks that were built for further away than they now
    // are (the camera has walked up to them, or models have arrived) are built again at what they should carry.
    const missing = [];
    const poorer = [];
    for (let i = -radius; i <= radius; i += 1) {
      for (let j = -radius; j <= radius; j += 1) {
        const have = chunks.get(`${ccx + i},${ccz + j}`);
        const distance = i * i + j * j;
        if (!have) missing.push([distance, ccx + i, ccz + j]);
        // A chunk too poor for where it now is, or still carrying models the camera has left behind.
        else if (have.level < levelAt(distance) || (have.level === 2 && (!models || distance > ENDLESS.modelsKept))
          || (!have.plants && distance <= ENDLESS.undergrowth) || (have.plants && distance > ENDLESS.undergrowthKept)) poorer.push([distance, ccx + i, ccz + j]);
      }
    }
    missing.sort((a, b) => a[0] - b[0]);
    poorer.sort((a, b) => a[0] - b[0]);
    const work = [...missing, ...poorer].slice(0, budget);
    for (const [distance, cx, cz] of work) {
      if (chunks.has(`${cx},${cz}`)) drop(`${cx},${cz}`);
      build(cx, cz, levelAt(distance), distance <= ENDLESS.undergrowth);
    }
    return Math.max(0, missing.length + poorer.length - work.length);
  }
  /** Round 162: the host's models (models.js: templates by kind), or null for none. The near chunks follow. */
  const setModels = (templates) => { models = templates && Object.keys(templates).length ? templates : null; };

  const triangles = () => {
    let n = 0;
    ground.traverse((object) => { if (object.isMesh) n += object.geometry.attributes.position.count / 3; });
    return n;
  };
  // Round 259: the chunks within `reach` metres of (x, z) are built again on the next streamTo (the land changed there).
  const rebuildNear = (x, z, reach) => {
    for (const key of [...chunks.keys()]) {
      const [kx, kz] = key.split(',').map(Number);
      const [dx, dz] = [Math.max(kx * ENDLESS.chunk - x, 0, x - (kx + 1) * ENDLESS.chunk), Math.max(kz * ENDLESS.chunk - z, 0, z - (kz + 1) * ENDLESS.chunk)];
      if (Math.hypot(dx, dz) < reach) drop(key);
    }
  };
  Object.assign(world, { terrain, streamTo, setModels, rebuildNear });
  // Live counts (Object.assign would copy a getter's value of the moment).
  Object.defineProperties(world, {
    chunkCount: { get: () => chunks.size }, triangleCount: { get: triangles },
    modelChunks: { get: () => [...chunks.values()].filter((chunk) => chunk.level === 2).length }, // round 162
  });
  return world;
}

function hueToRgb(hue) {
  const f = (n) => { const k = (n + hue * 12) % 12; return 0.5 - 0.32 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

/**
 * A stand-in for a character without a model (the owner asked for placeholders): a cloaked figure about 1.8 m tall,
 * its cloak coloured by `hue` (0 to 1), a pale head and a hat. One mesh in the plain material, 34 triangles.
 * Returns { group, focus, height }: `focus` is the height of the face.
 */
export function createStandIn(materials, { hue = 0.1 } = {}) {
  const data = bucket();
  const cloak = hueToRgb(hue);
  cone(data, 0, 0, 0, 0.46, 1.5, 6, cloak, hue * 6);
  ball(data, 0, 1.52, 0, 0.19, 0.42, [0.93, 0.8, 0.66], 0.6);
  cone(data, 0, 1.68, 0, 0.3, 0.34, 6, cloak.map((v) => v * 0.6), 0.3);
  // A ring of ground under it, so the figure reads as standing somewhere. 2026-12-06: its own mesh ('figure-ground'),
  // which a duel does not move with the figure (wardrobe.js createMannequin).
  const ground = bucket();
  for (let k = 0; k < 6; k += 1) {
    const [a0, a1] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
    tri(ground, [0, 0.04, 0], [Math.cos(a1) * 0.8, 0.04, Math.sin(a1) * 0.8], [Math.cos(a0) * 0.8, 0.04, Math.sin(a0) * 0.8], [0.5, 0.42, 0.3]);
  }
  const group = new Group();
  group.name = 'stand-in';
  group.add(new Mesh(geometryFrom(data), materials.plain));
  const ring = new Mesh(geometryFrom(ground), materials.plain);
  ring.name = 'figure-ground';
  group.add(ring);
  return { group, focus: 1.55, height: 2.02, triangles: (data.positions.length + ground.positions.length) / 9 };
}

/**
 * Round 160 (issue #8): the mark of a legacy dungeon's node, seen from the road: a ruined gate about 9 m tall, two
 * leaning piers, a lintel and a stepped top, in weathered stone. One mesh in the plain material.
 */
export function createLandmark(materials) {
  const data = bucket();
  const stone = [0.6, 0.6, 0.52];
  trunk(data, -1.9, -0.3, 0, 0.95, 6.4, 4, stone);
  trunk(data, 1.9, -0.3, 0, 0.95, 6.4, 4, stone.map((v) => v * 0.92));
  ball(data, 0, 6.2, 0, 3.3, 1.5, stone.map((v) => v * 1.06), Math.PI / 4);
  ball(data, 0, 7.3, 0, 2.2, 1.4, stone.map((v) => v * 0.96), Math.PI / 4);
  cone(data, 0, 7.9, 0, 1.2, 1.9, 4, stone.map((v) => v * 1.1), Math.PI / 4);
  // Roots down one pier, as the jungle would have it.
  trunk(data, -2.5, -0.3, 0.7, 0.3, 5.2, 3, [0.46, 0.42, 0.3]);
  const group = new Group();
  group.name = 'landmark';
  group.add(new Mesh(geometryFrom(data), materials.plain));
  return { group, focus: 3.2, height: 9.8, triangles: data.positions.length / 9 };
}

/** A cairn for a site whose conversation is finished: three stacked stones. */
export function createCairn(materials) {
  const data = bucket();
  ball(data, 0, 0.3, 0, 0.42, 0.7, [0.62, 0.6, 0.56], 0.2);
  ball(data, 0, 0.78, 0, 0.3, 0.5, [0.7, 0.68, 0.62], 0.9);
  ball(data, 0, 1.12, 0, 0.18, 0.32, [0.78, 0.75, 0.7], 0.4);
  const group = new Group();
  group.name = 'cairn';
  group.add(new Mesh(geometryFrom(data), materials.plain));
  return { group };
}

// Round 239: one of the great mushrooms of a fairy ring (docs/lore-book.md, "What grows in the void"), with its foot
// at (x, y, z). A stem that swells a little and narrows under the cap, a domed cap of three bands of faces, and the
// gills under it: a dark ring from the cap's rim in to the stem. Pale, as the mushrooms of the dead branches are.
function mushroom(out, x, y, z, { height, cap, stem, turn = 0, tint = 0.5 }) {
  const sides = 10;
  const pale = [0.94 + 0.06 * tint, 0.9 + 0.04 * tint, 0.8];
  const capColour = [0.9 + 0.08 * tint, 0.8 + 0.06 * tint, 0.64 + 0.08 * tint];
  const gills = [0.46, 0.4, 0.34];
  const at = (a, r, h) => [x + Math.cos(turn + a) * r, y + h, z + Math.sin(turn + a) * r];
  const angle = (k) => (k / sides) * Math.PI * 2;
  // The stem: rings from the foot (sunk a little, for slopes) to under the cap.
  const top = height * 0.8;
  const stemRings = [[-2, stem * 1.15], [height * 0.12, stem * 1.05], [height * 0.45, stem * 0.86], [top, stem * 0.72]];
  for (let n = 1; n < stemRings.length; n += 1) {
    const [[h0, r0], [h1, r1]] = [stemRings[n - 1], stemRings[n]];
    for (let k = 0; k < sides; k += 1) {
      const shade = 0.82 + 0.18 * ((k * 3) % sides) / sides;
      const c = pale.map((v) => v * shade);
      tri(out, at(angle(k + 1), r0, h0), at(angle(k), r0, h0), at(angle(k), r1, h1), c, [[1, 0], [0, 0], [0, 1]]);
      tri(out, at(angle(k + 1), r0, h0), at(angle(k), r1, h1), at(angle(k + 1), r1, h1), c, [[1, 0], [0, 1], [1, 1]]);
    }
  }
  mushroomCap(out, x, y, z, { top, height, cap, stem: stem * 0.72, turn, colour: capColour, gills });
}

// The cap of a mushroom (round 239), by itself (round 243: the followers of the void wear the same cap, scaled to the
// head): from its rim, a little below `top` (the height its stem ends at), up in three bands to its crown, and the
// gills under it, a ring facing down from the rim in to the stem, `stem` across. `height` is the height of the whole
// mushroom the cap belongs to and `cap` the cap's radius.
function mushroomCap(out, x, y, z, { top, height, cap, stem, turn = 0, colour, gills, sides = 10 }) {
  const at = (a, r, h) => [x + Math.cos(turn + a) * r, y + h, z + Math.sin(turn + a) * r];
  const angle = (k) => (k / sides) * Math.PI * 2;
  const rim = top - height * 0.06;
  const bands = [[rim, cap], [top + height * 0.06, cap * 0.92], [top + height * 0.13, cap * 0.66], [top + height * 0.18, cap * 0.3]];
  for (let n = 1; n < bands.length; n += 1) {
    const [[h0, r0], [h1, r1]] = [bands[n - 1], bands[n]];
    for (let k = 0; k < sides; k += 1) {
      const shade = (0.84 + 0.16 * ((k * 7) % sides) / sides) * (0.9 + 0.05 * n);
      const c = colour.map((v) => v * shade);
      tri(out, at(angle(k + 1), r0, h0), at(angle(k), r0, h0), at(angle(k), r1, h1), c);
      tri(out, at(angle(k + 1), r0, h0), at(angle(k), r1, h1), at(angle(k + 1), r1, h1), c);
    }
  }
  const crown = [x, y + top + height * 0.2, z];
  const [hLast, rLast] = bands.at(-1);
  for (let k = 0; k < sides; k += 1) tri(out, at(angle(k + 1), rLast, hLast), at(angle(k), rLast, hLast), crown, colour.map((v) => v * 1.04));
  // The gills: the cap's underside, facing down, from the rim in to the stem.
  for (let k = 0; k < sides; k += 1) {
    const c = gills.map((v) => v * (0.85 + 0.15 * (k % 2)));
    tri(out, at(angle(k), cap, rim), at(angle(k + 1), cap, rim), at(angle(k + 1), stem, top), c);
    tri(out, at(angle(k), cap, rim), at(angle(k + 1), stem, top), at(angle(k), stem, top), c);
  }
}

// Round 243: a limb of a figure: a prism of `sides` quads from point `a` to point `b`, `ra` across at the one and `rb`
// at the other, closed at neither end (a joint covers each).
function limb(out, a, b, ra, rb, sides, color) {
  const axis = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(...axis) || 1;
  const [ax, ay, az] = axis.map((v) => v / length);
  // Two directions across the limb: one level, the other square to both.
  let [ux, uy, uz] = Math.abs(ay) > 0.95 ? [1, 0, 0] : [-az, 0, ax];
  const ul = Math.hypot(ux, uy, uz) || 1;
  [ux, uy, uz] = [ux / ul, uy / ul, uz / ul];
  const [vx, vy, vz] = [ay * uz - az * uy, az * ux - ax * uz, ax * uy - ay * ux];
  const ring = (centre, r, k) => { const t = (k / sides) * Math.PI * 2; const [c, s] = [Math.cos(t) * r, Math.sin(t) * r]; return [centre[0] + ux * c + vx * s, centre[1] + uy * c + vy * s, centre[2] + uz * c + vz * s]; };
  for (let k = 0; k < sides; k += 1) {
    tri(out, ring(a, ra, k), ring(a, ra, k + 1), ring(b, rb, k), color);
    tri(out, ring(a, ra, k + 1), ring(b, rb, k + 1), ring(b, rb, k), color);
    // Both faces, so the winding need not be right for every lean of the limb.
    tri(out, ring(a, ra, k + 1), ring(a, ra, k), ring(b, rb, k), color);
    tri(out, ring(b, rb, k + 1), ring(a, ra, k + 1), ring(b, rb, k), color);
  }
}

// The owner (2026-12-05): the mannequin under every follower and every dressed figure of the road: a pose mannequin (an oval head,
// a chest, a pelvis, limbs in two parts with a ball at each joint), standing on the origin and facing +x, each part in
// the colour `p` gives it (foot, shin, knee, thigh, pelvis, waist, chest, shoulder, upperArm, elbow, forearm, hand,
// neck, head). `pose` 'T' holds the arms straight out. Its crown is at 1.84 m and its face at about 1.62 m.
export function mannequinBody(out, p, pose = 'stand') {
  for (const side of [-1, 1]) {
    const z = side * 0.11;
    limb(out, [-0.05, 0.035, z], [0.17, 0.03, z], 0.05, 0.035, 4, p.foot); // the foot
    limb(out, [0, 0.07, z], [0.01, 0.5, z], 0.04, 0.055, 5, p.shin); // the shin
    ball(out, 0.01, 0.5, z, 0.062, 0.14, p.knee, 0.4); // the knee
    limb(out, [0.01, 0.5, z], [0, 0.95, side * 0.1], 0.058, 0.078, 5, p.thigh); // the thigh
    const arm = side * 0.235;
    ball(out, 0, 1.455, arm, 0.085, 0.1, p.shoulder, 0.4); // the shoulder, no higher than the yoke it ends
    if (pose === 'T') {
      // Round 256: arms straight out to the sides, palms down, as the follower flies (the owner: "T-pose").
      limb(out, [0, 1.47, arm], [0, 1.47, side * 0.55], 0.047, 0.04, 5, p.upperArm); // the upper arm
      ball(out, 0, 1.47, side * 0.55, 0.05, 0.11, p.elbow, 0.4); // the elbow
      limb(out, [0, 1.47, side * 0.55], [0, 1.47, side * 0.83], 0.04, 0.03, 5, p.forearm); // the forearm
      ball(out, 0, 1.465, side * 0.88, 0.042, 0.13, p.hand, 0.2); // the hand
      continue;
    }
    limb(out, [0, 1.47, arm], [0.02, 1.13, side * 0.27], 0.047, 0.04, 5, p.upperArm); // the upper arm
    ball(out, 0.02, 1.13, side * 0.27, 0.05, 0.11, p.elbow, 0.4); // the elbow
    limb(out, [0.02, 1.13, side * 0.27], [0.11, 0.84, side * 0.25], 0.04, 0.03, 5, p.forearm); // the forearm
    ball(out, 0.125, 0.76, side * 0.25, 0.042, 0.13, p.hand, 0.2); // the hand
  }
  ball(out, 0, 0.98, 0, 0.165, 0.26, p.pelvis, Math.PI / 4); // the pelvis
  ball(out, 0, 1.13, 0, 0.085, 0.16, p.waist, 0.3); // the joint of the waist
  limb(out, [0, 1.14, 0], [0, 1.52, 0], 0.105, 0.185, 6, p.chest); // the chest, wider at the shoulders
  ball(out, 0, 1.5, 0, 0.185, 0.12, p.chest, Math.PI / 6); // its top
  // The yoke: a bar through the top of the chest from shoulder to shoulder, so no light shows between them.
  limb(out, [0, 1.47, -0.245], [0, 1.47, 0.245], 0.075, 0.075, 6, p.chest);
  limb(out, [0, 1.5, 0], [0, 1.62, 0], 0.04, 0.04, 4, p.neck); // the neck
  // The head: an oval, in three bands.
  const head = [[1.58, 0.045], [1.66, 0.1], [1.76, 0.105], [1.84, 0.06]];
  for (let n = 1; n < head.length; n += 1) limb(out, [0, head[n - 1][0], 0], [0, head[n][0], 0], head[n - 1][1], head[n][1], 6, p.head);
}

// Round 245: the looks of the follower's figure. `void` is round 243's (all black, in the void material, the mushroom's
// cap and the white points); `safari` is the follower of the boids': skin, khaki shirt and shorts, long socks, brown
// boots, a pith helmet and binoculars, in the plain material, lit as the land is.
export const FOLLOWER_LOOKS = Object.freeze({
  void: Object.freeze({ material: 'void', points: true, hat: 'mushroom', binoculars: false,
    colours: Object.freeze({ boot: [0, 0, 0], sock: [0, 0, 0], skin: [0, 0, 0], shorts: [0, 0, 0], shirt: [0, 0, 0], hat: [0, 0, 0], band: [0, 0, 0], lens: [0, 0, 0] }) }),
  safari: Object.freeze({ material: 'plain', points: false, hat: 'pith', binoculars: true,
    colours: Object.freeze({ boot: [0.36, 0.22, 0.12], sock: [0.78, 0.7, 0.52], skin: [0.92, 0.7, 0.56], shorts: [0.66, 0.56, 0.36], shirt: [0.8, 0.72, 0.5], hat: [0.9, 0.84, 0.66], band: [0.42, 0.3, 0.18], lens: [0.16, 0.16, 0.15] }) }),
});

// Round 245: a pith helmet on a head whose crown is at `top`: a brim sloping down all round, a dome, and a band.
function pithHelmet(out, top, { hat, band }) {
  const rings = [[top - 0.075, 0.2], [top - 0.05, 0.125], [top - 0.01, 0.118], [top + 0.04, 0.1], [top + 0.075, 0.066], [top + 0.092, 0.02]];
  limb(out, [0, rings[0][0], 0], [0, rings[1][0], 0], rings[0][1], rings[1][1], 10, hat.map((v) => v * 0.86)); // the brim
  limb(out, [0, rings[1][0], 0], [0, rings[2][0], 0], rings[1][1], rings[2][1], 10, band); // the band
  for (let n = 3; n < rings.length; n += 1) limb(out, [0, rings[n - 1][0], 0], [0, rings[n][0], 0], rings[n - 1][1], rings[n][1], 10, hat);
  ball(out, 0, top + 0.09, 0, 0.022, 0.03, hat, 0.3); // the knob on top
}

/**
 * Round 243: a follower of the void (docs/lore-book.md), as the owner drew it: a pose mannequin (an oval head, a
 * chest, a pelvis, limbs in two parts with a ball at each joint) wearing the cap of the fairy rings' mushrooms, scaled
 * to its head. All of it is black, in the void material, which takes no light; on it a handful of small white points,
 * which look like stars. It stands on the group's origin and faces +x, as the stand-in does. One mesh.
 * Round 245: `look` 'safari' dresses it as the follower of the boids (FOLLOWER_LOOKS).
 * Returns { group, focus, height, triangles, points }.
 */
export function createFollower(materials, { look = 'void', pose = 'stand' } = {}) {
  const style = FOLLOWER_LOOKS[look] ?? FOLLOWER_LOOKS.void;
  const c = style.colours;
  const data = bucket();
  const white = [1, 1, 1];
  mannequinBody(data, { foot: c.boot, shin: c.sock, knee: c.skin, thigh: c.shorts, pelvis: c.shorts, waist: c.shirt, chest: c.shirt, shoulder: c.shirt, upperArm: c.shirt, elbow: c.skin, forearm: c.skin, hand: c.skin, neck: c.skin, head: c.skin }, pose);
  if (style.hat === 'pith') pithHelmet(data, 1.84, c);
  else {
    // The cap: the mushroom's own, of a mushroom 0.56 m tall, set where that mushroom's stem would end.
    const cap = { height: 0.56, top: 1.8 };
    mushroomCap(data, 0, 0, 0, { top: cap.top, height: cap.height, cap: 0.36 * cap.height, stem: 0.1, turn: 0.3, colour: c.hat, gills: c.hat });
  }
  // Round 245: binoculars on the chest, on a strap round the neck, ready.
  if (style.binoculars) {
    for (const side of [-1, 1]) limb(data, [0.17, 1.3, side * 0.045], [0.25, 1.3, side * 0.045], 0.035, 0.03, 6, c.lens);
    limb(data, [0.2, 1.3, -0.045], [0.2, 1.3, 0.045], 0.018, 0.018, 4, c.lens); // the bridge
    for (const side of [-1, 1]) limb(data, [0.18, 1.33, side * 0.06], [0.03, 1.6, side * 0.07], 0.008, 0.008, 3, c.band); // the strap
  }
  // The white points: a handful, on the side it turns to whoever it talks to and a few round it.
  // Round 256: in the T-pose the two on the arms are on the outstretched arms, and a few more on them besides, so that
  // in the dark the arms read too (the spores are all that tell the follower from the void by then).
  const armPoints = pose === 'T' ? [[0.04, 1.51, 0.4, 0.016], [0.035, 1.5, -0.62, 0.015], [0.04, 1.49, 0.78, 0.015], [0.035, 1.5, -0.85, 0.014]] : [[0.058, 1.3, 0.255, 0.016], [0.103, 0.98, -0.26, 0.015]];
  const points = style.points ? [[0.165, 1.4, 0.05, 0.02], [0.135, 1.24, -0.06, 0.016], [0.125, 1.0, 0.07, 0.018], [0.072, 0.72, -0.108, 0.016], [0.052, 0.3, 0.11, 0.015],
    ...armPoints, [0.16, 1.85, -0.05, 0.018], [0.03, 1.895, 0.08, 0.015]] : [];
  for (const [x, y, z, r] of points) ball(data, x, y - r * 0.44, z, r, r * 2, white, x * 40);
  const group = new Group();
  group.name = look === 'void' ? 'follower' : `follower-${look}`;
  group.add(new Mesh(geometryFrom(data), materials[style.material]));
  return { group, focus: 1.62, height: style.hat === 'pith' ? 1.94 : 1.95, triangles: data.positions.length / 9, points: points.length };
}

// The owner (2026-12-05): the tools the dressed mannequins of the road (wardrobe.js) are built with.
export const FIGURE_KIT = Object.freeze({ bucket, tri, ball, cone, limb, geometryFrom, pithHelmet });

/**
 * Round 243: the black hole that opens in the ground under a character who goes down through it, and from which a
 * follower of the void comes up: a black disc, `radius` across the half, laid on the ground round (x, z) as
 * `heightAt` has it (so it follows a slope), a little over it and over the tracks that meet there. In the void material. The host opens and closes it by
 * the group's scale in x and z. Returns { group, radius }.
 */
export function createHole(materials, x, z, heightAt, { radius = 1.15, sides = 18, lift = 0.2 } = {}) {
  const data = bucket();
  const y0 = heightAt(x, z);
  const at = (k, r) => { const a = (k / sides) * Math.PI * 2; const [dx, dz] = [Math.cos(a) * r, Math.sin(a) * r]; return [dx, heightAt(x + dx, z + dz) - y0 + lift, dz]; };
  const black = [0, 0, 0];
  for (let k = 0; k < sides; k += 1) {
    const [inner0, inner1, outer0, outer1] = [at(k, radius * 0.5), at(k + 1, radius * 0.5), at(k, radius), at(k + 1, radius)];
    tri(data, [0, lift, 0], inner1, inner0, black);
    tri(data, inner0, inner1, outer1, black);
    tri(data, inner0, outer1, outer0, black);
  }
  const group = new Group();
  group.name = 'hole';
  group.position.set(x, y0, z);
  const mesh = new Mesh(geometryFrom(data), materials.void);
  mesh.renderOrder = 1; // after the ground it lies on
  group.add(mesh);
  return { group, radius };
}

/**
 * Round 239: the great mushrooms of the fairy rings, all in one mesh of the plain material. `list` is
 * [{ x, z, height, cap, stem, turn, tint }] (server/src/road/mushrooms.js) and each stands on `heightAt(x, z)`.
 * Returns { group, triangles }.
 */
export function createMushrooms(materials, list, heightAt) {
  const group = new Group();
  group.name = 'fairy-rings';
  if (!list?.length) return { group, triangles: 0 };
  const data = bucket();
  for (const item of list) mushroom(data, item.x, heightAt(item.x, item.z), item.z, item);
  group.add(new Mesh(geometryFrom(data), materials.plain));
  return { group, triangles: data.positions.length / 9 };
}

/** A worn track along a way: a ribbon of quads laid on the ground through `points` ([[x, z], ...]). */
export function createTrack(materials, points, heightAt, { width = 1.6, lift = 0.12, color = [0.62, 0.5, 0.36], waterY = 0 } = {}) {
  const data = bucket();
  const half = width / 2;
  for (let n = 1; n < points.length; n += 1) {
    const [x0, z0] = points[n - 1];
    const [x1, z1] = points[n];
    const length = Math.hypot(x1 - x0, z1 - z0) || 1;
    const [px, pz] = [(-(z1 - z0) / length) * half, ((x1 - x0) / length) * half];
    const y = (x, z) => Math.max(heightAt(x, z), waterY) + lift;
    const [a, b, c, d] = [[x0 + px, y(x0 + px, z0 + pz), z0 + pz], [x0 - px, y(x0 - px, z0 - pz), z0 - pz], [x1 - px, y(x1 - px, z1 - pz), z1 - pz], [x1 + px, y(x1 + px, z1 + pz), z1 + pz]];
    const shade = n % 2 ? 1 : 0.9;
    const tone = color.map((v) => v * shade);
    tri(data, a, c, b, tone); // wound to face up
    tri(data, a, d, c, tone);
  }
  const mesh = new Mesh(geometryFrom(data), materials.plain);
  mesh.name = 'track';
  return mesh;
}

/**
 * Round 259: the road as it is laid now: a ribbon like createTrack's, textured with one of the road's ten surfaces
 * (materials `road0` to `road9`). `styles` is [the surface at the way's start, the one at its end]: where the two
 * differ the surface changes half way along the way, so each site's neighbourhood keeps its own look up to the middle
 * of every way out of it. The texture runs once across the ribbon and repeats along it every `width` metres.
 * A Group named 'track' of one mesh per surface used.
 */
export function createRoadTrack(materials, points, heightAt, { styles = [0, 0], width = 1.6, lift = 0.12, waterY = 0 } = {}) {
  const half = width / 2;
  const y = (x, z) => Math.max(heightAt(x, z), waterY) + lift;
  const total = points.slice(1).reduce((sum, [x, z], n) => sum + Math.hypot(x - points[n][0], z - points[n][1]), 0);
  // The points with the middle of the way among them, each with its distance along.
  const line = [];
  let along = 0;
  for (let n = 0; n < points.length; n += 1) {
    if (n > 0) {
      const [x0, z0] = points[n - 1];
      const [x1, z1] = points[n];
      const length = Math.hypot(x1 - x0, z1 - z0);
      if (along < total / 2 && along + length > total / 2 && styles[0] !== styles[1]) {
        const t = (total / 2 - along) / length;
        line.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, along: total / 2 });
      }
      along += length;
    }
    line.push({ x: points[n][0], z: points[n][1], along });
  }
  const buckets = new Map();
  for (let n = 1; n < line.length; n += 1) {
    const p = line[n - 1];
    const q = line[n];
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    if (length < 1e-6) continue;
    const style = (p.along + q.along) / 2 < total / 2 ? styles[0] : styles[1];
    if (!buckets.has(style)) buckets.set(style, bucket());
    const data = buckets.get(style);
    const [px, pz] = [(-(q.z - p.z) / length) * half, ((q.x - p.x) / length) * half];
    const corner = (x, z) => [x, y(x, z), z];
    const [a, b, c, d] = [corner(p.x + px, p.z + pz), corner(p.x - px, p.z - pz), corner(q.x - px, q.z - pz), corner(q.x + px, q.z + pz)];
    const [v0, v1] = [p.along / width, q.along / width];
    const white = [1, 1, 1];
    tri(data, a, c, b, white, [[0, v0], [1, v1], [1, v0]]); // wound to face up
    tri(data, a, d, c, white, [[0, v0], [0, v1], [1, v1]]);
  }
  const group = new Group();
  group.name = 'track';
  for (const [style, data] of buckets) group.add(new Mesh(geometryFrom(data), materials[`road${style}`] ?? materials.plain));
  return group;
}

// Round 146: what the weather adds to the endless level beside its light (atmosphere.js): rain as short lines
// falling round the camera, snow in its place on high ground, stars on a clear night, fireflies over the meadows
// after dark, lightning in a storm, and the trees' crowns moving in the wind.
export const EFFECTS = Object.freeze({
  rain: Object.freeze({ drops: 900, box: 34, height: 22, speed: 27, length: 0.9 }),
  snow: Object.freeze({ above: 52, speed: 2.4, flakes: 500 }),
  stars: Object.freeze({ count: 260, radius: 380 }),
  fireflies: Object.freeze({ count: 40, box: 26 }),
  lightning: Object.freeze({ everySeconds: 9, lasts: 0.22, boost: 1.9 }), // one flash at a time, never a flicker
  // Round 147: the cloud layer. `reach` is how far from the camera a cloud is kept (it comes round again on the
  // other side); the layer is `top` metres over the camera overhead and `drop` metres lower at its rim, so far
  // clouds stand low over the horizon, where a low sun lights them. `least` is the share there on a clear day.
  clouds: Object.freeze({ count: 80, shapes: 6, reach: 640, top: 108, drop: 72, speed: Object.freeze([2.5, 16]), least: 0.4, glow: 0.4 }),
  // Round 175: the layer seen from above, on the title screen, where the camera stands a kilometre and more up. It
  // lies `altitude` metres over the water, higher than any camera of the road goes (a glide from the sky starts 46 m
  // over a site, and no ground stands higher than 118 m), so in play it is never seen. Its clouds are the same shapes
  // `scale` times larger, spread `reach` metres round the camera; they show once the camera is over them (`from` to
  // `full` metres above the layer) and grow from nothing at that height, so a camera coming down sinks through them.
  // `lift` is where the sky's dome and the stars start to rise with a high camera. `drift` speeds the wind up: from
  // so far off a breeze would not be seen to move anything.
  high: Object.freeze({ count: 120, altitude: 330, scale: 2.6, reach: 3400, from: -40, full: 260, least: 0.5, drift: 2.2, lift: 200 }),
});

// A fixed stream of numbers in [0, 1): the effects need no seed of their own.
function sequence(start) {
  let a = start >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * The weather's effects in `world` (an endless world).
 *
 *   update(weather, dt, camera)  once a frame; returns { flash } (true in the frame a lightning flash begins)
 *   state                        what is showing now, for tests and the playthrough
 *
 * `reducedMotion` leaves the lightning out. The flash is slow and single on purpose: no strobing.
 */
export function createWeatherEffects(world, { terrain = world.terrain, reducedMotion = false } = {}) {
  const next = sequence(146);
  const group = new Group();
  group.name = 'weather';
  world.scene.add(group);
  const plain = (material) => Object.assign(material, { fog: false, depthWrite: false, transparent: true });

  // Rain and snow share their drops: a column of points round the camera, falling and coming round again.
  const { drops, box, height: tall } = EFFECTS.rain;
  const seeds = Array.from({ length: drops }, () => [next() * box - box / 2, next() * tall, next() * box - box / 2]);
  const rainGeometry = new BufferGeometry();
  rainGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(drops * 6), 3));
  const rain = new LineSegments(rainGeometry, plain(new LineBasicMaterial({ color: 0xb9c6d8, opacity: 0 })));
  const snowGeometry = new BufferGeometry();
  snowGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(EFFECTS.snow.flakes * 3), 3));
  const snow = new Points(snowGeometry, plain(new PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, opacity: 0 })));
  for (const object of [rain, snow]) { object.frustumCulled = false; object.renderOrder = 30; object.visible = false; }

  // Stars on the upper half of a sphere, more of them low down, where the sky is wide.
  const starPositions = [];
  for (let n = 0; n < EFFECTS.stars.count; n += 1) {
    const [a, y] = [next() * Math.PI * 2, 0.06 + 0.94 * next() ** 1.4];
    const r = Math.sqrt(1 - y * y) * EFFECTS.stars.radius;
    starPositions.push(Math.cos(a) * r, y * EFFECTS.stars.radius, Math.sin(a) * r);
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new Float32BufferAttribute(starPositions, 3));
  const stars = new Points(starGeometry, plain(new PointsMaterial({ color: 0xe8ecff, size: 1.5, sizeAttenuation: false, opacity: 0 })));
  stars.frustumCulled = false;
  stars.renderOrder = -9.5; // over the sky's dome, under its clouds
  stars.visible = false;

  const flies = Array.from({ length: EFFECTS.fireflies.count }, () => ({ x: next() * EFFECTS.fireflies.box - EFFECTS.fireflies.box / 2, z: next() * EFFECTS.fireflies.box - EFFECTS.fireflies.box / 2, y: 0.5 + next() * 1.8, phase: next() * 6.28, rate: 0.4 + next() * 0.7 }));
  const flyGeometry = new BufferGeometry();
  flyGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(flies.length * 3), 3));
  const fireflies = new Points(flyGeometry, plain(new PointsMaterial({ color: 0xd8ff7a, size: 2.5, sizeAttenuation: false, opacity: 0, blending: AdditiveBlending })));
  fireflies.frustumCulled = false;
  fireflies.renderOrder = 29;
  fireflies.visible = false;
  group.add(stars, rain, snow, fireflies);

  // Round 147: clouds. A few shapes, each some faceted balls with a flat base, shared by all the clouds; every
  // cloud is one mesh that drifts with the wind and comes round again. Their faces are coloured when the light is
  // set (`setAtmosphere`): tops in the sky's cloud colour, undersides in its `cloudUnder`, and the faces turned to
  // a low sun warmed by it, which is what makes a sunset.
  const CLOUDS = EFFECTS.clouds;
  const cloudMaterial = createPS1Material(world.uniforms, { name: 'cloud-layer', lit: false, fog: 0.22 });
  const shapes = Array.from({ length: CLOUDS.shapes }, () => {
    const balls = [];
    const count = 3 + Math.floor(next() * 3);
    let x = 0;
    for (let n = 0; n < count; n += 1) {
      const [rx, ry, rz] = [22 + next() * 26, 7 + next() * 8, 15 + next() * 16];
      const ball = new DodecahedronGeometry(1, 0); // twelve flat faces: a cloud of few triangles, as the trees are
      ball.rotateY(next() * Math.PI);
      ball.scale(rx, ry, rz);
      const at = ball.attributes.position;
      for (let v = 0; v < at.count; v += 1) at.setY(v, Math.max(at.getY(v), -ry * 0.3) + ry * 0.3); // a flat base
      ball.translate(x, (next() - 0.3) * 3, (next() - 0.5) * 16);
      ball.deleteAttribute('uv');
      ball.deleteAttribute('normal');
      balls.push(ball);
      x += rx * (0.9 + next() * 0.5);
    }
    const shape = mergeGeometries(balls);
    shape.translate(-x / 2, 0, 0);
    shape.computeVertexNormals(); // not indexed: every face has its own normal
    shape.setAttribute('uv', new Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 2), 2));
    shape.setAttribute('color', new Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3).fill(1), 3));
    shape.computeBoundingSphere();
    for (const ball of balls) ball.dispose();
    return shape;
  });
  const clouds = new Group();
  clouds.name = 'clouds';
  const cloudList = Array.from({ length: CLOUDS.count }, (_, n) => {
    const mesh = new Mesh(shapes[n % shapes.length], cloudMaterial);
    mesh.frustumCulled = false;
    mesh.visible = false;
    clouds.add(mesh);
    return { mesh, x: (next() - 0.5) * CLOUDS.reach * 2, z: (next() - 0.5) * CLOUDS.reach * 2, size: 0.75 + next() * 0.8, lift: next() * 26 };
  });
  group.add(clouds);
  // Round 175: the high layer, of the same shapes and material, on its own stream of numbers (the one above is left
  // as it was, so the lightning keeps its timing).
  const HIGH = EFFECTS.high;
  const nextHigh = sequence(173);
  const highClouds = new Group();
  highClouds.name = 'clouds-from-above';
  // Their own copies of the shapes, painted for a view from above (setAtmosphere): from there every face is a top,
  // so the faces are told apart by how far they lean and how they face the sun, in the sky's own cloud colours.
  const highShapes = shapes.map((shape) => shape.clone());
  const highList = Array.from({ length: HIGH.count }, (_, n) => {
    const mesh = new Mesh(highShapes[(n + 3) % highShapes.length], cloudMaterial);
    mesh.scale.y = 0.7;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.rotation.y = nextHigh() * Math.PI * 2;
    highClouds.add(mesh);
    return { mesh, x: (nextHigh() - 0.5) * HIGH.reach * 2, z: (nextHigh() - 0.5) * HIGH.reach * 2, size: HIGH.scale * (0.7 + nextHigh() * 0.9), lift: nextHigh() * 60 };
  });
  group.add(highClouds);
  let painted = '';
  function setAtmosphere(p) {
    const sun = p.sunDisc ?? p.sunDir;
    const key = [p.cloud, p.cloudUnder, p.sun, ...sun.map((value) => value.toFixed(2))].join();
    if (key === painted) return;
    painted = key;
    const [top, under, lit] = [hexToRgb(p.cloud), hexToRgb(p.cloudUnder ?? p.cloud), hexToRgb(p.sun)];
    const length = Math.hypot(...sun) || 1;
    const strength = CLOUDS.glow * Math.min(1, p.sunColor?.[0] ?? 1); // the moon lights a cloud's edge only faintly
    for (const shape of shapes) {
      const [normal, color] = [shape.attributes.normal, shape.attributes.color];
      for (let v = 0; v < normal.count; v += 1) {
        const up = Math.min(1, Math.max(0, (normal.getY(v) + 0.3) / 0.9));
        const facing = Math.max(0, (normal.getX(v) * sun[0] + normal.getY(v) * sun[1] + normal.getZ(v) * sun[2]) / length);
        const glow = strength * facing * facing;
        color.setXYZ(v, ...top.map((value, i) => { const base = under[i] + (value - under[i]) * up * up * (3 - 2 * up); return base + (lit[i] - base) * glow; }));
      }
      color.needsUpdate = true;
    }
    // Round 175: the layer seen from above.
    for (const shape of highShapes) {
      const [normal, color] = [shape.attributes.normal, shape.attributes.color];
      for (let v = 0; v < normal.count; v += 1) {
        const up = Math.min(1, Math.max(0, normal.getY(v)));
        const facing = Math.max(0, (normal.getX(v) * sun[0] + normal.getY(v) * sun[1] + normal.getZ(v) * sun[2]) / length);
        const shade = 0.55 + 0.45 * up * up;
        const glow = strength * 1.6 * facing * facing;
        color.setXYZ(v, ...top.map((value, i) => { const base = under[i] + (value - under[i]) * shade; return base + (lit[i] - base) * Math.min(1, glow); }));
      }
      color.needsUpdate = true;
    }
  }

  const state = { rain: 0, snow: 0, stars: 0, fireflies: 0, flash: 0, sway: 0, flashes: 0, clouds: 0, highClouds: 0, above: 0 };
  let clock = 0;
  let drift = 0;
  let sinceFlash = EFFECTS.lightning.everySeconds;
  const wrap = (value, size) => ((value % size) + size) % size;
  const smooth01 = (value) => { const u = Math.min(1, Math.max(0, value)); return u * u * (3 - 2 * u); };

  function update(weather, dt, camera) {
    clock += dt;
    const [cx, cy, cz] = [camera.position.x, camera.position.y, camera.position.z];
    const ground = terrain.heightAt(cx, cz);
    const snowing = ground > EFFECTS.snow.above;
    // Round 175: over the high layer it does not rain on the camera; the rain is under the clouds, out of sight.
    const layerY = world.terrain.waterY + HIGH.altitude;
    state.above = smooth01((cy - layerY) / 150);
    state.rain = snowing ? 0 : weather.rain * (1 - state.above);
    state.snow = snowing ? weather.rain * (1 - state.above) : 0;

    rain.visible = state.rain > 0.01;
    if (rain.visible) {
      const count = Math.max(1, Math.round(drops * (0.25 + 0.75 * state.rain)));
      const positions = rainGeometry.attributes.position.array;
      const slant = EFFECTS.rain.length * (0.15 + 0.5 * weather.wind);
      for (let n = 0; n < count; n += 1) {
        const [sx, sy, sz] = seeds[n];
        // The drops keep their places in the world as the camera moves: each is wrapped into the box round it.
        const x = cx + wrap(sx - cx, box) - box / 2;
        const z = cz + wrap(sz - cz, box) - box / 2;
        const y = cy - tall * 0.35 + wrap(sy - clock * EFFECTS.rain.speed, tall);
        positions.set([x, y, z, x - slant, y + EFFECTS.rain.length, z], n * 6);
      }
      rainGeometry.attributes.position.needsUpdate = true;
      rainGeometry.setDrawRange(0, count * 2);
      rain.material.opacity = 0.22 + 0.4 * state.rain;
      rain.material.color.setScalar(0.35 + 0.5 * weather.daylight);
    }
    snow.visible = state.snow > 0.01;
    if (snow.visible) {
      const count = Math.max(1, Math.round(EFFECTS.snow.flakes * (0.3 + 0.7 * state.snow)));
      const positions = snowGeometry.attributes.position.array;
      for (let n = 0; n < count; n += 1) {
        const [sx, sy, sz] = seeds[n];
        const drift = Math.sin(clock * 0.7 + n) * 0.8;
        positions.set([cx + wrap(sx + drift - cx, box) - box / 2, cy - tall * 0.35 + wrap(sy - clock * EFFECTS.snow.speed, tall), cz + wrap(sz - cz, box) - box / 2], n * 3);
      }
      snowGeometry.attributes.position.needsUpdate = true;
      snowGeometry.setDrawRange(0, count);
      snow.material.opacity = 0.5 + 0.4 * state.snow;
    }

    // Clouds: as many as the cover asks for, blown along by the wind (they stand still with reduced motion). Each
    // keeps its place in the world and is wrapped into the circle round the camera, where it grows from nothing at
    // the rim: a cloud never appears at once, at the rim or when the cover changes.
    if (!reducedMotion) drift += dt * (CLOUDS.speed[0] + (CLOUDS.speed[1] - CLOUDS.speed[0]) * weather.wind);
    const wanted = CLOUDS.count * (CLOUDS.least + (1 - CLOUDS.least) * weather.cloud);
    const ceiling = cy + CLOUDS.top; // over the camera wherever it is: a peak may stand up into the clouds
    state.clouds = 0;
    cloudList.forEach((cloud, n) => {
      const there = Math.min(1, Math.max(0, wanted - n));
      const dx = wrap(cloud.x + drift - cx + CLOUDS.reach, CLOUDS.reach * 2) - CLOUDS.reach;
      const dz = wrap(cloud.z - cz + CLOUDS.reach, CLOUDS.reach * 2) - CLOUDS.reach;
      const away = Math.hypot(dx, dz) / CLOUDS.reach;
      const rim = Math.min(1, Math.max(0, (1 - away) / 0.22));
      const scale = cloud.size * there * there * (3 - 2 * there) * rim * rim * (3 - 2 * rim);
      cloud.mesh.visible = scale > 0.02;
      if (!cloud.mesh.visible) return;
      state.clouds += 1;
      cloud.mesh.position.set(cx + dx, ceiling + cloud.lift - CLOUDS.drop * away * away, cz + dz);
      cloud.mesh.scale.setScalar(scale);
    });

    // Round 175: the clouds seen from above. Nothing is done while the camera is under them, which is all of play.
    const showing = smooth01((cy - layerY - HIGH.from) / (HIGH.full - HIGH.from));
    state.highClouds = 0;
    if (showing <= 0.001) {
      if (highClouds.visible) { highClouds.visible = false; for (const cloud of highList) cloud.mesh.visible = false; }
    } else {
      highClouds.visible = true;
      const wantedHigh = HIGH.count * (HIGH.least + (1 - HIGH.least) * weather.cloud);
      const highDrift = drift * HIGH.drift;
      highList.forEach((cloud, n) => {
        const there = Math.min(1, Math.max(0, wantedHigh - n));
        const dx = wrap(cloud.x + highDrift - cx + HIGH.reach, HIGH.reach * 2) - HIGH.reach;
        const dz = wrap(cloud.z - cz + HIGH.reach, HIGH.reach * 2) - HIGH.reach;
        const rim = Math.min(1, Math.max(0, (1 - Math.hypot(dx, dz) / HIGH.reach) / 0.25));
        const scale = cloud.size * showing * there * there * (3 - 2 * there) * rim * rim * (3 - 2 * rim);
        cloud.mesh.visible = scale > 0.02;
        if (!cloud.mesh.visible) return;
        state.highClouds += 1;
        cloud.mesh.position.set(cx + dx, layerY + cloud.lift, cz + dz);
        cloud.mesh.scale.set(scale, scale * 0.7, scale);
      });
    }

    // Stars: out when the daylight is gone and the cloud is thin. They turn slowly, as the night does.
    state.stars = Math.max(0, 1 - weather.daylight * 3) * Math.max(0, 1 - weather.cloud * 1.5);
    stars.visible = state.stars > 0.02;
    if (stars.visible) {
      stars.position.set(cx, world.terrain.waterY + Math.max(0, cy - world.terrain.waterY - HIGH.lift), cz); // round 175: round a high camera
      stars.rotation.y = weather.phase * Math.PI * 2;
      stars.material.opacity = 0.9 * state.stars;
    }

    // Fireflies: after dark, when it is dry, below the tree line.
    state.fireflies = Math.max(0, 1 - weather.daylight * 2.5) * (weather.rain > 0.02 ? 0 : 1) * (ground > 1 && ground < 34 ? 1 : 0);
    fireflies.visible = state.fireflies > 0.02;
    if (fireflies.visible) {
      const positions = flyGeometry.attributes.position.array;
      const size = EFFECTS.fireflies.box;
      flies.forEach((fly, n) => {
        const x = cx + wrap(fly.x + Math.sin(clock * fly.rate + fly.phase) * 1.4 - cx, size) - size / 2;
        const z = cz + wrap(fly.z + Math.cos(clock * fly.rate * 0.8 + fly.phase) * 1.4 - cz, size) - size / 2;
        positions.set([x, Math.max(terrain.heightAt(x, z), world.terrain.waterY) + fly.y + 0.3 * Math.sin(clock * 1.3 + fly.phase), z], n * 3);
      });
      flyGeometry.attributes.position.needsUpdate = true;
      fireflies.material.opacity = state.fireflies * (0.55 + 0.35 * Math.sin(clock * 2.1));
    }

    // Lightning: in a storm, one slow flash now and then. Never with reduced motion.
    sinceFlash += dt;
    let flash = false;
    if (weather.storm && !reducedMotion && sinceFlash > EFFECTS.lightning.everySeconds * (0.6 + next())) {
      sinceFlash = 0;
      state.flash = 1;
      state.flashes += 1;
      flash = true;
    }
    state.flash = Math.max(0, state.flash - dt / EFFECTS.lightning.lasts);
    world.uniforms.uLightBoost.value = 1 + (EFFECTS.lightning.boost - 1) * state.flash * state.flash;

    // The wind in the trees: the crowns' tips move (the leaves' material sways by height).
    state.sway = 0.03 + 0.3 * weather.wind;
    world.materials.leaves.uniforms.uSway.value = state.sway;
    return { flash };
  }

  return {
    group, update, state, setAtmosphere,
    dispose() {
      world.scene.remove(group);
      for (const object of [rain, snow, stars, fireflies]) { object.geometry.dispose(); object.material.dispose(); }
      for (const shape of shapes) shape.dispose();
      cloudMaterial.dispose();
      for (const shape of highShapes) shape.dispose();
    },
  };
}
