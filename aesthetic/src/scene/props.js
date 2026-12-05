// The owner (2026-12-05): the things a road character stands beside, so that what the conversation says is there is
// there. An audit of 100 opening conversations (docs/playtests/2026-12-05-scene-props/) found the characters setting
// their scenes at tables, benches, stalls, fires and the like on sites that showed none of them. The server picks one
// prop for each site (server/src/road/props.js) and tells the model it is the only made thing there; the client stands
// it beside the character.
//
// A prop is built on the group's origin, the character's feet, beside the character: the character faces +x and the
// prop stands on its left (-z), a little behind, so the camera that looks at the character sees both. Its right (+z) is
// the sword hand of the duels (client/src/scene/duel.js), so a lunge does not cut through the prop. The builders below
// lay each prop out on +z and createProp mirrors it across the character's facing. One mesh in the plain material,
// flat-shaded and vertex-coloured like the mannequins, a few hundred triangles at most.
import { Group, Mesh } from 'three';
import { FIGURE_KIT } from './endless.js';

const { bucket, tri, ball, cone, limb, geometryFrom } = FIGURE_KIT;

// Muted colours, as the wardrobe's.
const C = Object.freeze({
  wood: [0.6, 0.46, 0.34], woodDark: [0.44, 0.33, 0.25], woodPale: [0.74, 0.62, 0.48], iron: [0.3, 0.3, 0.32],
  stone: [0.62, 0.6, 0.56], stoneDark: [0.48, 0.47, 0.45], cloth: [0.84, 0.66, 0.6], clothStripe: [0.92, 0.9, 0.84],
  canvas: [0.86, 0.82, 0.7], cream: [0.94, 0.92, 0.86], glass: [1.25, 1.1, 0.75], flame: [1.7, 1.05, 0.45], ember: [1.4, 0.6, 0.3],
  apple: [0.78, 0.38, 0.34], pear: [0.72, 0.72, 0.42], cabbage: [0.56, 0.68, 0.46], straw: [0.86, 0.78, 0.58], sack: [0.78, 0.7, 0.54],
  water: [0.36, 0.46, 0.54], roof: [0.6, 0.42, 0.36], paper: [0.95, 0.93, 0.86], blue: [0.56, 0.64, 0.74],
});

// A quad, wound to face away from `inside` (a point within the solid).
function quad(out, a, b, c, d, colour, inside) {
  const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const mid = [(a[0] + c[0]) / 2 - inside[0], (a[1] + c[1]) / 2 - inside[1], (a[2] + c[2]) / 2 - inside[2]];
  if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] >= 0) { tri(out, a, b, c, colour); tri(out, a, c, d, colour); }
  else { tri(out, a, c, b, colour); tri(out, a, d, c, colour); }
}

// A box: its centre in x and z, its foot y0, its width (x), height and depth (z), turned `turn` about the upright.
// `bottom` false leaves the underside off (a box on the ground never shows it).
function box(out, colour, cx, y0, cz, w, h, d, { turn = 0, bottom = false, shade = true } = {}) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (x, y, z) => [cx + x * c - z * s, y0 + y, cz + x * s + z * c];
  const [hw, hd] = [w / 2, d / 2];
  const p = [at(-hw, 0, -hd), at(hw, 0, -hd), at(hw, 0, hd), at(-hw, 0, hd), at(-hw, h, -hd), at(hw, h, -hd), at(hw, h, hd), at(-hw, h, hd)];
  const inside = [cx, y0 + h / 2, cz];
  const dim = (k) => (shade ? colour.map((v) => v * k) : colour);
  quad(out, p[4], p[5], p[6], p[7], colour, inside); // top
  quad(out, p[0], p[1], p[5], p[4], dim(0.86), inside);
  quad(out, p[1], p[2], p[6], p[5], dim(0.78), inside);
  quad(out, p[2], p[3], p[7], p[6], dim(0.9), inside);
  quad(out, p[3], p[0], p[4], p[7], dim(0.82), inside);
  if (bottom) quad(out, p[0], p[1], p[2], p[3], dim(0.6), inside);
}

// A post or a leg: a thin upright limb from the ground.
const post = (out, colour, x, z, h, r = 0.035, y0 = 0, sides = 5) => limb(out, [x, y0, z], [x, y0 + h, z], r, r, sides, colour);

// A ring of ground under the prop, as under the figures, so it stands on something.
function groundRing(out, x, z, r) {
  for (let k = 0; k < 6; k += 1) {
    const [a0, a1] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
    tri(out, [x, 0.004, z], [x + Math.cos(a1) * r, 0.004, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, 0.004, z + Math.sin(a0) * r], [0.5, 0.42, 0.3]);
  }
}

// A wooden bench with a back, running across the camera's view on the character's left, its seat facing the camera.
function bench(out) {
  const [x, z] = [0.05, 1.25];
  box(out, C.wood, x, 0.42, z, 0.4, 0.05, 1.4);
  for (const dx of [-0.15, 0.15]) for (const dz of [-0.6, 0.6]) post(out, C.woodDark, x + dx, z + dz, 0.42, 0.03, 0, 4);
  box(out, C.wood, x - 0.2, 0.62, z, 0.04, 0.24, 1.4); // the back
  for (const dz of [-0.6, 0.6]) post(out, C.woodDark, x - 0.2, z + dz, 0.86, 0.028, 0, 4);
}

// A small round table with two chairs and two cups, as at a café.
function table(out) {
  const [x, z] = [0.15, 1.2];
  limb(out, [x, 0.72, z], [x, 0.75, z], 0.4, 0.4, 10, C.cream); // the top's edge
  cone(out, x, 0.75, z, 0.4, 0.002, 10, C.cream); // and its face
  post(out, C.iron, x, z, 0.72, 0.03);
  limb(out, [x, 0, z], [x, 0.03, z], 0.22, 0.2, 8, C.iron); // the foot
  for (const [dx, dz] of [[0.12, -0.08], [-0.12, 0.1]]) {
    limb(out, [x + dx, 0.75, z + dz], [x + dx, 0.83, z + dz], 0.035, 0.04, 6, C.paper); // a cup
    limb(out, [x + dx, 0.75, z + dz], [x + dx, 0.756, z + dz], 0.07, 0.07, 6, C.paper); // its saucer
  }
  // The chairs either side across the camera's view, their backs away from the table.
  for (const [cx, cz, turn] of [[x, z - 0.64, -Math.PI / 2], [x, z + 0.64, Math.PI / 2]]) chair(out, cx, cz, turn);
}

function chair(out, x, z, turn) {
  box(out, C.woodPale, x, 0.44, z, 0.4, 0.04, 0.4, { turn });
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) post(out, C.woodDark, x + dx * c - dz * s, z + dx * s + dz * c, 0.44, 0.02, 0, 4);
  // The back, on the side away from the table.
  const [bx, bz] = [x + 0.19 * c, z + 0.19 * s];
  box(out, C.woodPale, bx, 0.48, bz, 0.04, 0.42, 0.4, { turn });
}

// A market stall: a counter under a striped awning on four posts, with crates of fruit and vegetables.
function stall(out) {
  const [x, z] = [0.1, 1.1];
  box(out, C.wood, x, 0, z, 1.5, 0.85, 0.6);
  box(out, C.woodPale, x, 0.85, z, 1.6, 0.04, 0.7);
  for (const dx of [-0.78, 0.78]) for (const dz of [-0.33, 0.33]) post(out, C.woodDark, x + dx, z + dz, 2.05, 0.03);
  // The awning in stripes, sloping down towards the front (-z, the character's side).
  for (let k = 0; k < 6; k += 1) {
    const [x0, x1] = [x - 0.85 + (k * 1.7) / 6, x - 0.85 + ((k + 1) * 1.7) / 6];
    const colour = k % 2 ? C.clothStripe : C.cloth;
    tri(out, [x0, 2.12, z + 0.42], [x1, 2.12, z + 0.42], [x1, 1.92, z - 0.5], colour);
    tri(out, [x0, 2.12, z + 0.42], [x1, 1.92, z - 0.5], [x0, 1.92, z - 0.5], colour);
    tri(out, [x0, 2.12, z + 0.42], [x1, 1.92, z - 0.5], [x1, 2.12, z + 0.42], colour.map((v) => v * 0.8));
    tri(out, [x0, 2.12, z + 0.42], [x0, 1.92, z - 0.5], [x1, 1.92, z - 0.5], colour.map((v) => v * 0.8));
  }
  // Three crates on the counter, each heaped with its produce.
  [[-0.5, C.apple], [0, C.pear], [0.5, C.cabbage]].forEach(([dx, fruit]) => {
    box(out, C.woodPale, x + dx, 0.89, z - 0.05, 0.42, 0.14, 0.34);
    for (const [fx, fz] of [[-0.1, -0.06], [0.1, -0.06], [0, 0.07], [-0.1, 0.08], [0.1, 0.08]]) ball(out, x + dx + fx, 1.05, z - 0.05 + fz, 0.07, 0.12, fruit, fx * 3);
  });
}

// A handcart with two wheels, sacks and a basket in its bed.
function cart(out) {
  const [x, z] = [-0.1, 1.05];
  box(out, C.wood, x, 0.45, z, 1.3, 0.06, 0.75); // the bed
  for (const dz of [-0.36, 0.36]) box(out, C.woodPale, x, 0.51, z + dz, 1.3, 0.24, 0.04); // its sides
  box(out, C.woodPale, x - 0.63, 0.51, z, 0.04, 0.24, 0.75);
  for (const dz of [-0.45, 0.45]) {
    limb(out, [x + 0.1, 0.35, z + dz - 0.03], [x + 0.1, 0.35, z + dz + 0.03], 0.35, 0.35, 10, C.woodDark); // a wheel
    limb(out, [x + 0.1, 0.35, z + dz - 0.04], [x + 0.1, 0.35, z + dz + 0.04], 0.06, 0.06, 6, C.iron); // its hub
  }
  for (const dz of [-0.28, 0.28]) limb(out, [x + 0.65, 0.5, z + dz], [x + 1.3, 0.8, z + dz], 0.025, 0.025, 4, C.woodDark); // the shafts
  post(out, C.woodDark, x - 0.55, z, 0.45, 0.03, 0, 4); // the prop at the back
  ball(out, x - 0.3, 0.6, z - 0.12, 0.2, 0.36, C.sack, 0.3);
  ball(out, x - 0.25, 0.6, z + 0.16, 0.18, 0.32, C.sack, 1.1);
  limb(out, [x + 0.25, 0.51, z], [x + 0.25, 0.76, z], 0.17, 0.2, 8, C.straw); // a basket
  for (const [fx, fz] of [[0, 0], [0.08, 0.06], [-0.07, 0.05]]) ball(out, x + 0.25 + fx, 0.8, z + fz, 0.06, 0.1, C.apple, fx * 5);
}

// A signpost: a post with three arms pointing different ways.
function signpost(out) {
  const [x, z] = [-0.05, 1.0];
  post(out, C.woodDark, x, z, 2.1, 0.05, 0, 6);
  [[1.85, 0.4], [1.62, 2.4], [1.4, -1.2]].forEach(([y, turn]) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    box(out, C.woodPale, x + 0.3 * c, y, z + 0.3 * s, 0.62, 0.13, 0.03, { turn });
    tri(out, [x + 0.64 * c - 0.0 * s, y, z + 0.64 * s], [x + 0.61 * c + 0.015 * s, y + 0.13, z + 0.61 * s - 0.015 * c], [x + 0.72 * c, y + 0.065, z + 0.72 * s], C.woodPale);
  });
  groundRing(out, x, z, 0.25);
}

// A lamp post with a lit lantern.
function lantern(out) {
  const [x, z] = [-0.1, 0.8];
  limb(out, [x, 0, z], [x, 0.12, z], 0.12, 0.1, 6, C.stoneDark);
  post(out, C.iron, x, z, 2.2, 0.035, 0.1, 6);
  limb(out, [x, 2.2, z], [x + 0.32, 2.2, z], 0.02, 0.02, 4, C.iron); // the arm
  post(out, C.iron, x + 0.32, z, 0.12, 0.01, 2.08, 4);
  limb(out, [x + 0.32, 1.86, z], [x + 0.32, 2.06, z], 0.07, 0.09, 6, C.glass); // the lantern's glass, lit
  cone(out, x + 0.32, 2.06, z, 0.12, 0.08, 6, C.iron);
  limb(out, [x + 0.32, 1.83, z], [x + 0.32, 1.86, z], 0.08, 0.08, 6, C.iron);
}

// A small fire in a ring of stones, with a log to sit on beside it.
function fire(out) {
  const [x, z] = [0.35, 1.0];
  for (let k = 0; k < 9; k += 1) { const a = (k / 9) * Math.PI * 2; ball(out, x + Math.cos(a) * 0.38, 0.06, z + Math.sin(a) * 0.38, 0.09, 0.14, k % 2 ? C.stone : C.stoneDark, a); }
  for (const turn of [0.3, 1.9, -1.2]) limb(out, [x - Math.cos(turn) * 0.24, 0.05, z - Math.sin(turn) * 0.24], [x + Math.cos(turn) * 0.24, 0.12, z + Math.sin(turn) * 0.24], 0.045, 0.04, 5, C.woodDark);
  cone(out, x, 0.08, z, 0.2, 0.42, 5, C.flame, 0.2);
  cone(out, x + 0.06, 0.08, z - 0.05, 0.12, 0.28, 4, C.ember, 1.1);
  limb(out, [x - 0.9, 0.2, z + 0.25], [x - 0.15, 0.2, z + 0.55], 0.17, 0.16, 7, C.wood); // the log
}

// A stone well with a little roof and a bucket.
function well(out) {
  const [x, z] = [0.0, 1.1];
  for (let k = 0; k < 8; k += 1) {
    const mid = ((k + 0.5) / 8) * Math.PI * 2;
    box(out, k % 2 ? C.stone : C.stoneDark, x + Math.cos(mid) * 0.5, 0, z + Math.sin(mid) * 0.5, 0.42, 0.72, 0.16, { turn: mid + Math.PI / 2 });
  }
  cone(out, x, 0.5, z, 0.44, 0.002, 8, C.water); // the water
  // The posts, the windlass and the roof run across the camera's view (along z), so the roof shows its slope.
  for (const dz of [-0.52, 0.52]) post(out, C.woodDark, x, z + dz, 1.35, 0.04, 0.6, 4);
  limb(out, [x, 1.45, z - 0.55], [x, 1.45, z + 0.55], 0.04, 0.04, 5, C.wood); // the windlass
  post(out, C.iron, x, z, 0.4, 0.008, 1.05, 3); // the rope
  limb(out, [x, 0.88, z], [x, 1.05, z], 0.08, 0.1, 6, C.woodPale); // the bucket
  const [ridge, eave] = [1.92, 1.57];
  for (const side of [-1, 1]) {
    const [r0, r1, e0, e1] = [[x, ridge, z - 0.7], [x, ridge, z + 0.7], [x + side * 0.62, eave, z - 0.7], [x + side * 0.62, eave, z + 0.7]];
    tri(out, r0, r1, e1, C.roof);
    tri(out, r0, e1, e0, C.roof);
    tri(out, r0, e1, r1, C.roof.map((v) => v * 0.7));
    tri(out, r0, e0, e1, C.roof.map((v) => v * 0.7));
  }
}

// Crates and a barrel, stacked as goods waiting to be moved.
function crates(out) {
  const [x, z] = [-0.1, 0.95];
  box(out, C.woodPale, x - 0.25, 0, z, 0.55, 0.5, 0.5, { turn: 0.1 });
  box(out, C.wood, x + 0.35, 0, z + 0.05, 0.5, 0.45, 0.5, { turn: -0.15 });
  box(out, C.woodPale, x - 0.15, 0.5, z + 0.02, 0.45, 0.4, 0.45, { turn: 0.35 });
  limb(out, [x + 0.25, 0, z + 0.6], [x + 0.25, 0.42, z + 0.6], 0.25, 0.29, 8, C.woodDark); // a barrel
  limb(out, [x + 0.25, 0.42, z + 0.6], [x + 0.25, 0.84, z + 0.6], 0.29, 0.25, 8, C.woodDark);
  limb(out, [x + 0.25, 0.4, z + 0.6], [x + 0.25, 0.46, z + 0.6], 0.3, 0.3, 8, C.iron);
}

// A stretch of fence with a gate, running across the camera's view just behind the character's left.
function fence(out) {
  const x = -0.35;
  for (const z of [0.45, 1.25, 2.05, 2.85]) post(out, C.woodDark, x, z, 1.15, 0.05, 0, 5);
  for (const y of [0.45, 0.9]) {
    box(out, C.wood, x, y, 0.85, 0.04, 0.08, 0.8);
    box(out, C.wood, x, y, 2.45, 0.04, 0.08, 0.8);
  }
  // The gate between the middle posts, ajar.
  for (const y of [0.3, 0.85]) box(out, C.woodPale, x + 0.12, y, 1.65, 0.04, 0.08, 0.72, { turn: 0.32 });
  box(out, C.woodPale, x + 0.12, 0.3, 1.65, 0.04, 0.63, 0.08, { turn: 0.32 });
}

// Mirrors a built prop from +z to -z: z and the normals' z change sign, and each triangle's second and third corners
// swap, so its front still faces out.
function toLeft(data) {
  const sizes = { positions: 3, normals: 3, uvs: 2, colors: 3 };
  for (const [key, size] of Object.entries(sizes)) {
    const array = data[key];
    if (key === 'positions' || key === 'normals') for (let k = 2; k < array.length; k += 3) array[k] = -array[k];
    for (let start = 0; start < array.length; start += size * 3) {
      for (let n = 0; n < size; n += 1) {
        const [b, c] = [start + size + n, start + 2 * size + n];
        [array[b], array[c]] = [array[c], array[b]];
      }
    }
  }
}

/** The props, by the id the server names (server/src/road/props.js), each with how to build it. */
export const PROPS = Object.freeze({ bench, table, stall, cart, signpost, lantern, fire, well, crates, fence });

/**
 * The prop `id` beside a character standing on the group's origin and facing +x, in the plain material. Returns
 * { id, group, triangles }, or null for an id PROPS does not know.
 */
export function createProp(materials, id) {
  const build = Object.hasOwn(PROPS, id) ? PROPS[id] : null;
  if (!build) return null;
  const data = bucket();
  build(data);
  toLeft(data);
  const group = new Group();
  group.name = `prop:${id}`;
  group.add(new Mesh(geometryFrom(data), materials.plain));
  return { id, group, triangles: data.positions.length / 9 };
}
