// The owner (2026-12-05): the dressed mannequins of the road. The owner liked the cloaked stand-ins but wanted variety: by default a
// character of the road is the follower of the void's mannequin (endless.js, mannequinBody), dressed from a wardrobe
// of handmade pieces: one of 5 skin tones, 10 upper garments, 10 lower garments and 20 hats (10,000 combinations).
// Every piece has its own shape and its own colours; only the choice among them is drawn, from the character's seed.
// The palette is muted and pale, easy on the eyes: no colour is saturated, and the skin tones are pastel.
// A figure stands on the group's origin and faces +x, as the stand-in does. One mesh, in the plain material.
import { Group, Mesh } from 'three';
import { FIGURE_KIT, mannequinBody } from './endless.js';

const { bucket, tri, ball, cone, limb, geometryFrom, pithHelmet } = FIGURE_KIT;

// The wardrobe's colours. Muted: each a soft mix, none above 0.96 or with one channel far from the others.
const P = Object.freeze({
  cream: [0.92, 0.89, 0.8], oat: [0.82, 0.76, 0.64], sage: [0.6, 0.68, 0.56], dustyBlue: [0.56, 0.64, 0.74],
  terracotta: [0.74, 0.5, 0.42], ochre: [0.8, 0.67, 0.44], plum: [0.56, 0.45, 0.55], slate: [0.46, 0.5, 0.56],
  rose: [0.84, 0.65, 0.65], teal: [0.44, 0.6, 0.6], olive: [0.58, 0.58, 0.42], moss: [0.5, 0.56, 0.44],
  brick: [0.66, 0.43, 0.38], navy: [0.36, 0.4, 0.52], charcoal: [0.38, 0.38, 0.41], denim: [0.48, 0.56, 0.66],
  brown: [0.52, 0.41, 0.33], darkBrown: [0.36, 0.29, 0.24], gold: [0.78, 0.68, 0.46], straw: [0.86, 0.78, 0.58],
  lavender: [0.66, 0.62, 0.76], mauve: [0.6, 0.47, 0.52], linen: [0.94, 0.92, 0.87], stone: [0.62, 0.6, 0.56],
});
const darker = (colour, by = 0.8) => colour.map((v) => v * by);

/** The five skin tones: pastel and pale, from porcelain to a soft cocoa. */
export const SKIN_TONES = Object.freeze([
  Object.freeze({ id: 'porcelain', colour: [0.96, 0.88, 0.82] }),
  Object.freeze({ id: 'peach', colour: [0.94, 0.8, 0.7] }),
  Object.freeze({ id: 'sand', colour: [0.86, 0.72, 0.6] }),
  Object.freeze({ id: 'clay', colour: [0.76, 0.62, 0.52] }),
  Object.freeze({ id: 'cocoa', colour: [0.66, 0.54, 0.47] }),
]);

// The mannequin's measurements (mannequinBody): the chest is a hexagonal prism from 1.14 m (0.105 across the half) to
// 1.52 m (0.185), with a corner at the front; the head's crown is at 1.84 m and its widest band, at 1.76 m, 0.105.
const CROWN = 1.84;
const chestR = (y) => 0.105 + ((y - 1.14) / 0.38) * 0.08;
// The front of the chest at height y and z across (it is a prism with a corner at the front), `lift` off it; `back`
// for the back.
const frontX = (y, z, lift = 0, back = false) => (back ? -1 : 1) * (chestR(y) - Math.abs(z) * Math.tan(Math.PI / 6) + lift);
const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const UPPER_ARM = (side) => [[0, 1.47, side * 0.235], [0.02, 1.13, side * 0.27]];
const FOREARM = (side) => [[0.02, 1.13, side * 0.27], [0.11, 0.84, side * 0.25]];
const THIGH = (side) => [[0, 0.95, side * 0.1], [0.01, 0.5, side * 0.11]];
const SHIN = (side) => [[0.01, 0.5, side * 0.11], [0, 0.07, side * 0.11]];
const SIDES = [-1, 1];

// Both faces of a triangle, so a flat piece (a visor, a lapel, a spike) shows from either side.
function both(out, a, b, c, colour) {
  tri(out, a, b, c, colour);
  tri(out, b, a, c, colour);
}

// A round piece about the figure's upright axis (or about (x, z)): rings of [y, radius] joined in order by limbs, closed
// on top by a low cone when `close` is set. A brim is a pair of rings a few millimetres apart in height.
function stack(out, rings, colour, { sides = 10, close = true, x = 0, z = 0 } = {}) {
  for (let n = 1; n < rings.length; n += 1) limb(out, [x, rings[n - 1][0], z], [x, rings[n][0], z], rings[n - 1][1], rings[n][1], sides, colour);
  const [y, r] = rings.at(-1);
  if (close && r > 0.001) cone(out, x, y, z, r, 0.012, sides, colour);
}

// A flat piece on the front of the chest, between heights y0 and y1 and from z0 to z1 across, `lift` off the cloth. The
// chest is a prism with a corner at the front, so the piece is laid in two halves, one on each face.
function onChest(out, y0, y1, z0, z1, colour, lift = 0.01) {
  const at = (y, z) => [frontX(y, z, lift), y, z];
  const half = (a, b) => {
    tri(out, at(y0, a), at(y0, b), at(y1, b), colour);
    tri(out, at(y0, a), at(y1, b), at(y1, a), colour);
  };
  if (z0 < 0 && z1 > 0) { half(z0, 0); half(0, z1); } else half(z0, z1);
}
// A button or a stud on the front of the chest at (y, z).
const stud = (out, y, z, colour, r = 0.014) => ball(out, frontX(y, z, 0.012), y - r * 0.4, z, r, r * 2, colour, 0.4);

// A visor: a flat fan in front of the head at height y, `reach` from the brow, over `spread` radians each side.
function visor(out, y, reach, spread, colour, droop = 0.012) {
  const steps = 5;
  const centre = [0.02, y, 0];
  for (let k = 0; k < steps; k += 1) {
    const [a0, a1] = [-spread + (2 * spread * k) / steps, -spread + (2 * spread * (k + 1)) / steps];
    both(out, centre, [Math.cos(a0) * reach, y - droop, Math.sin(a0) * reach], [Math.cos(a1) * reach, y - droop, Math.sin(a1) * reach], colour);
  }
}

/**
 * The twenty hats, each made by hand. A hat is drawn on a head whose crown is at 1.84 m; none is the follower's
 * mushroom cap (that one is the void's alone).
 */
export const HATS = Object.freeze([
  { id: 'bowler', draw: (out) => {
    const felt = [0.36, 0.32, 0.3];
    stack(out, [[1.772, 0.165], [1.778, 0.112]], darker(felt, 0.9), { close: false });
    stack(out, [[1.778, 0.112], [1.8, 0.112]], [0.24, 0.22, 0.21], { close: false }); // the band
    stack(out, [[1.8, 0.112], [1.86, 0.11], [1.9, 0.086], [1.918, 0.045]], felt);
  } },
  { id: 'top hat', draw: (out) => {
    const silk = [0.34, 0.31, 0.36];
    stack(out, [[1.772, 0.175], [1.778, 0.11]], silk, { close: false });
    stack(out, [[1.778, 0.11], [1.82, 0.11]], P.mauve, { close: false });
    stack(out, [[1.82, 0.11], [2.02, 0.116]], silk);
  } },
  { id: 'beret', draw: (out) => {
    // A soft disc, wider than the head and pulled down to one side: its rings lean towards -z and back.
    const wool = [0.56, 0.4, 0.42];
    const rings = [[1.775, 0.11, 0], [1.81, 0.15, 0.012], [1.845, 0.155, 0.02], [1.87, 0.12, 0.024], [1.885, 0.05, 0.026]];
    for (let n = 1; n < rings.length; n += 1) {
      const [[y0, r0, s0], [y1, r1, s1]] = [rings[n - 1], rings[n]];
      limb(out, [-s0, y0, -s0], [-s1, y1, -s1], r0, r1, 12, n % 2 ? wool : darker(wool, 0.94));
    }
    cone(out, -0.026, 1.885, -0.026, 0.05, 0.006, 12, wool);
    limb(out, [-0.026, 1.888, -0.026], [-0.03, 1.91, -0.03], 0.008, 0.006, 4, darker(wool, 0.75)); // the stalk
  } },
  { id: 'bobble beanie', draw: (out) => {
    stack(out, [[1.75, 0.118], [1.79, 0.12]], darker(P.sage, 0.85), { close: false }); // the folded cuff
    stack(out, [[1.79, 0.112], [1.85, 0.11], [1.89, 0.085], [1.915, 0.04]], P.sage);
    ball(out, 0, 1.92, 0, 0.045, 0.08, P.cream, 0.3);
    ball(out, 0, 1.92, 0, 0.045, 0.08, P.cream, 1.1);
  } },
  { id: 'flat cap', draw: (out) => {
    const tweed = [0.54, 0.5, 0.43];
    stack(out, [[1.765, 0.116], [1.81, 0.122], [1.845, 0.11], [1.865, 0.06]], tweed);
    visor(out, 1.778, 0.19, 0.95, darker(tweed, 0.88), 0.02);
    ball(out, 0, 1.866, 0, 0.016, 0.026, darker(tweed, 0.8));
  } },
  { id: 'boater', draw: (out) => {
    stack(out, [[1.786, 0.2], [1.792, 0.114]], P.straw, { close: false });
    stack(out, [[1.792, 0.114], [1.82, 0.114]], P.navy, { close: false });
    stack(out, [[1.82, 0.114], [1.87, 0.112]], P.straw);
  } },
  { id: 'sun hat', draw: (out) => {
    const weave = [0.88, 0.8, 0.7];
    stack(out, [[1.735, 0.27], [1.77, 0.2], [1.79, 0.122]], weave, { close: false, sides: 12 });
    stack(out, [[1.79, 0.122], [1.82, 0.12]], P.lavender, { close: false, sides: 12 }); // the ribbon
    stack(out, [[1.82, 0.12], [1.87, 0.106], [1.89, 0.07]], weave, { sides: 12 });
  } },
  { id: 'fez', draw: (out) => {
    stack(out, [[1.765, 0.108], [1.93, 0.082]], [0.68, 0.4, 0.34], { sides: 8 });
    limb(out, [0, 1.94, 0], [-0.05, 1.9, 0.07], 0.006, 0.006, 3, P.darkBrown); // the tassel's cord
    ball(out, -0.055, 1.86, 0.075, 0.016, 0.05, P.darkBrown, 0.2); // the tassel
  } },
  { id: 'wizard hat', draw: (out) => {
    const cloth = [0.4, 0.42, 0.58];
    stack(out, [[1.776, 0.22], [1.782, 0.112]], darker(cloth, 0.9), { close: false, sides: 12 });
    cone(out, 0, 1.782, 0, 0.112, 0.36, 10, cloth);
    ball(out, 0.07, 1.86, 0, 0.018, 0.036, P.gold, 0.1); // a star
    ball(out, -0.03, 1.97, 0.04, 0.012, 0.024, P.gold, 0.6);
  } },
  { id: 'fedora', draw: (out) => {
    const felt = [0.56, 0.53, 0.49];
    stack(out, [[1.778, 0.19], [1.784, 0.112]], felt, { close: false });
    stack(out, [[1.784, 0.112], [1.81, 0.111]], [0.3, 0.28, 0.27], { close: false });
    stack(out, [[1.81, 0.111], [1.9, 0.094]], felt, { close: false });
    for (let k = 0; k < 10; k += 1) { // the crown, pinched in
      const [a0, a1] = [(k / 10) * Math.PI * 2, ((k + 1) / 10) * Math.PI * 2];
      both(out, [Math.cos(a0) * 0.094, 1.9, Math.sin(a0) * 0.094], [Math.cos(a1) * 0.094, 1.9, Math.sin(a1) * 0.094], [0, 1.876, 0], darker(felt, 0.92));
    }
  } },
  { id: 'pith helmet', draw: (out) => pithHelmet(out, CROWN, { hat: [0.86, 0.82, 0.68], band: [0.5, 0.42, 0.32] }) },
  { id: 'conical straw hat', draw: (out) => {
    cone(out, 0, 1.77, 0, 0.3, 0.17, 12, P.straw);
    for (let k = 0; k < 12; k += 1) { // its underside
      const a0 = (k / 12) * Math.PI * 2;
      const a1 = ((k + 1) / 12) * Math.PI * 2;
      tri(out, [Math.cos(a0) * 0.3, 1.77, Math.sin(a0) * 0.3], [Math.cos(a1) * 0.3, 1.77, Math.sin(a1) * 0.3], [0, 1.94, 0], darker(P.straw, 0.7));
    }
  } },
  { id: 'bucket hat', draw: (out) => {
    const cotton = [0.6, 0.6, 0.48];
    stack(out, [[1.725, 0.195], [1.775, 0.122]], darker(cotton, 0.92), { close: false });
    stack(out, [[1.775, 0.122], [1.87, 0.108], [1.885, 0.08]], cotton);
  } },
  { id: 'turban', draw: (out) => {
    const cloth = [0.86, 0.79, 0.62];
    stack(out, [[1.73, 0.112], [1.77, 0.132], [1.8, 0.128]], cloth, { close: false, sides: 8 });
    stack(out, [[1.8, 0.128], [1.84, 0.136], [1.88, 0.118]], darker(cloth, 0.9), { close: false, sides: 8 });
    stack(out, [[1.88, 0.118], [1.91, 0.09], [1.93, 0.04]], cloth, { sides: 8 });
    ball(out, 0.132, 1.8, 0, 0.022, 0.05, P.teal, 0.8); // the jewel
  } },
  { id: "chef's toque", draw: (out) => {
    stack(out, [[1.765, 0.114], [1.84, 0.116]], P.linen, { close: false });
    stack(out, [[1.84, 0.116], [1.88, 0.15], [1.96, 0.158], [2.01, 0.13], [2.03, 0.07]], [0.96, 0.95, 0.91]);
  } },
  { id: 'tricorn', draw: (out) => {
    const felt = [0.32, 0.34, 0.4];
    stack(out, [[1.776, 0.112], [1.85, 0.106], [1.885, 0.06]], felt);
    // The brim, turned up on three sides: a wall of three faces, its corners at the front and the back corners.
    limb(out, [0, 1.774, 0], [0, 1.86, 0], 0.23, 0.2, 3, darker(felt, 0.9));
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const at = (k) => [Math.cos((k / 3) * Math.PI * 2) * 0.23, 1.774, -Math.sin((k / 3) * Math.PI * 2) * 0.23];
      both(out, at(a), at(b), [0, 1.774, 0], darker(felt, 0.8));
    }
    limb(out, [0, 1.855, 0], [0, 1.865, 0], 0.202, 0.2, 3, P.gold); // the braid along its top
  } },
  { id: 'paper crown', draw: (out) => {
    const paper = [0.82, 0.73, 0.48];
    stack(out, [[1.77, 0.122], [1.82, 0.124]], paper, { close: false, sides: 8 });
    for (let k = 0; k < 8; k += 1) {
      const [a0, a1] = [(k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2];
      const am = (a0 + a1) / 2;
      both(out, [Math.cos(a0) * 0.124, 1.82, Math.sin(a0) * 0.124], [Math.cos(a1) * 0.124, 1.82, Math.sin(a1) * 0.124], [Math.cos(am) * 0.126, 1.89, Math.sin(am) * 0.126], paper);
    }
    ball(out, 0.126, 1.795, 0, 0.016, 0.032, P.rose, 0.8); // a paper jewel
  } },
  { id: 'nightcap', draw: (out) => {
    const flannel = [0.6, 0.66, 0.76];
    stack(out, [[1.74, 0.12], [1.78, 0.12]], P.cream, { close: false }); // the cuff
    limb(out, [0, 1.78, 0], [-0.02, 1.9, 0], 0.114, 0.075, 8, flannel);
    limb(out, [-0.02, 1.9, 0], [-0.1, 1.97, 0.02], 0.075, 0.042, 8, flannel);
    limb(out, [-0.1, 1.97, 0.02], [-0.2, 1.9, 0.04], 0.042, 0.018, 6, flannel);
    ball(out, -0.205, 1.875, 0.04, 0.035, 0.06, P.cream, 0.3); // the pompom
  } },
  { id: 'propeller beanie', draw: (out) => {
    const quarters = [[0.5, 0.58, 0.66], [0.8, 0.68, 0.5]];
    const rings = [[1.765, 0.114], [1.82, 0.116], [1.865, 0.09], [1.89, 0.04]];
    for (let n = 1; n < rings.length; n += 1) limb(out, [0, rings[n - 1][0], 0], [0, rings[n][0], 0], rings[n - 1][1], rings[n][1], 8, quarters[n % 2]);
    cone(out, 0, 1.89, 0, 0.04, 0.01, 8, quarters[0]);
    limb(out, [0, 1.89, 0], [0, 1.94, 0], 0.008, 0.008, 4, P.stone); // the stalk
    for (const side of SIDES) both(out, [0, 1.94, 0], [0.03 * side, 1.944, 0.15 * side], [-0.03 * side, 1.936, 0.15 * side], [0.72, 0.48, 0.46]);
  } },
  { id: 'baseball cap', draw: (out) => {
    const cotton = [0.42, 0.56, 0.56];
    stack(out, [[1.77, 0.116], [1.83, 0.114], [1.875, 0.085], [1.895, 0.035]], cotton);
    visor(out, 1.785, 0.215, 0.85, darker(cotton, 0.85), 0.014);
    ball(out, 0, 1.902, 0, 0.014, 0.022, P.cream);
  } },
].map((hat) => Object.freeze(hat)));

// The parts of the mannequin that show skin unless a garment covers them.
const SKIN_PARTS = ['knee', 'shin', 'thigh', 'elbow', 'forearm', 'hand', 'neck', 'head', 'upperArm'];

// A short sleeve over the top of the upper arm, from the shoulder to `reach` of the way to the elbow.
function sleeve(out, side, reach, colour, r = 0.058) {
  const [a, b] = UPPER_ARM(side);
  limb(out, a, lerp(a, b, reach), r, r * 0.94, 6, colour);
}
// A cuff round the wrist (the forearm's end) or round the ankle (the shin's).
function cuff(out, [a, b], from, colour, r) {
  limb(out, lerp(a, b, from), b, r, r * 0.96, 6, colour);
}

/** The ten upper garments, each made by hand: the colours of the chest and arms, and what is laid over them. */
export const UPPER_GARMENTS = Object.freeze([
  { id: 'sage jumper', parts: { chest: P.sage, waist: P.sage, shoulder: P.sage, upperArm: P.sage, elbow: P.sage, forearm: P.sage }, draw: (out) => {
    stack(out, [[1.11, 0.118], [1.17, 0.12]], darker(P.sage, 0.86), { close: false, sides: 6 }); // the ribbed hem
    stack(out, [[1.5, 0.07], [1.54, 0.06]], darker(P.sage, 0.86), { close: false, sides: 6 }); // the neck
    for (const side of SIDES) cuff(out, FOREARM(side), 0.8, darker(P.sage, 0.86), 0.045);
  } },
  { id: 'blue shirt with short sleeves', parts: { chest: P.dustyBlue, waist: P.dustyBlue, shoulder: P.dustyBlue }, draw: (out) => {
    for (const side of SIDES) {
      sleeve(out, side, 0.5, P.dustyBlue);
      both(out, [0.05, 1.56, side * 0.03], [0.13, 1.5, side * 0.02], [0.1, 1.5, side * 0.1], P.linen); // a point of the collar
    }
    for (const y of [1.44, 1.36, 1.28, 1.2]) stud(out, y, 0, P.linen, 0.011);
  } },
  { id: 'waistcoat over a cream shirt', parts: { chest: P.terracotta, waist: P.terracotta, shoulder: P.cream, upperArm: P.cream, elbow: P.cream, forearm: P.cream }, draw: (out) => {
    onChest(out, 1.3, 1.5, -0.045, 0.045, P.cream, 0.006); // the shirt in the waistcoat's V
    onChest(out, 1.4, 1.5, -0.02, 0.02, P.navy, 0.009); // a tie
    for (const y of [1.28, 1.21, 1.14]) stud(out, y, 0, P.darkBrown, 0.012);
    for (const side of SIDES) cuff(out, FOREARM(side), 0.82, P.linen, 0.044);
  } },
  { id: 'ochre cardigan', parts: { chest: P.ochre, waist: P.ochre, shoulder: P.ochre, upperArm: P.ochre, elbow: P.ochre, forearm: P.ochre }, draw: (out) => {
    onChest(out, 1.14, 1.47, -0.022, 0.022, P.cream, 0.006); // the blouse down the open front
    for (const y of [1.42, 1.34, 1.26, 1.18]) stud(out, y, 0.034, P.brown, 0.012);
    for (const side of SIDES) onChest(out, 1.17, 1.24, side > 0 ? 0.05 : -0.1, side > 0 ? 0.1 : -0.05, darker(P.ochre, 0.84)); // the pockets
  } },
  { id: 'breton stripes', parts: { chest: P.cream, waist: P.cream, shoulder: P.cream, upperArm: P.cream, elbow: P.cream }, draw: (out) => {
    for (const y of [1.18, 1.26, 1.34, 1.42]) stack(out, [[y, chestR(y) + 0.007], [y + 0.032, chestR(y + 0.032) + 0.007]], P.navy, { close: false, sides: 6 });
    for (const side of SIDES) {
      const [a, b] = UPPER_ARM(side);
      for (const t of [0.3, 0.68]) limb(out, lerp(a, b, t), lerp(a, b, t + 0.12), 0.05, 0.049, 5, P.navy);
      const [c, d] = FOREARM(side);
      limb(out, c, lerp(c, d, 0.4), 0.048, 0.046, 5, P.cream); // three-quarter sleeves
    }
  } },
  { id: 'plum poncho', parts: { chest: P.plum, waist: P.plum, shoulder: P.plum, upperArm: P.plum }, draw: (out) => {
    limb(out, [0, 1.58, 0], [0, 1.1, 0], 0.07, 0.34, 8, P.plum); // the poncho, over the shoulders and arms
    limb(out, [0, 1.17, 0], [0, 1.13, 0], 0.3, 0.322, 8, P.ochre); // a band near its hem
    limb(out, [0, 1.25, 0], [0, 1.22, 0], 0.255, 0.27, 8, P.ochre);
  } },
  { id: 'rose blouse with puffed sleeves', parts: { chest: P.rose, waist: P.rose, shoulder: P.rose }, draw: (out) => {
    for (const side of SIDES) {
      const [a, b] = UPPER_ARM(side);
      const mid = lerp(a, b, 0.22);
      ball(out, mid[0], mid[1] - 0.05, mid[2], 0.095, 0.16, P.rose, 0.2); // the puff
      ball(out, mid[0], mid[1] - 0.05, mid[2], 0.095, 0.16, darker(P.rose, 0.95), 1);
    }
    stack(out, [[1.49, 0.1], [1.53, 0.075]], P.linen, { close: false, sides: 8 }); // the frill at the neck
  } },
  { id: 'teal jacket with lapels', parts: { chest: P.teal, waist: P.teal, shoulder: P.teal, upperArm: P.teal, elbow: P.teal, forearm: P.teal }, draw: (out) => {
    onChest(out, 1.32, 1.5, -0.04, 0.04, P.linen, 0.006); // the shirt
    for (const side of SIDES) {
      const x = (y, z) => frontX(y, z, 0.014);
      both(out, [x(1.5, side * 0.045), 1.5, side * 0.045], [x(1.32, side * 0.012), 1.32, side * 0.012], [x(1.44, side * 0.1), 1.44, side * 0.1], darker(P.teal, 0.78)); // a lapel
    }
    for (const y of [1.26, 1.19]) stud(out, y, 0, P.darkBrown, 0.012);
    onChest(out, 1.42, 1.45, 0.11, 0.14, P.ochre); // a pocket square
  } },
  { id: 'olive hoodie', parts: { chest: P.olive, waist: P.olive, shoulder: P.olive, upperArm: P.olive, elbow: P.olive, forearm: P.olive }, draw: (out) => {
    ball(out, -0.1, 1.5, 0, 0.13, 0.16, darker(P.olive, 0.85), 0.4); // the hood, down
    onChest(out, 1.16, 1.27, -0.08, 0.08, darker(P.olive, 0.88)); // the pocket
    for (const side of SIDES) limb(out, [frontX(1.48, side * 0.03, 0.008), 1.48, side * 0.03], [frontX(1.36, side * 0.035, 0.014), 1.36, side * 0.035], 0.005, 0.005, 3, P.cream); // the drawstrings
    for (const side of SIDES) cuff(out, FOREARM(side), 0.82, darker(P.olive, 0.85), 0.045);
  } },
  { id: 'oatmeal jumper with a brick scarf', parts: { chest: P.oat, waist: P.oat, shoulder: P.oat, upperArm: P.oat, elbow: P.oat, forearm: P.oat }, draw: (out) => {
    stack(out, [[1.49, 0.1], [1.56, 0.08], [1.6, 0.06]], P.brick, { close: false, sides: 8 }); // round the neck
    limb(out, [0.11, 1.5, 0.05], [0.17, 1.2, 0.08], 0.032, 0.03, 4, P.brick); // the end hanging down the front
    limb(out, [0.17, 1.2, 0.08], [0.175, 1.16, 0.082], 0.03, 0.03, 4, darker(P.brick, 0.8)); // its fringe
  } },
].map((garment) => Object.freeze(garment)));

/** The ten lower garments, each made by hand: the colours of the hips, legs and feet, and what is laid over them. */
export const LOWER_GARMENTS = Object.freeze([
  { id: 'charcoal trousers', parts: { pelvis: P.charcoal, thigh: P.charcoal, knee: P.charcoal, shin: P.charcoal, foot: P.brown }, draw: (out) => {
    for (const side of SIDES) cuff(out, SHIN(side), 0.55, P.charcoal, 0.062); // the legs, falling straight
  } },
  { id: 'olive shorts and long socks', parts: { pelvis: P.olive, shin: P.cream, foot: P.darkBrown }, draw: (out) => {
    for (const side of SIDES) {
      const [a, b] = THIGH(side);
      limb(out, a, lerp(a, b, 0.55), 0.086, 0.088, 6, P.olive);
      const [k] = SHIN(side);
      limb(out, lerp(k, SHIN(side)[1], 0.06), lerp(k, SHIN(side)[1], 0.16), 0.058, 0.056, 5, darker(P.cream, 0.88)); // the socks' tops
    }
  } },
  { id: 'navy skirt to the knee', parts: { pelvis: P.navy, foot: P.mauve }, draw: (out) => {
    limb(out, [0, 1.04, 0], [0, 0.5, 0], 0.16, 0.29, 10, P.navy);
  } },
  { id: 'long rose skirt', parts: { pelvis: P.rose, shin: P.rose, foot: P.linen }, draw: (out) => {
    limb(out, [0, 1.04, 0], [0, 0.6, 0], 0.16, 0.25, 10, P.rose);
    limb(out, [0, 0.6, 0], [0, 0.1, 0], 0.25, 0.3, 10, P.rose);
    limb(out, [0, 0.16, 0], [0, 0.1, 0], 0.292, 0.302, 10, P.cream); // a band at the hem
  } },
  { id: 'jeans with rolled cuffs', parts: { pelvis: P.denim, thigh: P.denim, knee: P.denim, shin: P.denim, foot: [0.9, 0.89, 0.86] }, draw: (out) => {
    for (const side of SIDES) {
      cuff(out, SHIN(side), 0.72, [0.62, 0.68, 0.76], 0.064);
      limb(out, [-0.06, 0.012, side * 0.11], [0.18, 0.012, side * 0.11], 0.055, 0.04, 4, P.stone); // the sole
    }
  } },
  { id: 'moss kilt and knee socks', parts: { pelvis: P.moss, shin: P.cream, knee: P.cream, foot: P.brown }, draw: (out) => {
    limb(out, [0, 1.03, 0], [0, 0.6, 0], 0.165, 0.23, 8, P.moss);
    limb(out, [0, 0.7, 0], [0, 0.66, 0], 0.214, 0.222, 8, P.ochre); // a stripe
    ball(out, 0.225, 0.84, 0, 0.05, 0.1, P.brown, 0.3); // the sporran
  } },
  { id: 'ochre culottes and sandals', parts: { pelvis: P.ochre, thigh: P.ochre, foot: P.brown }, draw: (out) => {
    for (const side of SIDES) {
      limb(out, [0, 0.95, side * 0.1], [0.01, 0.42, side * 0.13], 0.09, 0.135, 8, P.ochre); // a wide leg
      limb(out, [0.06, 0.04, side * 0.11], [0.1, 0.04, side * 0.11], 0.05, 0.05, 4, darker(P.brown, 0.9)); // a strap
    }
  } },
  { id: 'slate dungarees', parts: { pelvis: P.slate, thigh: P.slate, knee: P.slate, shin: P.slate, foot: P.darkBrown }, draw: (out) => {
    onChest(out, 1.14, 1.36, -0.09, 0.09, P.slate, 0.016); // the bib
    onChest(out, 1.22, 1.29, -0.04, 0.04, darker(P.slate, 0.86), 0.02); // its pocket
    for (const side of SIDES) {
      stud(out, 1.34, side * 0.075, P.gold, 0.013);
      limb(out, [frontX(1.36, side * 0.075, 0.016), 1.36, side * 0.075], [0, 1.55, side * 0.13], 0.012, 0.012, 3, P.slate); // a strap, over the shoulder
      limb(out, [0, 1.55, side * 0.13], [frontX(1.2, side * 0.06, 0.012, true), 1.2, side * 0.06], 0.012, 0.012, 3, P.slate);
    }
  } },
  { id: 'plum trousers and riding boots', parts: { pelvis: P.plum, thigh: P.plum, knee: P.darkBrown, shin: P.darkBrown, foot: P.darkBrown }, draw: (out) => {
    for (const side of SIDES) {
      const [a, b] = SHIN(side);
      limb(out, lerp(a, b, 0.02), lerp(a, b, 0.2), 0.07, 0.064, 6, darker(P.darkBrown, 1.12)); // the boot's top
      limb(out, a, b, 0.06, 0.05, 6, P.darkBrown);
    }
  } },
  { id: 'sage balloon trousers', parts: { pelvis: P.sage, thigh: P.sage, knee: P.sage, shin: P.sage, foot: P.terracotta }, draw: (out) => {
    for (const side of SIDES) {
      ball(out, 0.005, 0.18, side * 0.11, 0.09, 0.42, P.sage, 0.4); // the leg, gathered at the ankle
      ball(out, 0.005, 0.66, side * 0.105, 0.1, 0.42, P.sage, 0.4); // and loose at the thigh
      cuff(out, SHIN(side), 0.82, darker(P.sage, 0.82), 0.05);
    }
  } },
].map((garment) => Object.freeze(garment)));

// A seed from a character's name (or any string), so the same character is dressed the same wherever it appears.
export function wardrobeSeed(text) {
  let h = 2166136261;
  for (const ch of String(text ?? '')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

// Four independent draws from one seed.
function draws(seed) {
  let h = seed >>> 0;
  const next = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return [next(), next(), next(), next()];
}

/** What a seed dresses a mannequin in: { skin, upper, lower, hat }, each an index into its list. */
export function outfitFor(seed) {
  const [a, b, c, d] = draws(seed);
  const at = (list, x) => Math.min(list.length - 1, Math.floor(x * list.length));
  return { skin: at(SKIN_TONES, a), upper: at(UPPER_GARMENTS, b), lower: at(LOWER_GARMENTS, c), hat: at(HATS, d) };
}

/**
 * A dressed mannequin: the follower of the void's figure, in one of the five skin tones, one upper and one lower
 * garment and a hat, as `outfit` names them (by index), or as `seed` draws them. Returns { group, focus, height,
 * triangles, outfit }.
 */
export function createMannequin(materials, { seed = 1, outfit = outfitFor(seed) } = {}) {
  const skin = SKIN_TONES[outfit.skin].colour;
  const upper = UPPER_GARMENTS[outfit.upper];
  const lower = LOWER_GARMENTS[outfit.lower];
  const hat = HATS[outfit.hat];
  const parts = Object.fromEntries(SKIN_PARTS.map((name) => [name, skin]));
  Object.assign(parts, upper.parts, lower.parts);
  parts.foot ??= P.brown;
  const data = bucket();
  mannequinBody(data, parts);
  lower.draw(data);
  upper.draw(data);
  hat.draw(data);
  // A ring of ground under it, as under the stand-in, so the figure reads as standing somewhere. 2026-12-06 (the owner):
  // its own mesh ('figure-ground'), so a figure that duels (client duel.js) moves without it: moved with the body it
  // was a platform stuck to the feet.
  const ground = bucket();
  for (let k = 0; k < 6; k += 1) {
    const [a0, a1] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
    tri(ground, [0, 0.004, 0], [Math.cos(a1) * 0.5, 0.004, Math.sin(a1) * 0.5], [Math.cos(a0) * 0.5, 0.004, Math.sin(a0) * 0.5], [0.5, 0.42, 0.3]);
  }
  let top = 0;
  for (let k = 1; k < data.positions.length; k += 3) top = Math.max(top, data.positions[k]);
  const group = new Group();
  group.name = 'mannequin';
  group.add(new Mesh(geometryFrom(data), materials.plain));
  const ring = new Mesh(geometryFrom(ground), materials.plain);
  ring.name = 'figure-ground';
  group.add(ring);
  return { group, focus: 1.62, height: top, triangles: (data.positions.length + ground.positions.length) / 9, outfit: { ...outfit } };
}
