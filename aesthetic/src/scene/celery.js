// Celery Man's figure (round 253's special character; the figure after the owner's word, 2026-12-01): a man in a
// silver suit with dark brown hair, human-like and not blocky. Unlike the stand-in and the followers (flat-shaded
// prisms), he is built of smooth surfaces: a torso turned on a lathe, tapered limbs with round joints, an oval head
// with a jaw, nose, ears, eyes and brows, and hair combed into a shape that looks saved rather than grown. The suit's
// silver is baked into the vertex colours from each normal (the sky reflected bright on what faces up, the ground
// dark on what faces down, a band of highlight), so it reads as metal under the PS1 material's plain lighting.
// He stands on the group's origin and faces +x, as the stand-in does. One mesh, in the plain material.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Euler, Group, LatheGeometry, Matrix4, Mesh, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CELERY = Object.freeze({
  height: 1.84, // to the top of his hair
  focus: 1.66, // his eyes
  colours: Object.freeze({
    silver: [0.8, 0.82, 0.87],
    shirt: [0.95, 0.95, 0.93],
    tie: [0.2, 0.22, 0.28],
    shoe: [0.09, 0.08, 0.08],
    skin: [0.93, 0.74, 0.62],
    hair: [0.27, 0.17, 0.1], // dark brown
    eye: [0.12, 0.09, 0.07],
    white: [0.97, 0.96, 0.94],
    lips: [0.72, 0.45, 0.42],
  }),
});

const UP = new Vector3(0, 1, 0);

// The colour of a point of the suit with normal n: silver, brighter where it faces the sky, darker under, and a band
// of highlight where it faces up and towards whoever is in front of him.
const shine = new Vector3(0.55, 0.75, 0.2).normalize();
const front = new Vector3(1, 0.1, -0.3).normalize();
function silverAt(n, base) {
  const sky = 0.48 + 0.52 * n.y;
  const glint = Math.pow(Math.max(0, n.dot(shine)), 4) * 0.75 + Math.pow(Math.max(0, n.dot(front)), 10) * 0.35;
  return base.map((v) => Math.min(1, v * sky + glint));
}

// Gives a geometry its vertex colours: one colour, or the silver's from each normal. Every part is indexed, so the
// parts merge.
function paint(geometry, colour, { metal = false } = {}) {
  const { normal, position } = geometry.attributes;
  const colours = new Float32Array(position.count * 3);
  const n = new Vector3();
  for (let k = 0; k < position.count; k += 1) {
    const c = metal ? silverAt(n.fromBufferAttribute(normal, k).normalize(), colour) : colour;
    colours.set(c, k * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colours, 3));
  return geometry;
}

// An ellipsoid: a sphere of radii (rx, ry, rz) at (x, y, z), turned by `turn` ([x, y, z] Euler angles).
function ellipsoid(parts, [x, y, z], [rx, ry, rz], colour, { metal = false, turn = [0, 0, 0], w = 16, h = 12, arc } = {}) {
  const g = arc ? new SphereGeometry(1, w, h, 0, Math.PI * 2, 0, arc) : new SphereGeometry(1, w, h);
  g.applyMatrix4(new Matrix4().makeScale(rx, ry, rz));
  g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...turn)));
  g.translate(x, y, z);
  parts.push(paint(g, colour, { metal }));
}

// A tapered limb from a to b, ra across at a and rb at b, open at both ends (a joint covers each), with a round
// joint at `a` if `joint` is set.
function limb(parts, a, b, ra, rb, colour, { metal = false, sides = 12, joint = false } = {}) {
  const [va, vb] = [new Vector3(...a), new Vector3(...b)];
  const axis = vb.clone().sub(va);
  const length = axis.length();
  const g = new CylinderGeometry(rb, ra, length, sides, 3, true);
  const q = new Quaternion().setFromUnitVectors(UP, axis.normalize());
  g.applyMatrix4(new Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new Vector3(1, 1, 1)));
  parts.push(paint(g, colour, { metal }));
  if (joint) ellipsoid(parts, a, [ra, ra, ra], colour, { metal, w: sides, h: 8 });
}

// A lathe of a profile ([[radius, y], ...] from the bottom up), squashed front to back by `depth`.
function lathe(parts, profile, colour, { metal = false, depth = 1, width = 1, sides = 18, x = 0 } = {}) {
  const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides);
  g.applyMatrix4(new Matrix4().makeScale(depth, 1, width));
  g.translate(x, 0, 0);
  parts.push(paint(g, colour, { metal }));
}

// A flat panel on his front: a fan of triangles through `points` ([x, y, z]) round its first point, each wound to
// face +x.
function panel(parts, points, colour) {
  const positions = [];
  for (let k = 1; k < points.length - 1; k += 1) {
    const [a, b, d] = [points[0], points[k], points[k + 1]];
    // The x of the triangle's normal: wound so that it faces +x, whichever way the points go round.
    const nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]);
    positions.push(...a, ...(nx >= 0 ? [...b, ...d] : [...d, ...b]));
  }
  const count = positions.length / 3;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3).map((_, k) => (k % 3 === 0 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setIndex([...Array(count).keys()]); // indexed, as the other parts are, so they merge
  parts.push(paint(geometry, colour));
}

/**
 * Celery Man's figure: about 1.83 m to the top of his hair, in a silver suit (jacket, trousers, white shirt, a dark
 * tie), black shoes, dark brown hair. His right hand is held out a little, palm up, as though presenting a feature.
 * Returns { group, focus, height, triangles }.
 */
export function createCeleryMan(materials) {
  const c = CELERY.colours;
  const parts = [];
  const metal = { metal: true };
  // The shoes and the trouser legs, the knees a little bent.
  for (const side of [-1, 1]) {
    const z = side * 0.105;
    ellipsoid(parts, [0.06, 0.045, z], [0.135, 0.05, 0.055], c.shoe, { w: 14, h: 8 });
    limb(parts, [0.0, 0.08, z], [0.015, 0.5, z * 1.02], 0.058, 0.07, c.silver, metal); // the shin, a trouser cuff wide
    limb(parts, [0.015, 0.5, z * 1.02], [-0.005, 0.95, z * 1.05], 0.07, 0.092, c.silver, { ...metal, joint: true }); // the thigh
  }
  // The hips and the jacket: one lathe from the seat, in at the waist, out over the chest, in at the shoulders.
  lathe(parts, [[0.0, 0.84], [0.16, 0.845], [0.2, 0.9], [0.205, 0.98], [0.185, 1.08], [0.175, 1.16], [0.195, 1.28], [0.215, 1.38], [0.215, 1.44], [0.16, 1.49], [0.07, 1.52], [0.0, 1.525]],
    c.silver, { ...metal, depth: 0.62, sides: 20 });
  // The jacket's hem, flared a little over the trousers.
  lathe(parts, [[0.196, 0.875], [0.214, 0.885], [0.216, 0.93], [0.205, 0.99]], c.silver, { ...metal, depth: 0.64, sides: 20 });
  // The shirt and tie in the V of the lapels, and the lapels' edge a darker silver.
  const front = (y, z) => [0.6 * 0.215 * Math.sqrt(Math.max(0, 1 - (z / 0.215) ** 2)) + 0.01, y, z];
  panel(parts, [front(1.47, 0), front(1.49, -0.06), front(1.27, -0.004), front(1.27, 0.004), front(1.49, 0.06)], c.shirt);
  panel(parts, [front(1.45, 0).map((v, i) => (i === 0 ? v + 0.002 : v)), [0.142, 1.47, -0.016], [0.142, 1.28, -0.012], [0.135, 1.24, 0], [0.142, 1.28, 0.012], [0.142, 1.47, 0.016]], c.tie);
  for (const side of [-1, 1]) {
    const edge = [front(1.49, side * 0.075), front(1.48, side * 0.062), front(1.27, side * 0.006), front(1.27, side * 0.02)].map(([x, y, z]) => [x + 0.003, y, z]);
    panel(parts, edge, c.silver.map((v) => v * 0.7));
  }
  // Two buttons down the jacket's front, below the V.
  for (const y of [1.21, 1.14]) ellipsoid(parts, [0.6 * 0.18 + 0.006, y, 0], [0.008, 0.014, 0.014], c.silver.map((v) => v * 0.55), { w: 8, h: 6 });
  // The shoulders, arms, cuffs and hands. The left arm hangs; the right is held out, presenting.
  const arms = [
    { side: -1, elbow: [-0.01, 1.14, -0.265], wrist: [0.06, 0.88, -0.245], hand: [0.075, 0.8, -0.24], palm: [0, 0, 0.12] },
    { side: 1, elbow: [0.04, 1.15, 0.27], wrist: [0.29, 1.08, 0.33], hand: [0.36, 1.07, 0.35], palm: [-0.5, 0, -0.15] },
  ];
  for (const { side, elbow, wrist, hand, palm } of arms) {
    const shoulder = [0, 1.425, side * 0.205];
    ellipsoid(parts, shoulder, [0.072, 0.062, 0.068], c.silver, { ...metal, w: 14, h: 10 }); // the shoulder, lightly padded
    limb(parts, shoulder, elbow, 0.062, 0.052, c.silver, metal); // the upper arm
    limb(parts, elbow, wrist, 0.052, 0.044, c.silver, { ...metal, joint: true }); // the forearm
    const cuff = wrist.map((v, i) => v + (hand[i] - wrist[i]) * 0.25);
    limb(parts, wrist, cuff, 0.04, 0.038, c.shirt); // the shirt's cuff
    ellipsoid(parts, hand, [0.05, 0.072, 0.03], c.skin, { turn: palm, w: 12, h: 10 }); // the hand
    ellipsoid(parts, hand.map((v, i) => v + [0.018, 0.012, side * -0.02][i]), [0.016, 0.035, 0.014], c.skin, { turn: [0.4 * side, 0, 0.5], w: 8, h: 6 }); // the thumb
  }
  // The collar, the neck and the head.
  limb(parts, [0, 1.47, 0], [0.008, 1.53, 0], 0.07, 0.066, c.shirt, { sides: 14 });
  limb(parts, [0, 1.5, 0], [0.012, 1.6, 0], 0.055, 0.053, c.skin, { sides: 14 });
  // The head: one surface from the chin up over the crown, narrowing to the jaw, a little deeper than it is wide.
  lathe(parts, [[0, 1.572], [0.03, 1.575], [0.058, 1.59], [0.078, 1.615], [0.09, 1.645], [0.097, 1.685], [0.096, 1.73], [0.084, 1.772], [0.056, 1.8], [0, 1.81]],
    c.skin, { depth: 1.08, width: 0.92, sides: 22, x: 0.01 });
  ellipsoid(parts, [0.112, 1.668, 0], [0.016, 0.026, 0.012], c.skin.map((v) => v * 0.96), { turn: [0, 0, -0.2], w: 10, h: 8 }); // the nose
  for (const side of [-1, 1]) {
    ellipsoid(parts, [0.005, 1.67, side * 0.086], [0.018, 0.03, 0.012], c.skin.map((v) => v * 0.93), { w: 10, h: 8 }); // the ear
    ellipsoid(parts, [0.1, 1.696, side * 0.034], [0.012, 0.011, 0.016], c.white, { w: 10, h: 8 }); // the white of the eye
    ellipsoid(parts, [0.109, 1.696, side * 0.034], [0.006, 0.008, 0.008], c.eye, { w: 8, h: 6 }); // the iris
    ellipsoid(parts, [0.104, 1.722, side * 0.036], [0.01, 0.006, 0.022], c.hair, { turn: [side * 0.15, 0, 0], w: 8, h: 6 }); // the brow
  }
  ellipsoid(parts, [0.094, 1.627, 0], [0.008, 0.006, 0.026], c.lips, { w: 10, h: 6 }); // the mouth
  // The hair: a cap over the crown and the back, its front edge lifted to a hairline over the brow, a parting's
  // sweep to one side, and fuller at the back of the head.
  ellipsoid(parts, [0.006, 1.703, 0], [0.122, 0.13, 0.1], c.hair, { turn: [0, 0, 0.55], arc: Math.PI * 0.56, w: 20, h: 12 });
  ellipsoid(parts, [-0.035, 1.66, 0], [0.085, 0.1, 0.09], c.hair, { w: 16, h: 10 }); // the back of the head
  ellipsoid(parts, [0.045, 1.772, 0.012], [0.07, 0.03, 0.08], c.hair, { turn: [0.2, 0, 0.25], w: 14, h: 8 }); // the swept front, saved
  for (const side of [-1, 1]) ellipsoid(parts, [0.0, 1.66, side * 0.084], [0.03, 0.045, 0.014], c.hair, { w: 8, h: 6 }); // the sideburns

  const geometry = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  geometry.computeBoundingSphere();
  const group = new Group();
  group.name = 'celery-man';
  group.add(new Mesh(geometry, materials.plain));
  return { group, focus: CELERY.focus, height: CELERY.height, triangles: geometry.index.count / 3 };
}
