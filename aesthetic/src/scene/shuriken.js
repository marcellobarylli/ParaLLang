// 2026-12-06 (the owner): the Ninja's shuriken. The Knight duels with the sword (sword.js); the Ninja holds a
// four-pointed throwing star in first person, throws it at the character it talks to, and dodges the character's blow.
// The 3D Word Pop's answers are shurikens too for the Ninja (sign.js, kind 'star').
//
// Hand-built in flat-shaded triangles, as the sword is (endless.js FIGURE_KIT), one mesh in the plain material (or
// `material`). The star lies in the xy plane, its middle at the origin, its flat faces towards ±z; its four points are
// on the diagonals. Each point is ground to a ridge along its spine, so its two facets catch the light differently, and
// the hub has a dark hole through it. Returns { group, mesh, radius, triangles }: `radius` from the middle to a tip.
import { Group, Mesh } from 'three';
import { FIGURE_KIT } from './endless.js';

const { bucket, tri: oneSide, geometryFrom } = FIGURE_KIT;
// Every face both ways, as the sword's: a thrown star turns every way.
const tri = (out, a, b, c, colour) => { oneSide(out, a, b, c, colour); oneSide(out, a, c, b, colour); };
const shade = (colour, by) => colour.map((v) => Math.min(1, v * by));

export const SHURIKEN = Object.freeze({
  radius: 0.11, // a real one is about 22 cm across
  inner: 0.34, // the notch between two points, a share of the radius
  hub: 0.3, // the ridges meet the hub here, a share of the radius
  hole: 0.12, // the hole through the hub, a share of the radius
  thick: 0.06, // the hub's thickness, a share of the radius
  points: 4,
  colours: Object.freeze({ steel: [0.66, 0.69, 0.74], edge: [0.92, 0.94, 0.97], dark: [0.2, 0.21, 0.24], hole: [0.07, 0.07, 0.08] }),
});

/**
 * The star's triangles into `out` (a FIGURE_KIT bucket): `radius` to a tip, its notches at `inner` · radius, the
 * ridges up to `hub` · radius, `thick` · radius through the middle. `z` moves all of it along z. Pure.
 */
export function shurikenInto(out, { radius = SHURIKEN.radius, inner = SHURIKEN.inner, hub = SHURIKEN.hub, hole = SHURIKEN.hole, thick = SHURIKEN.thick, points = SHURIKEN.points, z = 0, colours = SHURIKEN.colours } = {}) {
  const h = (thick * radius) / 2;
  const step = (Math.PI * 2) / points;
  const at = (angle, r, depth) => [Math.cos(angle) * r, Math.sin(angle) * r, z + depth];
  for (let k = 0; k < points; k += 1) {
    const a = Math.PI / 4 + k * step; // the points on the diagonals
    for (const face of [-1, 1]) {
      const lit = face > 0 ? 1 : 0.78;
      const tip = at(a, radius, 0);
      const left = at(a - step / 2, inner * radius, 0);
      const right = at(a + step / 2, inner * radius, 0);
      const base = at(a, hub * radius, face * h);
      // The point: two facets either side of its ridge, one brighter, the edge of each a lighter grind.
      tri(out, tip, left, base, shade(colours.steel, lit * 1.08));
      tri(out, tip, base, right, shade(colours.steel, lit * 0.84));
      // The hub between this point and the next.
      const next = at(a + step, hub * radius, face * h);
      tri(out, base, right, next, shade(colours.dark, lit * 1.4));
      // The hub's face, round the hole.
      const centre = at(a + step / 2, hole * radius, face * h * 1.05);
      tri(out, base, next, centre, shade(colours.steel, lit * 0.95));
      tri(out, base, centre, at(a - step / 2, hole * radius, face * h * 1.05), shade(colours.steel, lit * 0.95));
    }
  }
  // The hole: a dark octagon on each face, a hair proud of the hub so it never flickers.
  for (const face of [-1, 1]) {
    for (let k = 0; k < 8; k += 1) {
      const [t0, t1] = [(k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2];
      tri(out, [0, 0, z + face * h * 1.1], at(t0, hole * radius, face * h * 1.1), at(t1, hole * radius, face * h * 1.1), colours.hole);
    }
  }
  return out;
}

/** The shuriken, as above. `scale` sizes the whole of it (1 is a real one, 22 cm across). */
export function createShuriken(materials, { scale = 1, material = null } = {}) {
  const data = shurikenInto(bucket(), { radius: SHURIKEN.radius * scale });
  const mesh = new Mesh(geometryFrom(data), material ?? materials.plain);
  mesh.name = 'shuriken-mesh';
  const group = new Group();
  group.name = 'shuriken';
  group.add(mesh);
  return { group, mesh, radius: SHURIKEN.radius * scale, triangles: data.positions.length / 9 };
}
