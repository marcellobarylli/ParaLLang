import { prangGeometry } from './temple.js';

// Round 246: the villages and towns of the road, in the PS1 look. Where they stand, and what stands in them, is the
// landscape's own business (server/src/road/towns.js: positions and sizes, nothing else); this file gives each piece
// its shape. Everything is a handful of flat triangles in the endless level's own buckets, one per material, so a
// chunk with a village in it still costs one draw call a material.
//
//   village   cottages and barns of timber-framed daub under steep thatch, earth lanes, a well, haystacks, and the
//             shrine: a small stone cell on a stepped laterite plinth under a two-tiered thatched spire
//   town      houses of two and three storeys, stone below and jettied timber frame above, under tiled roofs, on
//             cobbled streets; market stalls, a fountain, inscribed stones, and the temple: a platform with five
//             lotus-bud towers (the prang of scene/temple.js, as at Angkor Wat) inside a laterite wall
//
// The shrine and the temple belong to the one faith of the lore book (it teaches that the place below is hell). Both
// are raised off the ground on a plinth and carry the same mark at their tip: a gilded disc, a lid. That mark is this
// round's own, a placeholder until the owner says what the faith's sign is.

const GOLD = [1.7, 1.3, 0.38];
const DARK = [0.2, 0.16, 0.13];
const TIMBER = [0.42, 0.32, 0.24];
const EARTH = [0.62, 0.5, 0.36];
const WASHES = [[1.34, 1.3, 1.2], [1.3, 1.2, 1.0], [1.32, 1.14, 0.98], [1.2, 1.24, 1.16], [1.36, 1.24, 1.04]]; // a wall's limewash, over the daub texture
const TILES = [[1.42, 0.82, 0.62], [1.3, 0.74, 0.58], [1.18, 0.86, 0.7], [1.36, 0.92, 0.66]]; // a tiled roof, over the grey roof texture
const CLOTHS = [[1.3, 0.3, 0.26], [0.3, 0.5, 1.2], [1.3, 1.0, 0.3], [0.4, 0.95, 0.5], [1.1, 0.5, 1.0]];

/** The materials a settlement's pieces are built of: the keys of the buckets `buildSettlement` returns. */
export const TOWN_MATERIALS = Object.freeze(['thatch', 'daub', 'tiles', 'stone', 'laterite', 'relief', 'inscription', 'cobble', 'plain']);

/**
 * The pieces of a settlement that lie in one chunk, as triangles by material.
 *
 *   pieces     { houses, features, streets } (towns.js `piecesIn`)
 *   heightAt   the ground they stand on (the terrain the level was handed: pulled or not)
 *   kit        { bucket, tri }: the level's own bucket and flat triangle (scene/endless.js)
 *   detail     false for a chunk in the fog: no doors, windows or small things
 *   waterY     the sea's level. Nothing is left out for it: where a pull has drawn a village's ground under the
 *              sea, its houses stand in the water and its lanes lie on the bed (the owner, round 246)
 *
 * Returns { [material]: bucket }, only the materials that have something.
 */
export function buildSettlement(pieces, heightAt, { bucket, tri }, { detail = true, waterY = 0 } = {}) {
  const out = {};
  const into = (key) => (out[key] ??= bucket());
  const shadeOf = (color, f) => [color[0] * f, color[1] * f, color[2] * f];

  // A frame at (x, z) turned so that its front faces `turn`: p(u, y, v) is the point `u` metres to the right, `y`
  // up and `v` towards the front.
  const frame = (x, y0, z, turn) => {
    const [fx, fz] = [Math.sin(turn), Math.cos(turn)];
    const [rx, rz] = [fz, -fx];
    return (u, y, v) => [x + u * rx + v * fx, y0 + y, z + u * rz + v * fz];
  };
  // A four-cornered face a, b, c, d (wound to face out), with a texture laid `us` by `vs` tiles over it; `v0` is
  // the texture's top edge.
  const quad = (key, a, b, c, d, color, us = 1, vs = 1, u0 = 0) => {
    const data = into(key);
    tri(data, a, b, c, color, [[u0, vs], [u0 + us, vs], [u0 + us, 0]]);
    tri(data, a, c, d, color, [[u0, vs], [u0 + us, 0], [u0, 0]]);
  };
  // The four walls of a box, from `y0` to `y1`, `w` wide and `d` deep round the frame's middle (moved `dv` to the
  // front). The texture repeats every `bay` metres along a wall and `rows` times up it; faces are shaded by side.
  const walls = (key, p, w, d, y0, y1, color, { bay = 2.3, rows = 1, dv = 0 } = {}) => {
    const [hw, hd] = [w / 2, d / 2];
    const corners = [[-hw, hd + dv], [hw, hd + dv], [hw, -hd + dv], [-hw, -hd + dv]]; // front left, front right, back right, back left
    const shades = [1.04, 0.9, 0.8, 0.96];
    for (let n = 0; n < 4; n += 1) {
      const [a, b] = [corners[n], corners[(n + 1) % 4]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      quad(key, p(a[0], y0, a[1]), p(b[0], y0, b[1]), p(b[0], y1, b[1]), p(a[0], y1, a[1]), shadeOf(color, shades[n]), Math.max(1, Math.round(length / bay)), rows);
    }
  };
  const lid = (key, p, w, d, y, color, dv = 0, tiles = 1) => quad(key, p(-w / 2, y, d / 2 + dv), p(w / 2, y, d / 2 + dv), p(w / 2, y, -d / 2 + dv), p(-w / 2, y, -d / 2 + dv), color, tiles, tiles);
  const block = (key, p, w, d, y0, y1, color, options = {}) => { walls(key, p, w, d, y0, y1, color, options); lid(key, p, w, d, y1, shadeOf(color, 1.1), options.dv ?? 0, Math.max(1, Math.round(w / (options.bay ?? 2.3)))); };
  // A roof with its ridge along the frame's width: two slopes from the eaves (`y`, overhanging by `over`) up to the
  // ridge (`rise` higher), and the two gable ends in `gableKey`.
  const gableRoof = (key, p, w, d, y, rise, color, { over = 0.5, gableKey = 'daub', gableColor = [1, 1, 1], dv = 0, courses = null } = {}) => {
    const [hw, hd] = [w / 2 + over * 0.7, d / 2 + over];
    const drop = (over / (d / 2)) * rise; // the eaves hang below the wall's top
    const rows = courses ?? Math.max(1, Math.round(Math.hypot(hd, rise + drop) / 2.2));
    const us = Math.max(1, Math.round((2 * hw) / 2.4));
    quad(key, p(-hw, y - drop, hd + dv), p(hw, y - drop, hd + dv), p(hw, y + rise, dv), p(-hw, y + rise, dv), color, us, rows);
    quad(key, p(hw, y - drop, -hd + dv), p(-hw, y - drop, -hd + dv), p(-hw, y + rise, dv), p(hw, y + rise, dv), shadeOf(color, 0.74), us, rows);
    for (const side of [-1, 1]) {
      const u = side * (w / 2);
      const [a, b, c] = side < 0 ? [p(u, y, -d / 2 + dv), p(u, y, d / 2 + dv), p(u, y + rise, dv)] : [p(u, y, d / 2 + dv), p(u, y, -d / 2 + dv), p(u, y + rise, dv)];
      tri(into(gableKey), a, b, c, shadeOf(gableColor, side < 0 ? 0.94 : 0.86), [[0, 1], [Math.max(1, Math.round(d / 2.3)), 1], [Math.max(1, Math.round(d / 2.3)) / 2, 0]]);
    }
  };
  // A roof of four slopes from a rectangle at `y` up to a smaller one (or a point) `rise` higher.
  const hipRoof = (key, p, half0, half1, y, rise, color, rows = 1) => {
    const ring = (h, yy) => [p(-h, yy, h), p(h, yy, h), p(h, yy, -h), p(-h, yy, -h)];
    const [low, high] = [ring(half0, y), ring(half1, y + rise)];
    const shades = [1.05, 0.84, 0.7, 0.92];
    for (let n = 0; n < 4; n += 1) {
      const m = (n + 1) % 4;
      const tone = shadeOf(color, shades[n]);
      const us = Math.max(1, Math.round((2 * half0) / 2.4));
      if (half1 <= 0.01) tri(into(key), low[n], low[m], high[n], tone, [[0, rows], [us, rows], [us / 2, 0]]);
      else quad(key, low[n], low[m], high[m], high[n], tone, us, rows);
    }
  };
  // A dark opening on the front (or a side): a door or a window, a hand's breadth proud of the wall.
  const opening = (p, u, y0, y1, width, v, color = DARK) => quad('plain', p(u - width / 2, y0, v), p(u + width / 2, y0, v), p(u + width / 2, y1, v), p(u - width / 2, y1, v), color);
  // An upright many-sided post or drum, of the plain material unless a key is given.
  const drum = (key, p, u, v, r0, r1, y0, y1, sides, color, rows = 1) => {
    for (let n = 0; n < sides; n += 1) {
      const [a0, a1] = [(n / sides) * Math.PI * 2, ((n + 1) / sides) * Math.PI * 2];
      const at = (a, r, y) => p(u + Math.cos(a) * r, y, v + Math.sin(a) * r);
      quad(key, at(a1, r0, y0), at(a0, r0, y0), at(a0, r1, y1), at(a1, r1, y1), shadeOf(color, 0.78 + 0.3 * ((n * 3) % sides) / sides), 1, rows);
    }
  };
  // The gilded disc of the one faith: an eight-sided plate standing on its edge, seen from the front and the back.
  const disc = (p, y, radius) => {
    for (let n = 0; n < 8; n += 1) {
      const [a0, a1] = [(n / 8) * Math.PI * 2, ((n + 1) / 8) * Math.PI * 2];
      const rim = (a) => p(Math.cos(a) * radius, y + Math.sin(a) * radius, 0);
      tri(into('plain'), p(0, y, 0), rim(a0), rim(a1), shadeOf(GOLD, 0.9 + 0.1 * (n % 2)));
      tri(into('plain'), p(0, y, 0), rim(a1), rim(a0), shadeOf(GOLD, 0.8));
    }
  };
  // A three.js geometry stamped into a bucket as flat triangles, its texture laid by the world's own axes.
  const stamp = (key, geometry, x, y, z, color, scale = 1) => {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const at = source.attributes.position;
    const data = into(key);
    for (let n = 0; n + 2 < at.count; n += 3) {
      const points = [0, 1, 2].map((k) => [x + at.getX(n + k) * scale, y + at.getY(n + k) * scale, z + at.getZ(n + k) * scale]);
      const low = Math.min(points[0][1], points[1][1], points[2][1]) - y;
      const f = (0.84 + 0.3 * (((n / 3) * 7) % 5) / 5) * (0.72 + 0.28 * Math.min(1, low / 2.5)); // faceted, and grimy near the ground
      tri(data, points[0], points[1], points[2], shadeOf(color, f), points.map((point) => [(point[0] + point[2]) * 0.25, -point[1] * 0.25]));
    }
    if (source !== geometry) source.dispose();
  };
  // A lotus-bud tower (scene/temple.js's prang, the towers of Angkor Wat) with its foot at a point.
  const tower = (height, radius, tiers, at, color) => { const made = prangGeometry(height, radius, tiers); stamp('stone', made, ...at, color); made.dispose(); };
  // The ground under a footprint: its highest and lowest corners, so a house sits on a slope without a gap.
  const footing = (x, z, w, d, turn) => {
    const p = frame(x, 0, z, turn);
    const heights = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, 0]].map(([u, v]) => { const [px, , pz] = p(u, 0, v); return heightAt(px, pz); });
    return { low: Math.min(...heights), high: Math.max(...heights) };
  };

  function cottage(house) {
    const { x, z, w, d, turn, wall, roof, tint, hue } = house;
    const ground = footing(x, z, w, d, turn);
    const p = frame(x, ground.high, z, turn);
    const wash = shadeOf(WASHES[Math.floor(hue * WASHES.length) % WASHES.length], 0.92 + 0.14 * tint);
    const barn = house.style === 'barn';
    walls('daub', p, w, d, ground.low - ground.high - 0.4, wall, wash, { rows: Math.max(1, Math.round(wall / 2.4)) });
    const straw = shadeOf([1, 0.96, 0.86], 0.86 + 0.26 * tint);
    gableRoof('thatch', p, w, d, wall, roof, straw, { over: 0.75, gableKey: 'daub', gableColor: wash });
    if (!detail) return;
    const doorAt = barn ? 0 : (tint - 0.5) * (w - 2.2);
    opening(p, doorAt, 0, barn ? 2.6 : 1.9, barn ? 2.4 : 0.95, d / 2 + 0.05, barn ? [0.3, 0.22, 0.16] : DARK);
    if (!barn && w > 5.4) opening(p, doorAt + (doorAt > 0 ? -1 : 1) * 2.1, 1.0, 1.7, 0.7, d / 2 + 0.05);
    // A smoke-blackened louvre on the ridge of some.
    if (!barn && hue > 0.55) block('plain', p, 0.7, 0.7, wall + roof - 0.25, wall + roof + 0.5, [0.34, 0.3, 0.26], { dv: 0 });
  }

  function townhouse(house) {
    const { x, z, w, d, turn, wall, roof, tint, hue, storeys, gable } = house;
    const ground = footing(x, z, w, d, turn);
    const p = frame(x, ground.high, z, turn);
    const first = 2.8;
    const jetty = 0.4;
    const stone = shadeOf([1.04, 0.98, 0.9], 0.9 + 0.16 * tint);
    const wash = shadeOf(WASHES[Math.floor(hue * WASHES.length) % WASHES.length], 0.9 + 0.14 * tint);
    // The ground floor in stone, the storeys over it in timber frame, stepping out over the street.
    walls(hue < 0.3 ? 'laterite' : 'stone', p, w, d, ground.low - ground.high - 0.4, first, stone, { bay: 4 });
    walls('daub', p, w, d + jetty, first, wall, wash, { rows: storeys - 1, dv: jetty / 2 });
    quad('plain', p(-w / 2, first, d / 2), p(w / 2, first, d / 2), p(w / 2, first, d / 2 + jetty), p(-w / 2, first, d / 2 + jetty), TIMBER); // the jetty's underside
    const tiles = shadeOf(TILES[Math.floor(tint * TILES.length) % TILES.length], 0.9 + 0.2 * hue);
    if (gable) {
      // A gable to the street: the ridge runs back from it. The frame is turned a quarter for the roof alone.
      const q = frame(x, ground.high, z, turn + Math.PI / 2);
      gableRoof('tiles', (u, y, v) => { const [px, py, pz] = q(u, y, v); const [fx, fz] = [Math.sin(turn), Math.cos(turn)]; return [px + fx * (jetty / 2), py, pz + fz * (jetty / 2)]; }, d + jetty, w, wall, roof * (w / d) * 1.5, tiles, { over: 0.35, gableKey: 'daub', gableColor: wash });
    } else {
      gableRoof('tiles', p, w, d + jetty, wall, roof, tiles, { over: 0.4, gableKey: 'daub', gableColor: wash, dv: jetty / 2 });
      // A stone chimney at one end of the ridge.
      if (detail && hue > 0.4) block('stone', p, 0.8, 0.8, wall + roof * 0.3, wall + roof + 0.9, [0.8, 0.76, 0.7], { dv: -d * 0.12 });
    }
    if (!detail) return;
    const doorAt = (tint - 0.5) * (w - 2);
    opening(p, doorAt, 0, 2.05, 1.0, d / 2 + 0.05, [0.3, 0.2, 0.14]);
    for (let s = 1; s < storeys; s += 1) {
      const y = first + (s - 1) * 2.7 + 0.9;
      for (const u of w > 7 ? [-w * 0.28, 0, w * 0.28] : [-w * 0.24, w * 0.24]) opening(p, u, y, y + 1.1, 0.8, d / 2 + jetty + 0.05, [0.24, 0.22, 0.26]);
    }
  }

  // The village's shrine of the one faith. About 11 m to the tip of its spire.
  function shrine({ x, z, turn }) {
    const under = [[-3.7, -3.7], [3.7, -3.7], [3.7, 3.7], [-3.7, 3.7], [0, 5], [0, 0]].map(([u, v]) => heightAt(x + u, z + v));
    const y0 = Math.max(...under);
    const foot = Math.min(-1.6, Math.min(...under) - y0 - 0.6); // its plinth goes down to the lowest ground under it (a pull tilts it)
    const p = frame(x, y0, z, turn);
    const stone = [1.02, 0.98, 0.9];
    block('laterite', p, 7.4, 7.4, foot, 0.5, [1, 0.96, 0.92], { bay: 3.7 });
    block('laterite', p, 6.2, 6.2, 0.5, 0.95, [1.05, 1, 0.95], { bay: 3.1 });
    for (let n = 0; n < 3; n += 1) block('stone', p, 2.2, 0.5, foot, 0.95 - (n + 1) * 0.24, stone, { dv: 3.1 + 0.25 + n * 0.5, bay: 2.2 }); // the steps
    walls('relief', p, 4.2, 4.2, 0.95, 2.1, stone, { bay: 2.1 });
    walls('stone', p, 4.2, 4.2, 2.1, 4.3, stone, { bay: 2.1 });
    opening(p, 0, 0.95, 3.2, 1.2, 2.1 + 0.05, [0.12, 0.1, 0.1]);
    // The two tiers of thatch: a low wide skirt, then the spire.
    const straw = [0.98, 0.94, 0.84];
    hipRoof('thatch', p, 3.5, 1.5, 4.0, 1.7, straw, 1);
    walls('daub', p, 2.6, 2.6, 5.6, 6.5, [1, 0.96, 0.86], { bay: 1.3 });
    hipRoof('thatch', p, 2.1, 0, 6.4, 3.5, shadeOf(straw, 1.06), 2);
    // The finial: a stone bud and the gilded disc.
    drum('stone', p, 0, 0, 0.24, 0.34, 9.5, 9.95, 6, stone);
    drum('stone', p, 0, 0, 0.34, 0.05, 9.95, 10.5, 6, stone);
    disc(p, 11.1, 0.62);
    drum('plain', p, 0, 0, 0.05, 0.05, 10.4, 10.6, 4, GOLD);
    if (!detail) return;
    // Two poles with long pennants by the steps.
    [-2.9, 2.9].forEach((u, n) => {
      drum('plain', p, u, 4.1, 0.07, 0.05, -1.2, 5.6, 4, TIMBER);
      const cloth = CLOTHS[(n * 2 + Math.floor(Math.abs(x)) % 3) % CLOTHS.length];
      tri(into('plain'), p(u, 5.5, 4.1), p(u, 3.3, 4.1), p(u + (n ? -1 : 1) * 0.9, 4.5, 4.1), cloth);
      tri(into('plain'), p(u, 5.5, 4.1), p(u + (n ? -1 : 1) * 0.9, 4.5, 4.1), p(u, 3.3, 4.1), shadeOf(cloth, 0.8));
    });
  }

  // The town's temple of the one faith: a walled court, a stepped platform, and five towers in a quincunx, the
  // middle one the tallest (about 21 m over the street) with the gilded disc at its tip.
  function temple({ x, z, turn }) {
    const under = [[0, 0], [-16, -16], [16, -16], [-16, 16], [16, 16], [0, -16], [0, 16], [-16, 0], [16, 0], [0, 12]].map(([u, v]) => heightAt(x + u, z + v));
    const y0 = Math.max(...under);
    const foot = Math.min(-2, Math.min(...under) - y0 - 0.6); // its walls and platform go down to the lowest ground under them
    const p = frame(x, y0, z, turn);
    const stone = [1, 0.97, 0.9];
    const laterite = [1.02, 0.98, 0.94];
    // The court's wall, with its gate at the front.
    const half = 15.5;
    for (const [u, v, w, d] of [[0, -half, 2 * half + 1, 1], [-half, 0, 1, 2 * half], [half, 0, 1, 2 * half], [-half / 2 - 1.7, half, half - 3.4, 1], [half / 2 + 1.7, half, half - 3.4, 1]]) {
      const q = (a, y, b) => p(a + u, y, b + v);
      block('laterite', q, w, d, foot, 2.4, laterite, { bay: 3.4 });
      block('stone', q, w + 0.3, d + 0.3, 2.4, 2.7, stone, { bay: 3.4 });
    }
    // The gate: two piers, a lintel, a pediment and a small tower over it.
    for (const side of [-1, 1]) block('stone', (a, y, b) => p(a + side * 2.5, y, b + half), 1.7, 2.2, foot, 4.4, stone, { bay: 1.7 });
    block('relief', (a, y, b) => p(a, y, b + half), 6.9, 2.4, 4.4, 5.3, stone, { bay: 3.45 });
    gableRoof('tiles', (a, y, b) => p(a, y, b + half), 6.9, 2.6, 5.3, 1.3, [0.96, 0.9, 0.8], { over: 0.3, gableKey: 'relief', gableColor: stone });
    tower(3.4, 0.8, 4, p(0, 6.0, half), stone);
    // The platform, in three steps, and the stair up its front.
    block('laterite', p, 21, 21, foot, 0.7, laterite, { bay: 3.5 });
    block('stone', p, 19.4, 19.4, 0.7, 1.3, stone, { bay: 3.2 });
    block('relief', p, 18, 18, 1.3, 2.3, stone, { bay: 3 });
    for (let n = 0; n < 5; n += 1) block('stone', p, 4.2, 0.6, foot, 2.3 - (n + 1) * 0.42, stone, { dv: 9 + 0.3 + n * 0.6, bay: 2.1 });
    for (const side of [-1, 1]) block('stone', (a, y, b) => p(a + side * 2.5, y, b + 10.7), 0.7, 3.4, foot, 2.6, stone, { bay: 1.7 });
    // The five towers.
    tower(19, 3.1, 7, p(0, 2.3, 0), stone);
    for (const [u, v] of [[-6.3, -6.3], [6.3, -6.3], [6.3, 6.3], [-6.3, 6.3]]) tower(10.5, 1.9, 5, p(u, 2.3, v), shadeOf(stone, 0.96));
    // A doorway in each face of the middle tower's foot, and the disc.
    for (let n = 0; n < 4; n += 1) {
      const q = frame(x, y0, z, turn + (n * Math.PI) / 2);
      block('relief', q, 2.8, 1.2, 2.3, 5.6, stone, { dv: 3.1, bay: 1.4 });
      opening(q, 0, 2.3, 4.8, 1.3, 3.76, [0.1, 0.08, 0.08]);
    }
    drum('plain', p, 0, 0, 0.07, 0.07, 21.2, 22.0, 4, GOLD);
    disc(p, 22.9, 1.1);
  }

  function well({ x, z, turn }) {
    const p = frame(x, heightAt(x, z), z, turn);
    drum('stone', p, 0, 0, 1.15, 1.15, -0.6, 0.85, 8, [1, 0.96, 0.9]);
    drum('plain', p, 0, 0, 0.95, 0.95, 0.84, 0.3, 8, [0.14, 0.14, 0.16]); // the shaft, dark
    for (let n = 0; n < 8; n += 1) {
      const [a0, a1] = [(n / 8) * Math.PI * 2, ((n + 1) / 8) * Math.PI * 2];
      tri(into('plain'), p(0, 0.3, 0), p(Math.cos(a1) * 0.95, 0.3, Math.sin(a1) * 0.95), p(Math.cos(a0) * 0.95, 0.3, Math.sin(a0) * 0.95), [0.08, 0.08, 0.1]);
    }
    if (!detail) return;
    for (const u of [-1.25, 1.25]) drum('plain', p, u, 0, 0.09, 0.09, 0, 2.5, 4, TIMBER);
    gableRoof('thatch', p, 3.3, 1.8, 2.4, 0.9, [1, 0.95, 0.84], { over: 0.2, gableKey: 'plain', gableColor: TIMBER });
  }

  function haystack({ x, z, turn, size }) {
    const p = frame(x, heightAt(x, z), z, turn);
    const straw = [1.08, 1.0, 0.82];
    drum('thatch', p, 0, 0, 1.5 * size, 1.7 * size, -0.3, 1.5 * size, 7, straw);
    drum('thatch', p, 0, 0, 1.7 * size, 0.05, 1.5 * size, 3.3 * size, 7, shadeOf(straw, 1.08), 2);
  }

  function fountain({ x, z, turn }) {
    const p = frame(x, heightAt(x, z), z, turn);
    const stone = [1, 0.97, 0.9];
    drum('stone', p, 0, 0, 2.5, 2.5, -0.6, 0.75, 8, stone);
    for (let n = 0; n < 8; n += 1) {
      const [a0, a1] = [(n / 8) * Math.PI * 2, ((n + 1) / 8) * Math.PI * 2];
      tri(into('plain'), p(0, 0.6, 0), p(Math.cos(a1) * 2.3, 0.6, Math.sin(a1) * 2.3), p(Math.cos(a0) * 2.3, 0.6, Math.sin(a0) * 2.3), [0.3, 0.5, 0.56]);
    }
    drum('stone', p, 0, 0, 0.5, 0.4, 0.6, 2.2, 6, stone);
    tower(1.9, 0.5, 3, p(0, 2.2, 0), stone);
  }

  function stall({ x, z, turn, hue = 0 }) {
    const p = frame(x, heightAt(x, z), z, turn);
    const cloth = CLOTHS[Math.floor(hue * CLOTHS.length) % CLOTHS.length];
    block('plain', p, 2.6, 1.1, 0, 0.95, [0.5, 0.38, 0.26]);
    if (detail) for (const [u, v] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) drum('plain', p, u, v, 0.06, 0.06, 0, v > 0 ? 2.0 : 2.5, 4, TIMBER);
    // A striped awning sloping to the front.
    for (let n = 0; n < 4; n += 1) {
      const [u0, u1] = [-1.6 + n * 0.8, -0.8 + n * 0.8];
      const tone = n % 2 ? [1.15, 1.1, 1.0] : cloth;
      quad('plain', p(u0, 2.0, 1.1), p(u1, 2.0, 1.1), p(u1, 2.5, -1.0), p(u0, 2.5, -1.0), tone);
      quad('plain', p(u1, 2.0, 1.1), p(u0, 2.0, 1.1), p(u0, 2.5, -1.0), p(u1, 2.5, -1.0), shadeOf(tone, 0.7));
    }
  }

  // A guardian lion, as the ones before a Khmer stair: blocks of stone on a plinth, sitting up, facing out.
  function lion({ x, z, turn }) {
    const p = frame(x, heightAt(x, z), z, turn);
    const stone = [0.98, 0.95, 0.88];
    block('stone', p, 1.3, 2.0, -0.5, 0.6, stone, { bay: 1.3 });
    block('stone', p, 0.8, 1.2, 0.6, 1.5, stone, { dv: -0.2, bay: 0.8 }); // the haunches
    block('stone', p, 0.7, 0.6, 0.6, 2.2, stone, { dv: 0.45, bay: 0.7 }); // the chest
    block('stone', p, 0.95, 0.85, 2.0, 2.9, shadeOf(stone, 1.05), { dv: 0.55, bay: 0.95 }); // the head and mane
  }

  // A standing stone with the writing that glows (the inscription material of the old temples).
  function stele({ x, z, turn }) {
    const p = frame(x, heightAt(x, z), z, turn);
    block('laterite', p, 1.7, 1.1, -0.5, 0.45, [1, 0.96, 0.92], { bay: 1.7 });
    block('stone', p, 1.25, 0.42, 0.45, 2.9, [1, 0.97, 0.9], { bay: 1.25 });
    quad('inscription', p(-0.5, 0.7, 0.23), p(0.5, 0.7, 0.23), p(0.5, 2.7, 0.23), p(-0.5, 2.7, 0.23), [1, 1, 1], 1, 1);
  }

  // A street: a ribbon on the ground, cut into short lengths that follow it. Earth in a village, cobbles in a town.
  function street({ x0, z0, x1, z1, width, paved }) {
    const alongX = z0 === z1;
    const length = alongX ? x1 - x0 : z1 - z0;
    const steps = Math.max(1, Math.round(length / 6));
    const half = width / 2;
    const data = into(paved ? 'cobble' : 'plain');
    for (let n = 0; n < steps; n += 1) {
      const [t0, t1] = [n / steps, (n + 1) / steps];
      const corners = alongX
        ? [[x0 + length * t0, z0 - half], [x0 + length * t0, z0 + half], [x0 + length * t1, z0 + half], [x0 + length * t1, z0 - half]]
        : [[x0 + half, z0 + length * t0], [x0 - half, z0 + length * t0], [x0 - half, z0 + length * t1], [x0 + half, z0 + length * t1]];
      // On the ground, wherever it is: on the sea's bed where a pull has drawn it under, and on the abyss's. (The
      // first build laid a drowned lane at the sea's level, so it lay on the water and hung over the abyss.)
      const ground = corners.map(([x, z]) => heightAt(x, z));
      const points = corners.map(([x, z], k) => [x, ground[k] + 0.09, z]);
      const uv = corners.map(([x, z]) => [x / 2.4, z / 2.4]);
      // The same ground has the same shade whichever street's ribbon lies on it, so a crossing shows no patch.
      const tone = paved ? [1, 1, 1] : shadeOf(EARTH, 0.94 + 0.1 * ((Math.floor(points[0][0] / 6) + Math.floor(points[0][2] / 6)) & 1));
      tri(data, points[0], points[1], points[2], tone, [uv[0], uv[1], uv[2]]);
      tri(data, points[0], points[2], points[3], tone, [uv[0], uv[2], uv[3]]);
    }
  }

  for (const piece of pieces.streets ?? []) street(piece);
  for (const house of pieces.houses ?? []) {
    if (house.style === 'townhouse') townhouse(house); else cottage(house);
  }
  const makers = { shrine, temple, well, haystack, fountain, stall, lion, stele };
  for (const feature of pieces.features ?? []) {
    if (!detail && ['stall', 'lion', 'stele'].includes(feature.kind)) continue;
    makers[feature.kind]?.(feature);
  }
  return out;
}
