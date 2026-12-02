import { DataTexture, NearestFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { PALETTE, hexToBytes } from '../palette.js';
import { createRandom, hash2, valueNoise2 } from '../util/random.js';

// Procedural, tileable, low-resolution textures. They are generated in code so no image
// decoding is needed on any platform, and so a future port can regenerate them from the seed.
// All are power-of-two, at most 64 px, nearest filtered, without mipmaps (PS1 VRAM style).

const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const wrap = (v, p) => ((v % p) + p) % p;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const add = (c, v) => [c[0] + v, c[1] + v, c[2] + v];

function canvas(w, h) {
  const data = new Uint8Array(w * h * 4);
  return {
    w,
    h,
    data,
    set(x, y, c, a = 255) {
      const i = (wrap(y, h) * w + wrap(x, w)) * 4;
      data[i] = clampByte(c[0]);
      data[i + 1] = clampByte(c[1]);
      data[i + 2] = clampByte(c[2]);
      data[i + 3] = clampByte(a);
    },
    get(x, y) {
      const i = (wrap(y, h) * w + wrap(x, w)) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    },
  };
}

export function toTexture(c, name) {
  const t = new DataTexture(c.data, c.w, c.h, RGBAFormat, UnsignedByteType);
  t.name = name;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

const C = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, hexToBytes(v)]));

// Coursed sandstone blocks, bevelled, with grain, pits and lichen.
function sandstone(seed) {
  const W = 64;
  const H = 64;
  const c = canvas(W, H);
  const r = createRandom(seed);
  const offsets = [0, 8, 4, 12, 2, 10, 6, 14];
  const tints = Array.from({ length: 8 * 4 }, () => [r.range(0.9, 1.1), r.range(-0.06, 0.06)]);
  for (let y = 0; y < H; y++) {
    const row = Math.floor(y / 8);
    const ly = y % 8;
    for (let x = 0; x < W; x++) {
      const o = offsets[row];
      const lx = (x + o) % 16;
      const block = Math.floor(wrap(x + o, 64) / 16);
      const [bright, warm] = tints[row * 4 + block];
      let col = scale(mix(C.sandstone, warm > 0 ? C.laterite : C.sandstoneLight, Math.abs(warm)), bright);
      const n = valueNoise2(x / 4, y / 4, 16, seed) - 0.5;
      col = add(col, n * 28);
      if (ly === 1) col = add(col, 14);
      if (ly === 7) col = add(col, -18);
      if (lx === 1) col = add(col, 6);
      if (lx === 15) col = add(col, -10);
      const lichen = valueNoise2(x / 8, y / 8, 8, seed + 1);
      if (lichen > 0.7) col = mix(col, C.lichen, 0.45);
      if (r.chance(0.035)) col = scale(col, 0.72);
      if (lx === 0 || ly === 0) col = C.mortar;
      c.set(x, y, col);
    }
  }
  return c;
}

// Rosette diaper relief, the carved pattern that covers Angkor's walls. Embossed by height.
function relief(seed) {
  const W = 64;
  const c = canvas(W, W);
  const height = (x, y) => {
    x = wrap(x, W);
    y = wrap(y, W);
    if (x % 16 === 0 || y % 16 === 0) return 0.7;
    const lx = (x % 16) - 8;
    const ly = (y % 16) - 8;
    const rr = Math.hypot(lx, ly);
    const th = Math.atan2(ly, lx);
    if (rr < 1.6) return 1.5;
    if (rr < 4.6 + 1.6 * Math.cos(4 * th)) return 1;
    if (rr > 6.2 && rr < 6.9) return 0;
    return 0.35;
  };
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const h = height(x, y);
      const slope = height(x - 1, y - 1) - height(x + 1, y + 1);
      let col = scale(C.sandstone, 0.82 + 0.14 * h);
      col = add(col, slope * 26 + (valueNoise2(x / 4, y / 4, 16, seed) - 0.5) * 22);
      if (valueNoise2(x / 8, y / 8, 8, seed + 3) > 0.74) col = mix(col, C.lichen, 0.35);
      c.set(x, y, col);
    }
  }
  return c;
}

// Rows of carved pseudo-glyphs: the "original language inscribed in stone" of the lore.
// Not a real script. The grooves are written with alpha 0, which the inscription material
// uses as its glow mask.
function inscription(seed) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  const groove = glyphGrooves(r, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      let col = scale(C.sandstoneLight, 0.92);
      col = add(col, (valueNoise2(x / 4, y / 4, 16, seed) - 0.5) * 16);
      const g = groove[y * W + x];
      const lit = !g && groove[wrap(y - 1, W) * W + wrap(x - 1, W)];
      if (lit) col = scale(col, 1.16);
      if (g) col = scale(col, 0.5);
      c.set(x, y, col, g ? 0 : 255);
    }
  }
  return c;
}

/**
 * Round 255: the writing that covers everything under the world (the trees, the roots): rows of the same invented
 * glyphs as the inscriptions, pale on a grey that the vertex colour tints. Legible as writing, not as words.
 */
export function writingTexture(seed = 29) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  const groove = glyphGrooves(r, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      let col = add([150, 154, 158], (valueNoise2(x / 4, y / 8, 16, seed) - 0.5) * 26);
      if (groove[y * W + x]) col = add(col, 52);
      c.set(x, y, col);
    }
  }
  return toTexture(c, 'writing');
}

// Rows of invented glyphs on a W-pixel square, as a mask (1 where a stroke is).
function glyphGrooves(r, W) {
  // Rounded letter bodies with a "hair" stroke on top: Brahmic-flavoured, but invented.
  const span = (g, y, x0, x1) => {
    for (let x = x0; x <= x1; x++) g[y][x] = 1;
  };
  const col = (g, x, y0, y1) => {
    for (let y = y0; y <= y1; y++) g[y][x] = 1;
  };
  const bodies = [
    (g) => (col(g, 0, 2, 5), col(g, 4, 2, 5), span(g, 6, 1, 3)), // u
    (g) => (span(g, 2, 1, 3), col(g, 0, 3, 5), col(g, 4, 3, 5), span(g, 6, 1, 3)), // o
    (g) => (span(g, 2, 1, 3), col(g, 0, 3, 6), col(g, 4, 3, 6)), // n
    (g) => (col(g, 0, 2, 5), col(g, 4, 2, 5), col(g, 2, 3, 5), span(g, 6, 1, 1), span(g, 6, 3, 3)), // double loop
    (g) => (span(g, 2, 1, 3), col(g, 0, 3, 5), col(g, 4, 3, 5), span(g, 6, 1, 3), (g[4][2] = 1)), // o with dot
    (g) => (span(g, 2, 0, 3), col(g, 4, 3, 4), span(g, 5, 1, 3), (g[6][0] = 1)), // hook
  ];
  const hairs = [
    (g, c) => ((g[0][c] = 1), (g[1][c] = 1)),
    (g, c) => ((g[0][c] = 1), (g[0][Math.min(4, c + 1)] = 1), (g[1][c] = 1)),
    (g, c) => ((g[1][c] = 1), (g[0][Math.max(0, c - 1)] = 1)),
  ];
  const glyphs = Array.from({ length: 16 }, () => {
    const g = Array.from({ length: 7 }, () => new Array(5).fill(0));
    r.pick(bodies)(g);
    r.pick(hairs)(g, r.pick([0, 2, 4]));
    return g;
  });
  const groove = new Uint8Array(W * W);
  for (let row = 0; row < 6; row++) {
    const y0 = 2 + row * 10;
    for (let col = 0; col < 9; col++) {
      if (r.chance(0.08)) continue;
      const g = r.pick(glyphs);
      const x0 = 1 + col * 7;
      for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) if (g[gy][gx]) groove[(y0 + gy) * W + x0 + gx] = 1;
    }
  }
  return groove;
}

function laterite(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      let col = add(C.laterite, (valueNoise2(x / 2, y / 2, 16, seed) - 0.5) * 30);
      col = add(col, (valueNoise2(x / 4, y / 4, 8, seed + 2) - 0.5) * 30);
      if (y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 8) % 16 === 0) col = scale(col, 0.7);
      c.set(x, y, col);
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = r.int(0, W - 1);
    const y = r.int(0, W - 1);
    c.set(x, y, C.lateriteDark);
    if (r.chance(0.5)) c.set(x + 1, y, C.lateriteDark);
  }
  return c;
}

function roofTiles(seed) {
  const W = 32;
  const c = canvas(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const ly = y % 4;
      let col = add(C.roof, (valueNoise2(x / 4, y / 4, 8, seed) - 0.5) * 24);
      if (ly === 0) col = scale(col, 0.62);
      if (ly === 1) col = scale(col, 1.12);
      if ((x + (Math.floor(y / 4) % 2) * 2) % 4 === 0) col = scale(col, 0.85);
      if (valueNoise2(x / 8, y / 8, 4, seed + 5) > 0.68) col = mix(col, C.moss, 0.35);
      c.set(x, y, col);
    }
  }
  return c;
}

function grass(seed) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const n1 = valueNoise2(x / 8, y / 8, 8, seed);
      const n2 = valueNoise2(x / 2, y / 2, 32, seed + 1);
      let col = mix(C.grass, C.grassDry, n1 * 0.55);
      col = add(col, (n2 - 0.5) * 30);
      if (r.chance(0.06)) col = scale(C.leafLight, 1.05);
      if (r.chance(0.05)) col = scale(C.leafDark, 1.1);
      if (r.chance(0.015)) col = C.dirt;
      c.set(x, y, col);
    }
  }
  return c;
}

function water(seed) {
  const W = 32;
  const c = canvas(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const n = valueNoise2(x / 4, y / 4, 8, seed);
      const wave = Math.sin(((x + n * 6) / W) * Math.PI * 4 + (y / W) * Math.PI * 2);
      let col = add(C.water, (n - 0.5) * 18);
      if (wave > 0.82) col = mix(col, C.waterLight, 0.6);
      c.set(x, y, col);
    }
  }
  return c;
}

// Palm trunk: ring scars and a diamond pattern.
function bark(seed) {
  const W = 32;
  const c = canvas(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const ly = y % 4;
      let col = add(C.palmTrunk, (valueNoise2(x / 4, y / 4, 8, seed) - 0.5) * 22);
      if (ly === 0) col = C.palmTrunkDark;
      if (ly === 1) col = add(col, 16);
      if ((x + (Math.floor(y / 4) % 2) * 4) % 8 === 0 && ly > 1) col = scale(col, 0.75);
      c.set(x, y, col);
    }
  }
  return c;
}

// Strangler-fig root: long fibres.
function rootBark(seed) {
  const W = 32;
  const c = canvas(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const streak = valueNoise2(x / 2, y / 8, 16, seed);
      let col = mix(C.rootDark, C.root, streak);
      col = add(col, (valueNoise2(x / 4, y / 4, 8, seed + 1) - 0.5) * 20);
      c.set(x, y, col);
    }
  }
  return c;
}

// Canopy leaf clusters.
function leaves(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) c.set(x, y, add(C.leafDark, (valueNoise2(x / 4, y / 4, 8, seed) - 0.5) * 16));
  for (let i = 0; i < 46; i++) {
    const cx = r.int(0, W - 1);
    const cy = r.int(0, W - 1);
    const col = mix(C.leaf, C.leafLight, r.next() * 0.7);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = (dx * dx) / 9 + (dy * dy) / 4;
        if (d > 1) continue;
        c.set(cx + dx, cy + dy, scale(col, d > 0.6 ? 0.78 : 1 + (dy < 0 ? 0.08 : 0)));
      }
    }
  }
  return c;
}

// Palm frond: midrib up the centre (u = 0.5), leaflets angled towards the tip (v = 1).
function frond(seed) {
  const W = 32;
  const H = 64;
  const c = canvas(W, H);
  const r = createRandom(seed);
  for (let i = 0; i < W * H; i++) c.data[i * 4 + 3] = 0;
  for (let y0 = 2; y0 < H - 2; y0 += 3) {
    const t = y0 / H;
    const len = 15 * Math.pow(Math.sin(Math.PI * (0.06 + 0.9 * t)), 0.6);
    for (const side of [-1, 1]) {
      const tone = r.range(0, 0.6);
      const steps = Math.ceil(len * 2);
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const x = Math.round(15.5 + side * (1 + k * len));
        const y = Math.round(y0 + k * len * 0.45);
        if (y >= H) continue;
        const col = scale(mix(C.leaf, C.leafLight, tone + k * 0.3), r.range(0.9, 1.05));
        c.set(x, y, col);
        if (k < 0.65) c.set(x, y + 1, scale(col, 0.85));
      }
    }
  }
  for (let y = 0; y < H - 2; y++) {
    c.set(15, y, C.rachis);
    c.set(16, y, scale(C.rachis, 0.85));
  }
  return c;
}

// Grass tuft blades for crossed-quad billboards.
function tuft(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let i = 0; i < W * W; i++) c.data[i * 4 + 3] = 0;
  for (let b = 0; b < 16; b++) {
    const x0 = r.range(4, 28);
    const lean = r.range(-8, 8);
    const h = r.range(14, 30);
    const tone = r.next();
    for (let y = 0; y < h; y++) {
      const k = y / h;
      const x = Math.round(x0 + lean * k * k);
      const col = mix(scale(C.leafDark, 1.1), mix(C.leaf, C.grassDry, tone * 0.6), k);
      c.set(x, y, col);
      if (k < 0.4) c.set(x + 1, y, scale(col, 0.85));
    }
  }
  return c;
}


// Thitpok (Tetrameles) bark: pale, smooth, faint vertical streaks and lichen patches.
function thitpok(seed) {
  const W = 32;
  const c = canvas(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      let col = add(C.thitpok, (valueNoise2(x / 2, y / 8, 16, seed) - 0.5) * 26);
      col = add(col, (valueNoise2(x / 4, y / 4, 8, seed + 1) - 0.5) * 12);
      const lichen = valueNoise2(x / 8, y / 8, 4, seed + 2);
      if (lichen > 0.68) col = mix(col, C.thitpokLichen, 0.7);
      if (lichen < 0.2) col = scale(col, 0.86);
      c.set(x, y, col);
    }
  }
  return c;
}

/** Embossed relief from a height function h(x, y) with y running top-down; writes upright. */
function emboss(W, H, h, seed, base, { grain = 18, groove = 0.25, moss = 0.4, mossAt = 0.72 } = {}) {
  const c = canvas(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = h(x, y);
      const slope = h(x - 1, y - 1) - h(x + 1, y + 1);
      let col = scale(base, 0.62 + 0.32 * Math.min(v, 1.4));
      col = add(col, slope * 52 + (valueNoise2(x / 4, y / 4, W / 4, seed) - 0.5) * grain);
      if (v < groove) col = scale(col, 0.82);
      if (valueNoise2(x / 8, y / 8, W / 8, seed + 3) > mossAt) col = mix(col, C.moss, moss);
      c.set(x, H - 1 - y, col);
    }
  }
  return c;
}

// Two niches, each with a standing devata: tiara, head, torso, flared skirt, on a plinth.
function devata(seed) {
  const W = 64;
  const h = (x, y) => {
    x = wrap(x, W);
    y = wrap(y, W);
    const lx = x % 32;
    const cx = 15.5;
    if (y >= 58 || lx === 0 || lx === 31) return 0.75; // frame and base course
    if (y >= 54) return Math.abs(((lx + 2) % 6) - 3) < 1.5 ? 1 : 0.6; // plinth rosettes
    const arch = Math.hypot(lx - cx, Math.max(0, 14 - y) * 1.2);
    if (arch > 12.5 || lx < 3 || lx > 28) return 0.8; // the niche's raised border
    let v = 0.2; // recess
    const dx = Math.abs(lx - cx);
    if (y >= 6 && y <= 10 && dx <= 3 && (dx + y) % 2 === 0) v = 1.1; // tiara points
    if (Math.hypot(lx - cx, y - 13) <= 3) v = 1.2; // head
    if (y >= 16 && y <= 29 && dx <= 3.5 - (y - 16) * 0.08) v = 1; // torso
    if (y >= 17 && y <= 23 && lx >= cx + 3 && lx <= cx + 5 - (y - 17) * 0.2) v = 0.95; // raised arm
    if (y >= 12 && y <= 17 && Math.abs(lx - (cx + 5)) <= 1) v = 1.05; // flower held up
    if (y >= 29 && y <= 50 && dx <= 3 + (y - 29) * 0.28) v = 0.9 + ((y - 29) % 4 === 0 ? -0.25 : 0); // pleated skirt
    if (y > 50 && y < 54 && dx <= 4) v = 0.85; // feet
    return v;
  };
  return emboss(W, W, h, seed, C.stoneGrey);
}

// A serene carved face (Bayon style) for one side of a face tower: diadem, lowered eyelids,
// broad nose, smiling lips, long earlobes.
function face(seed) {
  const W = 64;
  const h = (x, y) => {
    x = Math.min(63, Math.max(0, x));
    y = Math.min(63, Math.max(0, y));
    const fx = (x - 31.5) / 19;
    const fy = (y - 33) / 25;
    const inFace = fx * fx + fy * fy <= 1;
    if (y < 5) return Math.abs((x % 8) - 4) < 2 - y * 0.3 ? 1.1 : 0.3; // crown points
    if (y >= 5 && y <= 10) return (x % 6 < 3 ? 1.05 : 0.85) * (Math.abs(x - 31.5) < 26 ? 1 : 0.6); // diadem beads
    if (!inFace) {
      const ear = Math.abs(Math.abs(x - 31.5) - 24) <= 2.2 && y >= 22 && y <= 50;
      return ear ? 0.9 : 0.35;
    }
    let v = 0.75 + 0.2 * (1 - fx * fx - fy * fy);
    const ex = Math.abs(x - 31.5);
    if (y >= 20 && y <= 21 && ex >= 5 && ex <= 15) v = 1.05; // brows
    if (y >= 25 && y <= 27 && ex >= 6 && ex <= 14) v = y === 27 ? 0.2 : 1; // lowered lids, slit below
    if (y >= 22 && y <= 39 && ex <= 1.6 + (y - 22) * 0.12) v = 1.35; // nose ridge
    else if (y >= 28 && y <= 39 && x > 31.5 && ex <= 3 + (y - 22) * 0.14) v = 0.45; // shadow beside the nose
    if (y >= 38 && y <= 40 && ex <= 5) v = y === 40 ? 0.3 : 1.1; // nostrils
    const smile = 46 - (ex * ex) / 18;
    if (ex <= 9 && Math.abs(y - smile) <= 0.6) v = 0.2; // lip line, corners up
    if (ex <= 7.5 && y > smile && y <= smile + 2.5) v = 1.05; // lower lip
    if (ex <= 7.5 && y < smile && y >= smile - 1.8) v = 0.95; // upper lip
    return v;
  };
  return emboss(W, W, h, seed, C.stoneGrey, { grain: 12, moss: 0.3, mossAt: 0.8 });
}

// Forest floor: leaf litter, moss and bare earth.
function litter(seed) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const n = valueNoise2(x / 8, y / 8, 8, seed);
      let col = mix(C.litter, C.moss, smoothstepT(0.55, 0.8, n) * 0.7);
      col = add(col, (valueNoise2(x / 2, y / 2, 32, seed + 1) - 0.5) * 26);
      c.set(x, y, col);
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = r.int(0, W - 1);
    const y = r.int(0, W - 1);
    const col = scale(mix(C.litterLight, C.dirt, r.next()), r.range(0.85, 1.15));
    c.set(x, y, col);
    c.set(x + 1, y, scale(col, 0.9));
    if (r.chance(0.5)) c.set(x, y + 1, scale(col, 0.8));
  }
  return c;
}

// Round 133 (Micromort Mountain): wind-packed snow, white with a blue shadow in the pits and a few glints.
function snow(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const n = valueNoise2(x / 6, y / 6, 6, seed);
      const m = valueNoise2(x / 2, y / 2, 16, seed + 1);
      c.set(x, y, mix([226, 234, 246], [246, 249, 252], n * 0.6 + m * 0.4));
    }
  }
  for (let i = 0; i < 36; i++) c.set(r.int(0, W - 1), r.int(0, W - 1), [150, 172, 205]); // blue pits
  for (let i = 0; i < 20; i++) c.set(r.int(0, W - 1), r.int(0, W - 1), [255, 255, 255]); // glints
  return c;
}

// Grey mountain rock in leaning strata, with cracks and a little lichen.
function rock(seed) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const band = valueNoise2(x / 24, (y + x * 0.35) / 3, 0, seed);
      const n = valueNoise2(x / 4, y / 4, 16, seed + 1);
      let col = mix([96, 92, 90], [150, 144, 138], band * 0.7 + n * 0.3);
      col = add(col, (valueNoise2(x, y, 64, seed + 2) - 0.5) * 22);
      c.set(x, y, col);
    }
  }
  for (let i = 0; i < 10; i++) {
    let x = r.int(0, W - 1);
    let y = r.int(0, W - 1);
    for (let k = 0; k < r.int(6, 16); k++) {
      c.set(x, y, [58, 56, 56]);
      x += r.int(-1, 1);
      y += r.int(0, 1);
    }
  }
  for (let i = 0; i < 40; i++) c.set(r.int(0, W - 1), r.int(0, W - 1), [128, 138, 96]); // lichen
  return c;
}

// Round 246: wind-rippled sand, for the desert. Ripples run across the texture and waver; a few darker grains.
function sand(seed) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const waver = valueNoise2(x / 16, y / 16, 4, seed) * 6;
      const ripple = Math.sin(((y + waver) / W) * Math.PI * 2 * 8);
      let col = mix(C.sand, C.sandDark, 0.22 - 0.22 * ripple);
      col = add(col, (valueNoise2(x / 2, y / 2, 32, seed + 1) - 0.5) * 16);
      if (r.chance(0.02)) col = scale(C.sandDark, 0.9);
      c.set(x, y, col);
    }
  }
  return c;
}

// Round 250: the layered rock of a canyon's wall: level beds of pale, buff and dark stone, each of its own
// thickness, their edges a little uneven, with grain and a few fallen blocks' dark notches. The texture is laid on a
// wall with its rows by height, so the beds run level along the wall, as they do in a canyon.
function strata(seed) {
  const W = 64;
  const c = canvas(W, W);
  const r = createRandom(seed);
  const beds = [];
  for (let y = 0; y < W;) {
    const thick = r.int(3, 9);
    beds.push({ from: y, to: y + thick, col: [C.strataLight, C.strataBuff, C.strataDark][r.int(0, 2)], soft: r.chance(0.5) });
    y += thick;
  }
  beds[beds.length - 1].to = W;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const yy = wrap(y + Math.round((valueNoise2(x / 8, 0, 8, seed) - 0.5) * 2), W);
      const bed = beds.find((b) => yy >= b.from && yy < b.to);
      let col = scale(bed.col, yy === bed.to - 1 ? 0.8 : 1);
      if (bed.soft) col = add(col, (valueNoise2(x / 3, yy / 2, 22, seed + 1) - 0.5) * 18);
      col = add(col, (valueNoise2(x, y, 64, seed + 2) - 0.5) * 16);
      c.set(x, y, col);
    }
  }
  for (let i = 0; i < 12; i++) { const [x, y] = [r.int(0, W - 2), r.int(0, W - 3)]; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]) c.set(x + a, y + b, scale(C.strataDark, 0.62)); }
  return c;
}

// Thatch: straw laid down the roof in courses, each course's lower edge in shadow, the strands of uneven colour.
function thatch(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  const strands = Array.from({ length: W }, () => r.range(0.86, 1.14));
  for (let y = 0; y < W; y++) {
    const course = y % 8;
    for (let x = 0; x < W; x++) {
      let col = scale(mix(C.thatch, C.thatchDark, valueNoise2(x / 4, y / 8, 8, seed) * 0.35), strands[x]);
      if (course === 7) col = scale(col, 0.58);
      if (course === 6) col = scale(col, 0.8);
      if (course === 0) col = scale(col, 1.12);
      if (r.chance(0.04)) col = scale(C.thatchDark, 0.9);
      c.set(x, y, col);
    }
  }
  return c;
}

// Wattle and daub in a timber frame: one tile is a bay of a wall, a storey high. Posts at the bay's sides, a rail at
// its top and bottom and one across the middle, a brace across one half, pale daub between, stained towards the ground.
function daub(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      let col = add(C.daub, (valueNoise2(x / 4, y / 4, 8, seed) - 0.5) * 22);
      col = scale(col, 1 - 0.16 * (y / W) ** 2); // y runs down the wall: the foot is stained
      if (r.chance(0.03)) col = scale(col, 0.86);
      const post = x < 2 || x >= W - 2;
      const rail = y < 2 || y >= W - 2 || (y >= 14 && y < 16);
      const brace = y > 16 && y < W - 2 && Math.abs((x - 3) - (y - 16) * 1.9) < 1.3;
      if (post || rail || brace) col = add(C.timber, (valueNoise2(x / 2, y / 2, 16, seed + 3) - 0.5) * 18);
      c.set(x, y, col);
    }
  }
  return c;
}

// Cobbles: rounded stones in offset rows, dark in the joints, a little moss in some of them.
function cobble(seed) {
  const W = 32;
  const c = canvas(W, W);
  const r = createRandom(seed);
  const tints = Array.from({ length: 64 }, () => r.range(0.82, 1.14));
  for (let y = 0; y < W; y++) {
    const row = Math.floor(y / 4);
    for (let x = 0; x < W; x++) {
      const lx = (x + (row % 2) * 2) % 4;
      const ly = y % 4;
      let col = scale(C.cobble, tints[(row * 8 + Math.floor((x + (row % 2) * 2) / 4)) % 64]);
      col = add(col, (valueNoise2(x / 2, y / 2, 16, seed) - 0.5) * 14);
      if (lx === 0 || ly === 0) col = valueNoise2(x / 8, y / 8, 4, seed + 2) > 0.66 ? mix(C.cobbleDark, C.moss, 0.5) : C.cobbleDark;
      else if (lx === 1 && ly === 1) col = scale(col, 1.12);
      c.set(x, y, col);
    }
  }
  return c;
}

// Round 259: the road's ten surfaces. The road changes its look by neighbourhood (server/src/road/graph.js
// `clusterOf`): each texture is one tile of road, x across it (its two edges are the road's verges) and y along it,
// tiling along y. 32 px over the track's 1.6 m.
const RW = 32;
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const wrapDist = (a, b, p) => { const d = Math.abs(a - b) % p; return Math.min(d, p - d); };

// The nearest and second-nearest of `points` ([[x, y], ...]) to (x, y), on the tile wrapped round: { i, d1, d2 }.
function cells(points, x, y) {
  let d1 = Infinity;
  let d2 = Infinity;
  let i = 0;
  points.forEach(([px, py], k) => {
    const d = Math.hypot(wrapDist(x, px, RW), wrapDist(y, py, RW));
    if (d < d1) { d2 = d1; d1 = d; i = k; } else if (d < d2) d2 = d;
  });
  return { i, d1, d2 };
}
const scatter = (r, n) => Array.from({ length: n }, () => [r.range(0, RW), r.range(0, RW)]);
// Grass creeping in at the verges, thinner towards the middle of the road.
function verge(c, x, y, seed, green = rgb(0x5d7a3a)) {
  const edge = Math.min(x, RW - 1 - x);
  const n = valueNoise2(x / 2, y / 2, 16, seed);
  return edge < 3 && n > 0.35 + edge * 0.18 ? add(green, (n - 0.5) * 40) : null;
}

// 0. A cart track: packed earth, two ruts worn by wheels, stones kicked up, grass at the verges.
function roadRutted(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    let col = add(rgb(0x8a6a48), (valueNoise2(x / 4, y / 4, 8, seed) - 0.5) * 34);
    const rut = Math.min(Math.abs(x - 8.5), Math.abs(x - 23.5));
    if (rut < 2) col = scale(col, 0.7 + 0.12 * rut);
    if (rut >= 2 && rut < 3) col = scale(col, 1.1);
    if (r.chance(0.04)) col = rgb(0xb8a990);
    c.set(x, y, verge(c, x, y, seed + 1) ?? col);
  }
  return c;
}

// 1. Golden bricks in running bond, laid across the road, with a darker gold in the joints.
function roadGoldBrick(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  const tints = Array.from({ length: 64 }, () => r.range(0.86, 1.12));
  for (let y = 0; y < RW; y++) {
    const row = Math.floor(y / 4);
    for (let x = 0; x < RW; x++) {
      const bx = x + (row % 2) * 4;
      const brick = Math.floor(bx / 8) % 4;
      let col = scale(rgb(0xe0b030), tints[row * 4 + brick]);
      col = add(col, (valueNoise2(x / 2, y / 2, 16, seed) - 0.5) * 18);
      const lx = bx % 8;
      const ly = y % 4;
      if (ly === 1 && lx > 0) col = add(col, 22); // the light on each brick's near edge
      if (lx === 0 || ly === 0) col = rgb(0x8c6418);
      if (x === 0 || x === RW - 1) col = rgb(0x6e4c12);
      c.set(x, y, col);
    }
  }
  return c;
}

// 2. Flagstones: big uneven slabs of blue-grey stone, moss in the joints.
function roadFlagstone(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  const points = scatter(r, 7);
  const tints = points.map(() => [r.range(0.85, 1.1), r.range(-12, 12)]);
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    const { i, d1, d2 } = cells(points, x, y);
    const [bright, warm] = tints[i];
    let col = scale(rgb(0x7f8890), bright);
    col = [col[0] + warm, col[1], col[2] - warm];
    col = add(col, (valueNoise2(x / 2, y / 2, 16, seed) - 0.5) * 22);
    if (d2 - d1 < 1.1) col = valueNoise2(x / 4, y / 4, 8, seed + 3) > 0.5 ? rgb(0x4f6a2e) : rgb(0x3a3e40);
    else if (d2 - d1 < 2) col = scale(col, 0.85);
    c.set(x, y, col);
  }
  return c;
}

// 3. A boardwalk: planks across the road on two dark runners, gaps between, a nail at each end.
function roadBoardwalk(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  const tints = Array.from({ length: 8 }, () => [r.range(0.82, 1.15), r.range(-2, 2) | 0]);
  for (let y = 0; y < RW; y++) {
    const plank = Math.floor(y / 4);
    const [bright, shift] = tints[plank];
    for (let x = 0; x < RW; x++) {
      const grain = valueNoise2(x / 6, y * 2, 16, seed + plank) - 0.5;
      let col = scale(add(rgb(0x9a6a3c), grain * 40), bright);
      if (y % 4 === 3) col = rgb(0x24180e); // the gap between two planks
      else if ((x === 3 + shift || x === RW - 4 + shift) && y % 4 === 1) col = rgb(0x30302e); // nails
      else if (y % 4 === 0) col = scale(col, 1.12);
      if (x < 1 || x > RW - 2) col = rgb(0x3e2a18);
      c.set(x, y, col);
    }
  }
  return c;
}

// 4. Terracotta bricks in herringbone. Bricks of two units by one (a unit 4 px), in staircases: in column i a brick
// lying along (i - 1..i) and one standing (rows i + 1..i + 2), repeated every four rows. 64 px so that it tiles.
function roadHerringbone(seed) {
  const W = 64;
  const c = canvas(W, W);
  const brickAt = (px, py) => {
    const i = Math.floor(px / 4);
    const j = Math.floor(py / 4);
    const row = j - i + 1;
    const q = ((row % 4) + 4) % 4;
    const stair = Math.floor(row / 4);
    // wrapped to the tile's 16 units, so the pattern's ids repeat with it
    const k = q === 0 ? i - 1 : i;
    return `${q < 2 ? 'h' : 'v'}${((k % 16) + 16) % 16},${((stair % 4) + 4) % 4}`;
  };
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const id = brickAt(x, y);
    let h = 0;
    for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    let col = scale(rgb(0xb4562f), 0.82 + 0.3 * hash2(h, 0, seed));
    col = add(col, (valueNoise2(x / 4, y / 4, 16, seed) - 0.5) * 16);
    if (brickAt(x - 1, y) !== id || brickAt(x, y - 1) !== id) col = rgb(0x5e3424);
    if (x < 2 || x > W - 3) col = rgb(0x4a2a1c);
    c.set(x, y, col);
  }
  return c;
}

// 5. Old slate laid with runes: dark stone, and lines of a pale blue light cut into it.
function roadRunes(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  const glyph = new Set();
  // Each 8 by 8 slab of the middle has a glyph of three or four strokes.
  for (let gy = 0; gy < 4; gy++) for (let gx = 1; gx < 3; gx++) {
    const ox = gx * 8 + 2;
    const oy = gy * 8 + 2;
    const strokes = r.int(3, 4);
    for (let s = 0; s < strokes; s++) {
      const [x0, y0] = [ox + r.int(0, 3), oy + r.int(0, 3)];
      const horizontal = r.chance(0.5);
      const length = r.int(2, 4);
      for (let k = 0; k < length; k++) glyph.add(horizontal ? `${x0 + k},${y0}` : `${x0},${y0 + k}`);
    }
  }
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    let col = add(rgb(0x2e3440), (valueNoise2(x / 2, y / 2, 16, seed) - 0.5) * 18);
    if (y % 8 === 0 || x === 4 || x === RW - 5) col = rgb(0x1a1e26);
    if (glyph.has(`${x},${y}`)) col = rgb(0x8ef0ff);
    else if (glyph.has(`${x - 1},${y}`) || glyph.has(`${x + 1},${y}`) || glyph.has(`${x},${y - 1}`) || glyph.has(`${x},${y + 1}`)) col = mix(col, rgb(0x3aa8c8), 0.45);
    if (x < 4 || x > RW - 5) col = add(rgb(0x3c4250), (valueNoise2(x, y, 32, seed + 1) - 0.5) * 20);
    c.set(x, y, col);
  }
  return c;
}

// 6. A mosaic: small square tesserae, a band of teal and ochre at each verge and a field of white with a
// diamond of terracotta down the middle.
function roadMosaic(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    const tx = Math.floor(x / 2);
    const ty = Math.floor(y / 2);
    const edge = Math.min(tx, 15 - tx);
    const diamond = Math.abs(tx - 7.5) + Math.abs((ty % 8) - 3.5);
    let col;
    if (edge === 0) col = rgb(0x1f7a78);
    else if (edge === 1) col = (ty % 2 ? rgb(0xd9a441) : rgb(0x1f7a78));
    else if (diamond < 3) col = rgb(0xb24a2a);
    else if (diamond < 4) col = rgb(0x2a2a2a);
    else col = rgb(0xe8e0cc);
    col = scale(col, 0.9 + 0.2 * hash2(tx, ty, seed));
    if (x % 2 === 0 || y % 2 === 0) col = scale(col, 0.62); // the grout
    if (r.chance(0.02)) col = scale(col, 0.75);
    c.set(x, y, col);
  }
  return c;
}

// 7. River pebbles: round pale stones set close in dark grit, each lit on its upper side.
function roadPebbles(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  const points = scatter(r, 26);
  const tints = points.map(() => r.pick([rgb(0xd8d4cc), rgb(0xbfb8ac), rgb(0xa8a4a0), rgb(0xcab49a), rgb(0x8f9aa0)]));
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    const { i, d1, d2 } = cells(points, x, y);
    const [px, py] = points[i];
    const rim = d2 - d1;
    let col = tints[i];
    const dy = ((y - py + RW * 1.5) % RW) - RW / 2;
    const dx = ((x - px + RW * 1.5) % RW) - RW / 2;
    col = scale(col, 1.08 - 0.06 * dy - 0.03 * dx);
    if (rim < 1.3) col = add(rgb(0x3a352e), (valueNoise2(x, y, 32, seed) - 0.5) * 20);
    c.set(x, y, verge(c, x, y, seed + 2, rgb(0x4e6a34)) ?? col);
  }
  return c;
}

// 8. Obsidian with embers: black glassy plates and an orange glow in the cracks between them.
function roadObsidian(seed) {
  const c = canvas(RW, RW);
  const r = createRandom(seed);
  const points = scatter(r, 9);
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    const { i, d1, d2 } = cells(points, x, y);
    const rim = d2 - d1;
    let col = add(rgb(0x1c1824), (hash2(i, 3, seed) - 0.5) * 16);
    if ((x + y + i) % 9 === 0 && rim > 3) col = rgb(0x4a4058); // a glint on the glass
    if (rim < 0.8) col = rgb(0xffb02a);
    else if (rim < 1.6) col = rgb(0xd0461a);
    else if (rim < 2.4) col = mix(col, rgb(0x6a1a10), 0.6);
    c.set(x, y, col);
  }
  return c;
}

// 9. Pearl hexagons: pale lilac tiles in a honeycomb, each with a sheen across it.
function roadPearl(seed) {
  const c = canvas(RW, RW);
  // Hexagon centres on a lattice that tiles 32 by 32: columns 8 px apart, rows 8 px, odd columns half a row down.
  const points = [];
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) points.push([col * 8 + 4, row * 8 + (col % 2) * 4 + 2]);
  const tints = points.map((p, k) => [rgb(0xd9c8f0), rgb(0xc8d8f0), rgb(0xf0d0e0), rgb(0xe6e0f6)][Math.floor(hash2(k, 7, seed) * 4)]);
  for (let y = 0; y < RW; y++) for (let x = 0; x < RW; x++) {
    const { i, d1, d2 } = cells(points, x, y);
    const [px, py] = points[i];
    const dx = ((x - px + RW * 1.5) % RW) - RW / 2;
    const dy = ((y - py + RW * 1.5) % RW) - RW / 2;
    let col = scale(tints[i], 1.04 - 0.05 * (dx + dy) / 2);
    if (Math.abs(dx - dy) < 0.8 && d1 < 3) col = add(col, 30); // the sheen
    if (d2 - d1 < 1) col = rgb(0x6c5a88);
    c.set(x, y, col);
  }
  return c;
}

/** Round 259: the road's ten surfaces, in the order of a neighbourhood's `style` (graph.js clusterOf). */
export const ROAD_SURFACES = Object.freeze(['rutted', 'goldBrick', 'flagstone', 'boardwalk', 'herringbone', 'runes', 'mosaic', 'pebbles', 'obsidian', 'pearl']);
const ROAD_MAKERS = { rutted: roadRutted, goldBrick: roadGoldBrick, flagstone: roadFlagstone, boardwalk: roadBoardwalk, herringbone: roadHerringbone, runes: roadRunes, mosaic: roadMosaic, pebbles: roadPebbles, obsidian: roadObsidian, pearl: roadPearl };

/** The ten road textures as raw tiles ({ w, h, data }), for tests and previews. */
export function roadTiles(seed = 7) {
  return ROAD_SURFACES.map((name, k) => ({ name, tile: ROAD_MAKERS[name](seed + 30 + k) }));
}

const smoothstepT = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createTextures(seed = 7) {
  return {
    sandstone: toTexture(sandstone(seed + 1), 'sandstone'),
    relief: toTexture(relief(seed + 2), 'relief'),
    inscription: toTexture(inscription(seed + 3), 'inscription'),
    laterite: toTexture(laterite(seed + 4), 'laterite'),
    roof: toTexture(roofTiles(seed + 5), 'roof'),
    grass: toTexture(grass(seed + 6), 'grass'),
    water: toTexture(water(seed + 7), 'water'),
    bark: toTexture(bark(seed + 8), 'bark'),
    root: toTexture(rootBark(seed + 9), 'root'),
    leaves: toTexture(leaves(seed + 10), 'leaves'),
    frond: toTexture(frond(seed + 11), 'frond'),
    tuft: toTexture(tuft(seed + 12), 'tuft'),
    thitpok: toTexture(thitpok(seed + 13), 'thitpok'),
    devata: toTexture(devata(seed + 14), 'devata'),
    face: toTexture(face(seed + 15), 'face'),
    litter: toTexture(litter(seed + 16), 'litter'),
    snow: toTexture(snow(seed + 17), 'snow'),
    rock: toTexture(rock(seed + 18), 'rock'),
    // Round 246: the desert's ground, and what the villages and towns of the road are built of.
    sand: toTexture(sand(seed + 19), 'sand'),
    thatch: toTexture(thatch(seed + 20), 'thatch'),
    daub: toTexture(daub(seed + 21), 'daub'),
    cobble: toTexture(cobble(seed + 22), 'cobble'),
    strata: toTexture(strata(seed + 23), 'strata'), // round 250
    ...Object.fromEntries(roadTiles(seed).map(({ name, tile }, k) => [`road${k}`, toTexture(tile, `road-${name}`)])), // round 259
  };
}
