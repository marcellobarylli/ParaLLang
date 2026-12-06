// 2026-12-05 (the owner): a painted wooden sign, for the 3D Word Pop. The words are things: the word to hit hangs on a
// cord round the character's neck, a placard on its chest ('target'), and the answers are small boards the player
// throws at it ('puck'). A board of flat-shaded planks in the plain material, as the sword and the mannequins are, and
// in front of it a face that carries the painted word.
//
// The owner (later on 2026-12-05): the words must be legible before they match the style. The world is drawn at 240
// lines and scaled up (ps1/pipeline.js), so a word painted in it is a smear of a few pixels at the distance of the
// character. The face is therefore not drawn with the world: it is on its own layer (SIGN.layer), painted large in a
// plain sans-serif on a fine canvas with smooth filtering, and the views draw that layer over the finished frame at the
// screen's own resolution (renderSignFaces). It is drawn over whatever stands in front of it (the character's sword).
//
// The board lies in the xy plane, its face towards +z, its middle at the origin. Without a document (node, the tests)
// the face is left unpainted. Returns { group, face, width, height, setText(text), triangles, dispose() }.
import { CanvasTexture, CircleGeometry, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { FIGURE_KIT } from './endless.js';
import { shurikenInto } from './shuriken.js';

const { bucket, tri: oneSide, geometryFrom } = FIGURE_KIT;
const tri = (out, a, b, c, colour) => { oneSide(out, a, b, c, colour); oneSide(out, a, c, b, colour); };
const shade = (colour, by) => colour.map((v) => Math.min(1, v * by));

export const SIGN = Object.freeze({
  pixelsWide: 512, // the painted face's width in texels: fine, so the letters stay sharp
  font: 'bold {size}px "Courier New", Courier, monospace', // 2026-12-06 (the owner): Courier New on every sign
  layer: 7, // the faces' layer: kept out of the world's 240-line pass, drawn over it at full resolution
  looks: Object.freeze({
    puck: Object.freeze({ wood: [0.55, 0.38, 0.22], seam: [0.36, 0.24, 0.14], paint: '#e9dcb8', ink: '#3b2414', rim: '#b79c6b', thick: 0.09 }),
    // 2026-12-06 (the owner): the placard's word in Courier New, as Word Slash's answers; on two lines past `per`
    // letters, which on the half-size placard (0.41 m) paints a phrase larger.
    target: Object.freeze({ wood: [0.4, 0.27, 0.16], seam: [0.25, 0.16, 0.1], paint: '#2a2618', ink: '#f6dc8c', rim: '#c9a24a', thick: 0.06, cord: [0.62, 0.52, 0.34], font: '700 {size}px "Courier New", Courier, monospace', per: 7 }),
    // 2026-12-06 (the owner): the Ninja's answers are shurikens: a steel star, the word painted on a round paper seal
    // over its hub, in Courier New as every sign. `width` is the star's span across its tips; the seal is `seal` of it across.
    star: Object.freeze({ paint: '#efe6cf', ink: '#2a1a12', rim: '#9b2a22', thick: 0.05, seal: 0.7, round: true, font: '700 {size}px "Courier New", Courier, monospace', per: 9 }),
    // 2026-12-06 (the owner): the word to answer in a grey digital box over the character's head, as the conversation's
    // panel is drawn: dark grey, a fine light border, light Courier New. No planks: only the face, its origin at the
    // middle of its bottom edge, so it grows upwards from above the head.
    screen: Object.freeze({ paint: 'rgba(28, 30, 29, 0.92)', ink: '#f4efe0', rim: 'rgba(255, 255, 255, 0.34)', clean: true, screen: true, font: '700 {size}px "Courier New", Courier, monospace', per: 10 }),
  }),
});

function box(out, [x0, y0, z0], [x1, y1, z1], colour) {
  const v = (x, y, z) => [x, y, z];
  const faces = [
    [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), 1],
    [v(x1, y0, z0), v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), 0.7],
    [v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), v(x0, y1, z0), 1.1],
    [v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), 0.6],
    [v(x1, y0, z1), v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), 0.85],
    [v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0), 0.75],
  ];
  for (const [a, b, c, d, by] of faces) { tri(out, a, b, c, shade(colour, by)); tri(out, a, c, d, shade(colour, by)); }
}

/** The lines `text` is painted in on a face: one line up to `per` letters, else two split at a space. */
export function signLines(text, per = 12) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length < 2 || [...words.join(' ')].length <= per) return [words.join(' ')];
  let best = null;
  for (let k = 1; k < words.length; k += 1) {
    const lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    const longest = Math.max(...lines.map((line) => [...line].length));
    if (!best || longest < best.longest) best = { lines, longest };
  }
  return best.lines;
}

function paint(canvas, text, look) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = look.paint;
  context.fillRect(0, 0, width, height);
  if (look.clean) return paintScreen(context, width, height, text, look);
  // Worn paint: a few streaks of the board showing through, the same for the same word.
  let seed = [...String(text)].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) % 9973, 7);
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  context.globalAlpha = 0.18;
  context.fillStyle = look.rim;
  for (let k = 0; k < 7; k += 1) context.fillRect(random() * width, random() * height, 6 + random() * 26, 1 + random() * 2);
  context.globalAlpha = 1;
  const edge = Math.max(3, Math.round(width / 60));
  context.strokeStyle = look.rim;
  context.lineWidth = edge;
  if (look.round) { // a round seal: its rim a circle, its words kept inside it
    context.lineWidth = edge * 2.5;
    context.beginPath();
    context.arc(width / 2, height / 2, width / 2 - edge * 2, 0, Math.PI * 2);
    context.stroke();
  } else context.strokeRect(edge, edge, width - 2 * edge, height - 2 * edge);
  const lines = signLines(text, look.per);
  let size = Math.floor(height * (look.round ? (lines.length > 1 ? 0.24 : 0.3) : lines.length > 1 ? 0.4 : 0.66));
  const room = look.round ? width * (lines.length > 1 ? 0.74 : 0.82) : width - 6 * edge;
  const fits = () => {
    context.font = (look.font ?? SIGN.font).replace('{size}', String(size));
    return lines.every((line) => context.measureText(line).width <= room);
  };
  while (size > 9 && !fits()) size -= 2;
  context.fillStyle = look.ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const step = size * 1.05;
  lines.forEach((line, k) => context.fillText(line, width / 2, height / 2 + (k - (lines.length - 1) / 2) * step + 1));
}

// 2026-12-06 (the owner): the grey box's face: no worn paint; a fine border with a bright tick at each corner, and the
// word in the middle, as large as fits.
function paintScreen(context, width, height, text, look) {
  const edge = Math.max(2, Math.round(width / 120));
  context.strokeStyle = look.rim;
  context.lineWidth = edge;
  context.strokeRect(edge * 2, edge * 2, width - edge * 4, height - edge * 4);
  context.fillStyle = look.ink;
  const tick = Math.round(height * 0.14);
  for (const [x, y, dx, dy] of [[edge * 2, edge * 2, 1, 1], [width - edge * 2, edge * 2, -1, 1], [edge * 2, height - edge * 2, 1, -1], [width - edge * 2, height - edge * 2, -1, -1]]) {
    context.fillRect(Math.min(x, x + dx * tick), Math.min(y, y + dy * edge * 1.5), tick, edge * 1.5);
    context.fillRect(Math.min(x, x + dx * edge * 1.5), Math.min(y, y + dy * tick), edge * 1.5, tick);
  }
  const lines = signLines(text, look.per);
  let size = Math.floor(height * (lines.length > 1 ? 0.36 : 0.56));
  const room = width - 12 * edge;
  const fits = () => {
    context.font = look.font.replace('{size}', String(size));
    return lines.every((line) => context.measureText(line).width <= room);
  };
  while (size > 9 && !fits()) size -= 2;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const step = size * 1.08;
  lines.forEach((line, k) => context.fillText(line, width / 2, height / 2 + (k - (lines.length - 1) / 2) * step + 1));
}

/**
 * A sign `width` metres wide (its height a share of that) saying `text`. `kind` is 'puck' (a thrown board),
 * 'target' (the placard, hung on a cord: `hang` adds it) or 'star' (2026-12-06: a shuriken with the word on a round
 * seal, as high as it is wide). `document` paints the face (the page's, by default).
 */
export function createSign(materials, { text = '', width = 0.3, height = null, kind = 'puck', hang = kind === 'target', document = globalThis.document } = {}) {
  const look = SIGN.looks[kind] ?? SIGN.looks.puck;
  if (look.round) return createStar(materials, { text, width, look, document });
  if (look.screen) return createScreen(materials, { text, width, height, look, document });
  const high = height ?? width * (kind === 'target' ? 0.5 : 0.44);
  const thick = width * look.thick;
  const out = bucket();
  // Two planks, a seam between them, and a frame of battens round the face.
  const half = [width / 2, high / 2];
  box(out, [-half[0], 0.01 * high, -thick], [half[0], half[1], 0], look.wood);
  box(out, [-half[0], -half[1], -thick], [half[0], -0.01 * high, 0], shade(look.wood, 0.92));
  box(out, [-half[0], -0.012 * high, -thick * 1.02], [half[0], 0.012 * high, 0.001], look.seam);
  const batten = width * 0.05;
  box(out, [-half[0] - batten * 0.3, half[1] - batten, 0], [half[0] + batten * 0.3, half[1] + batten * 0.25, thick * 0.4], shade(look.wood, 1.15));
  box(out, [-half[0] - batten * 0.3, -half[1] - batten * 0.25, 0], [half[0] + batten * 0.3, -half[1] + batten, thick * 0.4], shade(look.wood, 1.15));
  if (hang) { // a cord from the top corners to a knot above the middle
    const knot = [0, half[1] + high * 0.75, -thick * 0.5];
    const cord = width * 0.012;
    for (const side of [-1, 1]) {
      const at = [side * half[0] * 0.8, half[1], -thick * 0.5];
      tri(out, [at[0] - cord, at[1], at[2]], [at[0] + cord, at[1], at[2]], [knot[0] + cord * side, knot[1], knot[2]], look.cord);
      tri(out, [at[0] - cord, at[1], at[2]], [knot[0] + cord * side, knot[1], knot[2]], [knot[0] - cord * side, knot[1], knot[2]], look.cord);
    }
  }
  const group = new Group();
  group.name = `sign-${kind}`;
  const board = new Mesh(geometryFrom(out), materials.plain);
  board.name = 'sign-board';
  group.add(board);
  // The painted face, just in front of the planks and inside the battens.
  const faceWide = width - 0.02 * width;
  const faceHigh = high - 2 * batten;
  const canvas = document?.createElement?.('canvas') ?? null;
  let texture = null;
  if (canvas) {
    canvas.width = SIGN.pixelsWide;
    canvas.height = Math.max(16, Math.round(SIGN.pixelsWide * (faceHigh / faceWide)));
    texture = new CanvasTexture(canvas);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.colorSpace = SRGBColorSpace;
  }
  const faceMaterial = texture ? new MeshBasicMaterial({ name: 'sign-face', map: texture, fog: false, toneMapped: false }) : materials.plain;
  const face = new Mesh(new PlaneGeometry(faceWide, faceHigh), faceMaterial);
  face.name = 'sign-face';
  face.position.z = 0.002;
  face.layers.set(SIGN.layer); // drawn by renderSignFaces, not with the world
  if (texture) liveFaces += 1;
  group.add(face);
  let shown = null;
  let disposed = false;
  const setText = (next) => {
    const words = String(next ?? '');
    if (words === shown) return;
    shown = words;
    if (canvas && texture) { paint(canvas, words, look); texture.needsUpdate = true; }
  };
  setText(text);
  return {
    group, board, face, width, height: high, kind,
    triangles: out.positions.length / 9 + 2,
    get text() { return shown; },
    setText,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (texture) liveFaces -= 1;
      board.geometry.dispose(); face.geometry.dispose(); if (texture) { texture.dispose(); faceMaterial.dispose(); }
    },
  };
}

let liveFaces = 0; // painted signs made and not yet disposed: with none, renderSignFaces draws nothing

// 2026-12-06 (the owner): the grey box ('screen'): a face alone, `width` across and 0.42 of that high (or `height`), its
// origin at the middle of its bottom edge.
function createScreen(materials, { text, width, height, look, document }) {
  const high = height ?? width * 0.42;
  const group = new Group();
  group.name = 'sign-screen';
  const canvas = document?.createElement?.('canvas') ?? null;
  let texture = null;
  if (canvas) {
    canvas.width = SIGN.pixelsWide;
    canvas.height = Math.max(16, Math.round(SIGN.pixelsWide * (high / width)));
    texture = new CanvasTexture(canvas);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.colorSpace = SRGBColorSpace;
  }
  const faceMaterial = texture ? new MeshBasicMaterial({ name: 'sign-face', map: texture, transparent: true, fog: false, toneMapped: false }) : materials.plain;
  const face = new Mesh(new PlaneGeometry(width, high), faceMaterial);
  face.name = 'sign-face';
  face.position.y = high / 2;
  face.layers.set(SIGN.layer);
  if (texture) liveFaces += 1;
  group.add(face);
  let shown = null;
  let disposed = false;
  const setText = (next) => {
    const words = String(next ?? '');
    if (words === shown) return;
    shown = words;
    if (canvas && texture) { paint(canvas, words, look); texture.needsUpdate = true; }
  };
  setText(text);
  return {
    group, board: null, face, width, height: high, kind: 'screen',
    triangles: 2,
    get text() { return shown; },
    setText,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (texture) liveFaces -= 1;
      face.geometry.dispose(); if (texture) { texture.dispose(); faceMaterial.dispose(); }
    },
  };
}

// 2026-12-06 (the owner): the shuriken of a word ('star'): a steel star across `width` at its tips (its points on the
// diagonals, so the seal has room across), and over its hub a round paper seal with the word, on the faces' layer.
function createStar(materials, { text, width, look, document }) {
  const out = shurikenInto(bucket(), { radius: width / Math.SQRT2 * 0.98, inner: 0.52, hub: 0.5, hole: 0.1, thick: look.thick * 2 });
  const group = new Group();
  group.name = 'sign-star';
  const board = new Mesh(geometryFrom(out), materials.plain);
  board.name = 'sign-board';
  group.add(board);
  const seal = (width * look.seal) / 2;
  const canvas = document?.createElement?.('canvas') ?? null;
  let texture = null;
  if (canvas) {
    canvas.width = SIGN.pixelsWide;
    canvas.height = SIGN.pixelsWide;
    texture = new CanvasTexture(canvas);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.colorSpace = SRGBColorSpace;
  }
  const faceMaterial = texture ? new MeshBasicMaterial({ name: 'sign-face', map: texture, fog: false, toneMapped: false }) : materials.plain;
  const face = new Mesh(new CircleGeometry(seal, 40), faceMaterial);
  face.name = 'sign-face';
  face.position.z = width * look.thick + 0.002;
  face.layers.set(SIGN.layer);
  if (texture) liveFaces += 1;
  group.add(face);
  let shown = null;
  let disposed = false;
  const setText = (next) => {
    const words = String(next ?? '');
    if (words === shown) return;
    shown = words;
    if (canvas && texture) { paint(canvas, words, look); texture.needsUpdate = true; }
  };
  setText(text);
  return {
    group, board, face, width, height: width, kind: 'star',
    triangles: out.positions.length / 9 + 40,
    get text() { return shown; },
    setText,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (texture) liveFaces -= 1;
      board.geometry.dispose(); face.geometry.dispose(); if (texture) { texture.dispose(); faceMaterial.dispose(); }
    },
  };
}

/**
 * Draws the signs' faces (SIGN.layer) over the frame already on the screen, at the screen's resolution: after the
 * world's pass (ps1/pipeline.js). The depth is cleared first, so a face shows over what stands before it.
 */
export function renderSignFaces(renderer, scene, camera) {
  if (liveFaces <= 0) return false;
  const mask = camera.layers.mask;
  const autoClear = renderer.autoClear;
  const background = scene.background;
  camera.layers.set(SIGN.layer);
  renderer.autoClear = false;
  scene.background = null;
  renderer.setRenderTarget(null);
  renderer.clearDepth();
  renderer.render(scene, camera);
  scene.background = background;
  renderer.autoClear = autoClear;
  camera.layers.mask = mask;
  return true;
}
