// 2026-12-05 (the owner): the sword of the duels. The encounters are fought: the player holds one in first person and
// the character they talk to holds the same one. A one-handed arming sword: a steel blade of diamond section with a
// darker fuller down its middle, a brass crossguard with turned-down ends, a leather grip bound in three bands, and a
// brass pommel. 2026-12-12 (the owner): the blade is broader, and runes are inlaid in brass down its fuller on both
// faces, ᛈᚨᚱᛟᛚᚨ, "parola" (word) in the Elder Futhark: the player strikes with words. Hand-built in flat-shaded triangles, as the mannequins are (endless.js FIGURE_KIT), one mesh in the
// plain material (or `material`).
//
// The grip's middle is the group's origin, where the hand closes; the blade points up +y and its flat faces ±z, so the
// edges cut along ±x. Returns { group, length, reach, triangles }: `length` from the pommel's end to the tip, `reach`
// from the origin to the tip.
import { Group, Mesh } from 'three';
import { FIGURE_KIT } from './endless.js';

const { bucket, tri: oneSide, geometryFrom } = FIGURE_KIT;
// Every face both ways, as the mannequin's limbs are: the sword turns every way in a swing, and no winding need be right.
const tri = (out, a, b, c, colour) => { oneSide(out, a, b, c, colour); oneSide(out, a, c, b, colour); };

export const SWORD = Object.freeze({
  blade: Object.freeze({ from: 0.1, to: 0.86, tip: 0.98, width: 0.084, thick: 0.016, fuller: 0.5 }),
  guard: Object.freeze({ at: 0.085, span: 0.13, drop: 0.03, thick: 0.022 }),
  grip: Object.freeze({ from: -0.075, to: 0.075, radius: 0.017 }),
  pommel: Object.freeze({ at: -0.1, radius: 0.03 }),
  colours: Object.freeze({
    steel: [0.8, 0.83, 0.87], edge: [0.95, 0.96, 0.98], fuller: [0.55, 0.58, 0.63],
    rune: [1, 0.8, 0.38], brass: [0.82, 0.66, 0.34], brassDark: [0.6, 0.46, 0.22], leather: [0.34, 0.22, 0.15], band: [0.5, 0.36, 0.22],
  }),
});

const shade = (colour, by) => colour.map((v) => Math.min(1, v * by));

// The runes, each as straight strokes in a box one high, from x -0.5 to 0.5 (the Elder Futhark is all straight lines,
// made to be cut). A stroke is a run of points.
export const RUNES = Object.freeze({
  p: [[[-0.35, 0], [-0.35, 1]], [[-0.35, 1], [0.08, 0.74], [0.4, 0.94]], [[-0.35, 0], [0.08, 0.26], [0.4, 0.06]]], // ᛈ
  a: [[[-0.3, 0], [-0.3, 1]], [[-0.3, 1], [0.35, 0.68]], [[-0.3, 0.7], [0.35, 0.38]]], // ᚨ
  r: [[[-0.3, 0], [-0.3, 1]], [[-0.3, 1], [0.3, 0.78], [-0.3, 0.52]], [[-0.3, 0.52], [0.35, 0]]], // ᚱ
  o: [[[0, 1], [0.36, 0.64], [-0.36, 0]], [[0, 1], [-0.36, 0.64], [0.36, 0]]], // ᛟ
  l: [[[-0.25, 0], [-0.25, 1]], [[-0.25, 1], [0.3, 0.66]]], // ᛚ
});
export const INSCRIPTION = Object.freeze({ text: 'parola', from: 0.16, height: 0.056, width: 0.04, gap: 0.016, stroke: 0.0058 });

// The inscription on one face (`face` ±1), its strokes as thin quads lying just over the fuller, read from the tip
// down; on the far face mirrored, so that it reads rightly from that side too.
function inscribe(out, face, z, colour) {
  const { text, from, height, width, gap, stroke } = INSCRIPTION;
  const top = from + text.length * height + (text.length - 1) * gap;
  [...text].forEach((letter, index) => {
    const base = top - (index + 1) * height - index * gap;
    for (const line of RUNES[letter]) {
      for (let k = 1; k < line.length; k += 1) {
        const [ax, ay] = [line[k - 1][0] * width * face, base + line[k - 1][1] * height];
        const [bx, by] = [line[k][0] * width * face, base + line[k][1] * height];
        const length = Math.hypot(bx - ax, by - ay);
        // Across the stroke, half its width; along it, out by the same at each end, so the joints close.
        const [ux, uy] = [(bx - ax) / length * stroke / 2, (by - ay) / length * stroke / 2];
        const [nx, ny] = [-uy, ux];
        const a = [ax - ux + nx, ay - uy + ny, z];
        const b = [ax - ux - nx, ay - uy - ny, z];
        const c = [bx + ux - nx, by + uy - ny, z];
        const d = [bx + ux + nx, by + uy + ny, z];
        tri(out, a, b, c, colour);
        tri(out, a, c, d, colour);
      }
    }
  });
}

// A box from `a` to `b` (opposite corners), every face lit a little differently so it reads without a texture.
function box(out, [x0, y0, z0], [x1, y1, z1], colour) {
  const v = (x, y, z) => [x, y, z];
  const faces = [
    [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), 1],
    [v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), 0.8],
    [v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0), 1.12],
    [v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), 0.62],
    [v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), 0.9],
    [v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0), 0.72],
  ];
  for (const [a, b, c, d, by] of faces) {
    tri(out, a, b, c, shade(colour, by));
    tri(out, a, c, d, shade(colour, by));
  }
}

// A ring of `sides` quads round the y axis from y0 (radius r0) to y1 (radius r1).
function drum(out, y0, y1, r0, r1, sides, colour) {
  for (let k = 0; k < sides; k += 1) {
    const [t0, t1] = [(k / sides) * Math.PI * 2, ((k + 1) / sides) * Math.PI * 2];
    const p = (t, y, r) => [Math.cos(t) * r, y, Math.sin(t) * r];
    const by = 0.75 + 0.35 * Math.abs(Math.cos((t0 + t1) / 2));
    tri(out, p(t0, y0, r0), p(t1, y1, r1), p(t1, y0, r0), shade(colour, by));
    tri(out, p(t0, y0, r0), p(t0, y1, r1), p(t1, y1, r1), shade(colour, by));
  }
}

/** The sword, as above. `scale` sizes the whole of it (1 is a real one-handed sword, about 1.08 m). */
export function createSword(materials, { scale = 1, material = null } = {}) {
  const { blade, guard, grip, pommel, colours } = SWORD;
  const data = bucket();
  // The blade: a diamond in section (an edge at ±x, the ridge at ±z), tapering to the tip. Each half of each face is
  // split along the fuller, which is darker, so the blade catches the light in stripes.
  const w = blade.width / 2;
  const h = blade.thick / 2;
  const f = w * blade.fuller; // the fuller's half width
  const rows = [[blade.from, w], [blade.to, w * 0.82], [blade.tip, 0]];
  for (let n = 1; n < rows.length; n += 1) {
    const [[y0, w0], [y1, w1]] = [rows[n - 1], rows[n]];
    const [f0, f1] = [Math.min(f, w0 * 0.5), Math.min(f, w1 * 0.5)];
    for (const side of [-1, 1]) {
      for (const face of [-1, 1]) {
        // From the edge (x = side·w, z = 0) to the fuller's edge (x = side·f, z = face·h), and the fuller to the ridge.
        const edge0 = [side * w0, y0, 0];
        const edge1 = [side * w1, y1, 0];
        const ful0 = [side * f0, y0, face * h * 0.85];
        const ful1 = [side * f1, y1, face * h * 0.85];
        const ridge0 = [0, y0, face * h * 0.7];
        const ridge1 = [0, y1, face * h * 0.7];
        const lit = face > 0 ? 1 : 0.82;
        const put = (a, b, c, colour) => tri(data, a, b, c, colour);
        put(edge0, edge1, ful1, shade(n === 2 ? colours.edge : colours.steel, lit));
        put(edge0, ful1, ful0, shade(colours.steel, lit * 0.95));
        put(ful0, ful1, ridge1, shade(colours.fuller, lit));
        put(ful0, ridge1, ridge0, shade(colours.fuller, lit * 0.92));
      }
    }
  }
  // The runes, on both faces, just proud of the fuller's edges (its highest point).
  for (const face of [-1, 1]) inscribe(data, face, face * (h * 0.85 + 0.0005), shade(colours.rune, face > 0 ? 1 : 0.85));
  // The ricasso: a short square shoulder between the guard and the blade.
  box(data, [-w * 0.9, guard.at + guard.thick / 2, -h], [w * 0.9, blade.from, h], colours.steel);
  // The crossguard: a bar across, its ends turned down towards the hand.
  const g = guard.thick / 2;
  box(data, [-guard.span, guard.at - g, -g], [guard.span, guard.at + g, g], colours.brass);
  for (const side of [-1, 1]) {
    const x = side * guard.span;
    const [xa, xb] = side > 0 ? [x - g * 2, x] : [x, x + g * 2];
    box(data, [xa, guard.at - g - guard.drop, -g * 0.9], [xb, guard.at - g, g * 0.9], colours.brassDark);
  }
  // The grip: leather, bound in three bands.
  drum(data, grip.from, grip.to, grip.radius, grip.radius * 0.92, 6, colours.leather);
  for (const y of [-0.045, 0, 0.045]) drum(data, y - 0.006, y + 0.006, grip.radius * 1.12, grip.radius * 1.12, 6, colours.band);
  // The pommel: a brass knob, a short cone to the grip and a cap.
  drum(data, pommel.at - pommel.radius * 0.6, pommel.at, pommel.radius * 0.6, pommel.radius, 8, colours.brassDark);
  drum(data, pommel.at, grip.from, pommel.radius, grip.radius, 8, colours.brass);
  for (let k = 0; k < 8; k += 1) {
    const [t0, t1] = [(k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2];
    const y = pommel.at - pommel.radius * 0.6;
    const r = pommel.radius * 0.6;
    tri(data, [0, y - 0.008, 0], [Math.cos(t0) * r, y, Math.sin(t0) * r], [Math.cos(t1) * r, y, Math.sin(t1) * r], shade(colours.brassDark, 0.8));
  }
  if (scale !== 1) for (let k = 0; k < data.positions.length; k += 1) data.positions[k] *= scale;
  const mesh = new Mesh(geometryFrom(data), material ?? materials.plain);
  mesh.name = 'sword-mesh';
  const group = new Group();
  group.name = 'sword';
  group.add(mesh);
  const bottom = pommel.at - pommel.radius * 0.6 - 0.008;
  return { group, mesh, length: (blade.tip - bottom) * scale, reach: blade.tip * scale, triangles: data.positions.length / 9 };
}
