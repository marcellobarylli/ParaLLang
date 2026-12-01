// Round 246: villages and towns on the endless landscape. Pure and deterministic, as the landscape is: a settlement
// is a function of the seed and the place, nothing is stored, and the server, the map and the 3D level read the same
// one. This file knows no three.js and imports nothing; terrain.js hands it the hash and the land's own heights.
//
// Where they are. The plane is cut into regions of TOWNS.region graph cells a side. A region may hold one settlement
// (a hashed draw), a village or a town, on a rectangle of whole cells that keeps TOWNS.margin cells from the region's
// edge, so two settlements never touch. A few hashed rectangles are tried and the first one on ground that is dry,
// below the highlands and flat enough (the heights at its crossings and between them differ by no more than
// TOWNS.relief) is taken; a region with no such ground has no settlement. The region round the origin always tries
// for a village, two or three sites from the start.
//
// What it does to the land. Under a settlement the ground is drawn towards one level (the mean of those heights),
// keeping TOWNS.keep of its own shape, and over TOWNS.skirt metres round it the land comes back to its own
// (`settle`). The fractal landscape is still what decides where a settlement can be; the settlement then levels its
// own plot.
//
// What it does to the graph (graph.js; round 255: at 1x, and wider see graph.js's `spacing`). Every cell of the
// rectangle has its site at the cell's middle, so the sites
// are the crossings of a square grid of streets one cell apart. Inside the rectangle the ways are the grid: every
// two crossings side by side are joined by a straight street, and no diagonal. At the rectangle's edge nothing is
// rewired: the ways out are the ones the landscape's own rule gives a site (natural ways where the ground is easy,
// the forced way north or east), drawn straight from the crossing.
//
// What stands there (`layoutOf`): streets, houses along both sides of each street (set back, with the corners left
// open so a camera can turn round a crossing), a shrine at one corner of a village, a temple in the middle of a
// block of a town, wells, market stalls, and strips of fields round a village. Positions only: the level's builder
// (aesthetic/src/scene/town.js) and the map's painter (client/src/roadMap.js) give them their look, and the ground
// under each comes from the terrain they are handed.

export const TOWNS = Object.freeze({
  cell: 88, // metres between two crossings, at every spacing of the graph (round 255: at 1x also the graph's cell)
  region: 8, // cells a side: one settlement at most in each
  margin: 1, // cells a settlement keeps from its region's edge
  chance: 0.86, // of a region trying for a settlement
  townShare: 0.45, // of those, the ones that try for a town
  tries: 16, // rectangles tried in a region; a town that finds no ground in the first three quarters tries as a village
  sizes: Object.freeze({ village: Object.freeze([[2, 2], [3, 2], [2, 3]]), town: Object.freeze([[3, 3], [4, 3], [3, 4], [4, 4]]) }), // crossings across and down
  relief: Object.freeze({ village: 13, town: 20 }), // metres the ground may differ by before it is levelled
  dry: 2.5, // every sampled height is at least this far over the water
  high: 35, // and no higher: the highlands and the snow have no settlements
  keep: 0.13, // the share of its own shape the ground keeps under a settlement
  pad: 24, // metres beyond the outer streets that are levelled as the streets are (the outer houses stand there)
  skirt: 80, // metres over which the land comes back to its own
  fields: Object.freeze({ reach: 62, strip: 22, gap: 5 }), // a village's fields: how far out, a strip's width, the gap before them
  street: Object.freeze({ village: 3.4, town: 5.4 }), // metres wide
  corner: 19, // metres from a crossing along a street before the first house
  pitch: Object.freeze({ village: 11.5, town: 8.4 }), // metres from one house to the next along a street
  house: Object.freeze({ village: 0.78, town: 0.93 }), // the chance that a plot has a house
});

const FIRST = ['Little', 'Great', 'Upper', 'Nether', 'Lower', 'Much', 'Long', 'Old', 'High', 'Middle', 'Far', 'Cold', 'Lesser', 'Outer', 'Steeple'];
const STEMS = ['Wattle', 'Bumble', 'Gristle', 'Mud', 'Puddle', 'Nettle', 'Thimble', 'Crumb', 'Dither', 'Mumble', 'Tuffet', 'Marrow', 'Bodkin', 'Goose', 'Turnip', 'Hag', 'Ember', 'Wobble', 'Scrag', 'Pester', 'Quibble', 'Fumble', 'Snood', 'Hobble', 'Cobble', 'Twaddle', 'Yarrow', 'Ladle', 'Ferret', 'Parsnip', 'Tallow', 'Kettle', 'Mitten', 'Pocket'];
const ENDINGS = ['ford', 'wick', 'by', 'thorpe', 'ham', 'ton', 'combe', 'mere', 'stead', 'bury', 'worth', 'ley', 'hurst', 'den', 'holt', 'stoke', 'well', 'bridge'];
const STREETS = ['Pudding', 'Tallow', 'Gristle', 'Candle', 'Fish', 'Thimble', 'Goose', 'Cabbage', 'Ledger', 'Bell', 'Tanner\'s', 'Cooper\'s', 'Baker\'s', 'Weaver\'s', 'Chandler\'s', 'Short', 'Crooked', 'Old', 'Mill', 'Ditch', 'Mutton', 'Turnip', 'Inkpot', 'Lantern', 'Button', 'Kettle', 'Ferret', 'Mustard', 'Clerk\'s', 'Sixpenny', 'Hatter\'s'];
const STREET_KINDS = Object.freeze({ village: ['Lane', 'Row', 'Way', 'Lane'], town: ['Street', 'Gate', 'Row', 'Alley', 'Street'] });

const pick = (list, value) => list[Math.min(list.length - 1, Math.floor(value * list.length))];
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/**
 * The settlements of a landscape.
 *
 *   seed, hash          the landscape's seed and terrain.js's hash
 *   heightAt(x, z)      the land's own height, before any settlement levels it
 *   biomeAt(x, z)       the biome of a point (a settlement keeps out of BIOMES[...].settled === false)
 *   settles(biome)      whether a biome can hold a settlement
 *   open(x, z)          round 250: whether a settlement may stand at a point (none in a chasm plateau's canyons)
 *
 * Returns:
 *
 *   ofCell(i, j)        the settlement whose crossing the graph cell (i, j) is, or null
 *   near(x, z)          the settlement whose levelled ground or fields reach (x, z), or null
 *   settle(x, z, h)     the height at (x, z) once its settlement, if any, has levelled the land's own height `h`
 *   openAt(x, z)        whether something may grow there: 2 outside what a settlement has built, 1 in its gardens, 0 not
 *   groundAt(x, z)      what the settlement has made of the ground there: null, or { kind: 'street', paved },
 *                       { kind: 'field', crop } (0 corn, 1 greens, 2 ploughed), { kind: 'yard' } (inside it)
 *   layoutOf(town)      its streets, houses, features and fields (see the top of the file)
 *   piecesIn(x0, z0, x1, z1)  the houses and features whose middle lies in that box, and the streets cut to it
 *   inBox(x0, z0, x1, z1)     the settlements that reach into the box
 *
 * A settlement is { id, kind: 'village' | 'town', name, i0, j0, w, h (crossings across and down), level, x0, z0,
 * x1, z1 (its outer crossings), cols, rows (its streets' names), main: [a, b] (the crossing its shrine or temple
 * square is at), biome }.
 */
export function createTowns({ seed, hash, heightAt, biomeAt = null, settles = () => true, open = () => true }) {
  const { cell, region, margin } = TOWNS;
  const regions = new Map();
  const layouts = new Map();
  const keyOf = (ri, rj) => (ri + 32768) * 65536 + (rj + 32768);
  const regionOf = (i) => Math.floor((i + region / 2) / region);

  function named(ri, rj, kind, w, h) {
    const draw = (k) => hash(ri * 7 + k * 13, rj * 11 - k * 5, seed + 720 + k);
    const stem = `${pick(STEMS, draw(1))}${pick(ENDINGS, draw(2))}`;
    const name = draw(3) < (kind === 'town' ? 0.3 : 0.62) ? `${pick(FIRST, draw(4))} ${stem}` : stem;
    // Street names: a walk through the list by a step that shares no factor with its length, so none repeats.
    const start = Math.floor(draw(5) * STREETS.length);
    const step = [7, 11, 13, 17][Math.floor(draw(6) * 4)];
    const kinds = STREET_KINDS[kind];
    const street = (n) => `${STREETS[(start + n * step) % STREETS.length]} ${kinds[Math.floor(draw(7 + n) * kinds.length)]}`;
    return { name, cols: Object.freeze(Array.from({ length: w }, (unused, a) => street(a))), rows: Object.freeze(Array.from({ length: h }, (unused, b) => street(w + b))) };
  }

  // The ground under a rectangle of crossings: { level, relief } (the mean of its heights, and how far they differ),
  // or null when a settlement cannot stand there: water, high ground, or ground that differs by more than `most`.
  function groundOf(i0, j0, w, h, most, dry = TOWNS.dry, top = TOWNS.high) {
    let [low, high, sum, count] = [Infinity, -Infinity, 0, 0];
    for (let a = -1; a <= 2 * w - 1; a += 1) {
      for (let b = -1; b <= 2 * h - 1; b += 1) {
        const [x, z] = [(i0 + 0.5 + a / 2) * cell, (j0 + 0.5 + b / 2) * cell];
        const y = heightAt(x, z);
        if (y < dry || y > top || !open(x, z)) return null;
        low = Math.min(low, y);
        high = Math.max(high, y);
        if (high - low > most) return null;
        sum += y;
        count += 1;
      }
    }
    return { level: Math.max(sum / count, TOWNS.dry + 0.5), relief: high - low };
  }

  function found(ri, rj, kind, i0, j0, w, h, level) {
    const [x0, z0, x1, z1] = [(i0 + 0.5) * cell, (j0 + 0.5) * cell, (i0 + w - 0.5) * cell, (j0 + h - 0.5) * cell];
    const [cx, cz] = [(i0 + w / 2) * cell, (j0 + h / 2) * cell];
    // The crossing the shrine stands at, or the temple's square: one of the middle ones.
    const main = [Math.min(w - 1, Math.floor(w / 2 - 0.01 + hash(ri, rj, seed + 706))), Math.min(h - 1, Math.floor(h / 2 - 0.01 + hash(rj, ri, seed + 707)))];
    return Object.freeze({ id: `${ri},${rj}`, kind, i0, j0, w, h, level, x0, z0, x1, z1, cx, cz, biome: biomeAt ? biomeAt(cx, cz) : null, main: Object.freeze(main), seed: (hash(ri, rj, seed + 708) * 2 ** 31) | 0, ...named(ri, rj, kind, w, h) });
  }

  // The village near the start: every rectangle of the origin's region that keeps a cell's width clear of the
  // origin's own cell (the road starts in open country) is looked at, and the flattest is taken. The land round the
  // origin is lifted clear of the water and its shape is gentle (terrain.js, TERRAIN.home), and every road should
  // have a village near its start, so the rule is looser here: any relief up to the highlands' height, and shallows
  // are filled in.
  function makeHome() {
    const [low, room] = [-region / 2 + margin, region - 2 * margin];
    let best = null;
    for (const [w, h] of TOWNS.sizes.village) {
      for (let i0 = low; i0 <= low + room - w; i0 += 1) {
        for (let j0 = low; j0 <= low + room - h; j0 += 1) {
          if (i0 <= 1 && i0 + w - 1 >= -1 && j0 <= 1 && j0 + h - 1 >= -1) continue;
          const ground = groundOf(i0, j0, w, h, 40, -9, 42);
          // The flattest; of two about as flat, the larger, and then the one a hashed draw prefers, so the village is
          // not always the smallest, nor always in one corner.
          const score = ground ? ground.relief - 2.5 * (w * h - 4) + 4 * hash(i0 * 3 + w, j0 * 5 + h, seed + 709) : Infinity;
          if (ground && (!best || score < best.score)) best = { score, i0, j0, w, h, level: ground.level };
        }
      }
    }
    return best ? found(0, 0, 'village', best.i0, best.j0, best.w, best.h, best.level) : null;
  }

  function make(ri, rj) {
    if (ri === 0 && rj === 0) return makeHome();
    if (hash(ri, rj, seed + 701) >= TOWNS.chance) return null;
    const wanted = hash(ri, rj, seed + 702) < TOWNS.townShare ? 'town' : 'village';
    const [lowI, lowJ] = [ri * region - region / 2 + margin, rj * region - region / 2 + margin];
    const room = region - 2 * margin;
    for (let k = 0; k < TOWNS.tries; k += 1) {
      const kind = wanted === 'town' && k >= TOWNS.tries * 0.75 ? 'village' : wanted;
      const sizes = TOWNS.sizes[kind];
      const [w, h] = sizes[Math.floor(hash(ri * 13 + k, rj * 17 - k, seed + 703) * sizes.length)];
      const i0 = lowI + Math.floor(hash(ri + k * 31, rj - k, seed + 704) * (room - w + 1));
      const j0 = lowJ + Math.floor(hash(ri + k, rj + k * 31, seed + 705) * (room - h + 1));
      if (!settles(biomeAt ? biomeAt((i0 + w / 2) * cell, (j0 + h / 2) * cell) : null)) continue;
      const ground = groundOf(i0, j0, w, h, TOWNS.relief[kind]);
      if (ground) return found(ri, rj, kind, i0, j0, w, h, ground.level);
    }
    return null;
  }

  let lastKey = NaN;
  let lastTown = null;
  function ofRegion(ri, rj) {
    if (ri < -32000 || ri > 32000 || rj < -32000 || rj > 32000) return null;
    const key = keyOf(ri, rj);
    if (key === lastKey) return lastTown;
    let town = regions.get(key);
    if (town === undefined) {
      if (regions.size >= 4000) regions.clear();
      town = make(ri, rj);
      regions.set(key, town);
    }
    lastKey = key;
    lastTown = town;
    return town;
  }

  function ofCell(i, j) {
    const town = ofRegion(regionOf(i), regionOf(j));
    return town && i >= town.i0 && i < town.i0 + town.w && j >= town.j0 && j < town.j0 + town.h ? town : null;
  }

  // How far (x, z) is outside the rectangle of a settlement's outer streets: 0 on and inside it.
  const outside = (town, x, z) => Math.hypot(Math.max(town.x0 - x, 0, x - town.x1), Math.max(town.z0 - z, 0, z - town.z1));
  const reach = TOWNS.pad + Math.max(TOWNS.skirt, TOWNS.fields.gap + TOWNS.fields.reach);

  // A point's own region is the only one whose settlement can reach it: the margin is wider than the reach.
  function near(x, z) {
    const town = ofRegion(regionOf(Math.floor(x / cell)), regionOf(Math.floor(z / cell)));
    return town && outside(town, x, z) < reach ? town : null;
  }

  function settle(x, z, h) {
    const town = ofRegion(regionOf(Math.floor(x / cell)), regionOf(Math.floor(z / cell)));
    if (!town) return h;
    const away = outside(town, x, z) - TOWNS.pad;
    if (away >= TOWNS.skirt) return h;
    const levelled = town.level + (h - town.level) * TOWNS.keep;
    return away <= 0 ? levelled : levelled + (h - levelled) * smooth(0, TOWNS.skirt, away);
  }

  function layoutOf(town) {
    if (layouts.has(town.id)) return layouts.get(town.id);
    if (layouts.size >= 200) layouts.clear();
    const draw = (a, b, k) => hash(a * 53 + k * 7, b * 59 - k * 3, town.seed + 800 + k);
    const village = town.kind === 'village';
    const width = TOWNS.street[town.kind];
    const xs = Array.from({ length: town.w }, (unused, a) => town.x0 + a * cell);
    const zs = Array.from({ length: town.h }, (unused, b) => town.z0 + b * cell);
    const streets = [];
    const houses = [];
    const features = [];
    // The corner plots of a crossing are open; a feature stands in one, 13 m or so out along each street.
    const cornerAt = (a, b, sx, sz, away = 12) => [xs[a] + sx * away, zs[b] + sz * away];
    const [ma, mb] = town.main;
    // The block the temple stands in the middle of (a town), next to the main crossing.
    const block = village ? null : [Math.min(ma, town.w - 2), Math.min(mb, town.h - 2)];
    const temple = block ? { x: xs[block[0]] + cell / 2, z: zs[block[1]] + cell / 2 } : null;
    // Which side of a street the temple's gate opens on: the houses there leave a gap for its approach.
    const approach = temple ? { a: block[0], b: block[1] } : null; // the street along z = zs[block[1]], from xs[a] to xs[a + 1]

    // One street between two crossings side by side, and the plots along both its sides. `along` is 'x' or 'z'.
    const lay = (ax, az, bx, bz, along, a, b) => {
      streets.push({ x0: ax, z0: az, x1: bx, z1: bz, width, paved: !village });
      const pitch = TOWNS.pitch[town.kind];
      const count = Math.floor((cell - 2 * TOWNS.corner) / pitch);
      const first = (cell - count * pitch) / 2 + pitch / 2;
      for (const side of [-1, 1]) {
        for (let n = 0; n < count; n += 1) {
          const k = (along === 'x' ? 0 : 500) + (side > 0 ? 250 : 0) + n * 10;
          if (draw(a, b, k) >= TOWNS.house[town.kind]) continue;
          const t = first + n * pitch;
          // The temple's approach crosses the middle plots on its side of its street.
          if (approach && along === 'x' && a === approach.a && b === approach.b && side > 0 && Math.abs(t - cell / 2) < 9) continue;
          const big = draw(a, b, k + 1);
          const w = village ? pitch * (0.6 + 0.24 * big) : pitch * (big < 0.12 ? 0.82 : 1);
          const d = village ? 5 + 2 * draw(a, b, k + 2) : 6.4 + 2.2 * draw(a, b, k + 2);
          const back = village ? width / 2 + 2.2 + 2.6 * draw(a, b, k + 3) : width / 2 + 1.1;
          const off = side * (back + d / 2);
          const [x, z] = along === 'x' ? [ax + t, az + off] : [ax + off, az + t];
          // `turn` is the way the front faces: towards the street.
          const turn = along === 'x' ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
          const storeys = village ? 1 : (draw(a, b, k + 4) < 0.22 ? 3 : 2);
          houses.push({
            x, z, w, d, turn, along, storeys,
            style: village ? (big > 0.9 ? 'barn' : 'cottage') : 'townhouse',
            wall: village ? 2.3 + 0.7 * draw(a, b, k + 5) + (big > 0.9 ? 0.9 : 0) : 2.7 * storeys + 0.4 * draw(a, b, k + 5),
            roof: village ? d * (0.62 + 0.2 * draw(a, b, k + 6)) : d * (0.42 + 0.16 * draw(a, b, k + 6)),
            gable: !village && draw(a, b, k + 7) < 0.3, // a gable to the street (a town's narrow fronts)
            tint: draw(a, b, k + 8),
            hue: draw(a, b, k + 9),
          });
        }
      }
    };
    for (let b = 0; b < town.h; b += 1) for (let a = 0; a + 1 < town.w; a += 1) lay(xs[a], zs[b], xs[a + 1], zs[b], 'x', a, b);
    for (let a = 0; a < town.w; a += 1) for (let b = 0; b + 1 < town.h; b += 1) lay(xs[a], zs[b], xs[a], zs[b + 1], 'z', a, b);

    // Which corner of a crossing a feature stands in: one that looks into the settlement where it can.
    const inward = (a, b, n = 0) => {
      const sx = a === town.w - 1 ? -1 : a === 0 ? 1 : (draw(a, b, 900 + n) < 0.5 ? -1 : 1);
      const sz = b === town.h - 1 ? -1 : b === 0 ? 1 : (draw(a, b, 901 + n) < 0.5 ? -1 : 1);
      return [sx, sz];
    };
    const crossings = [];
    for (let a = 0; a < town.w; a += 1) for (let b = 0; b < town.h; b += 1) crossings.push([a, b]);
    const others = crossings.filter(([a, b]) => a !== ma || b !== mb).sort((p, q) => draw(p[0], p[1], 910) - draw(q[0], q[1], 910));
    const featureAt = new Map(); // "a,b" -> the feature a crossing is known by
    const taken = new Set(); // "a,b,sx,sz": the corner plots that hold a feature
    const take = (a, b, sx, sz) => taken.add(`${a},${b},${sx},${sz}`);
    if (village) {
      const [sx, sz] = inward(ma, mb);
      take(ma, mb, sx, sz);
      const [x, z] = cornerAt(ma, mb, sx, sz, 14);
      features.push({ kind: 'shrine', x, z, turn: Math.atan2(-sx, -sz), size: 1 });
      featureAt.set(`${ma},${mb}`, 'shrine');
      const [wa, wb] = others[0];
      const [wx, wz] = inward(wa, wb);
      take(wa, wb, wx, wz);
      features.push({ kind: 'well', x: xs[wa] + wx * 13.5, z: zs[wb] + wz * 13.5, turn: draw(wa, wb, 920) * 6.28, size: 1 });
      featureAt.set(`${wa},${wb}`, 'well');
      // Haystacks behind the houses, in the middle of the blocks.
      for (let a = 0; a + 1 < town.w; a += 1) {
        for (let b = 0; b + 1 < town.h; b += 1) {
          const stacks = 2 + Math.floor(draw(a, b, 930) * 3);
          for (let n = 0; n < stacks; n += 1) features.push({ kind: 'haystack', x: xs[a] + cell * (0.3 + 0.4 * draw(a, b, 931 + n * 3)), z: zs[b] + cell * (0.3 + 0.4 * draw(a, b, 932 + n * 3)), turn: draw(a, b, 933 + n * 3) * 6.28, size: 0.8 + 0.5 * draw(a, b, 934 + n * 3) });
        }
      }
    } else {
      // The temple, in the middle of its block, its gate towards the street along the block's low-z side.
      features.push({ kind: 'temple', x: temple.x, z: temple.z, turn: Math.PI, size: 1 });
      features.push({ kind: 'lion', x: temple.x - 3.2, z: temple.z - 21, turn: Math.PI, size: 1 }, { kind: 'lion', x: temple.x + 3.2, z: temple.z - 21, turn: Math.PI, size: 1 });
      featureAt.set(`${ma},${mb}`, 'temple');
      // A fountain at the main crossing and market stalls at two others; a stone marker at the rest.
      const [fx, fz] = inward(ma, mb);
      take(ma, mb, fx, fz);
      features.push({ kind: 'fountain', x: xs[ma] + fx * 14.5, z: zs[mb] + fz * 14.5, turn: 0, size: 1 });
      others.forEach(([a, b], n) => {
        const [sx, sz] = inward(a, b);
        if (n < 4) take(a, b, sx, sz);
        if (n < 2) {
          for (let m = 0; m < 3; m += 1) features.push({ kind: 'stall', x: xs[a] + sx * (13.5 + (m === 1 ? 4.5 : 0)), z: zs[b] + sz * (13.5 + (m === 2 ? 4.5 : 0)), turn: Math.atan2(-sx, -sz) + (m - 1) * 0.5, size: 1, hue: draw(a, b, 940 + m) });
          featureAt.set(`${a},${b}`, 'market');
        } else if (n < 4) {
          features.push({ kind: 'stele', x: xs[a] + sx * 13, z: zs[b] + sz * 13, turn: Math.atan2(-sx, -sz), size: 1 });
        }
      });
    }

    // A house in the corner plots that are still open, so that a crossing has roofs round it and not only along
    // the streets that leave it. It stands 15 m out along both streets and faces one of them: the camera circles a
    // crossing at 9 m, and a walk that turns at a crossing is rounded off to pass about 9 m inside the corner
    // (client/src/scene/roadPath.js), so nothing in a corner plot stands nearer than 11 m to both streets. A corner plot outside a corner of the settlement is left open: a way may leave through it.
    crossings.forEach(([a, b]) => {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          if (taken.has(`${a},${b},${sx},${sz}`)) continue;
          const outX = (a === 0 && sx < 0) || (a === town.w - 1 && sx > 0);
          const outZ = (b === 0 && sz < 0) || (b === town.h - 1 && sz > 0);
          if (outX && outZ) continue;
          const k = 2000 + (sx > 0 ? 100 : 0) + (sz > 0 ? 50 : 0);
          if (draw(a, b, k) >= (village ? 0.62 : 0.9)) continue;
          const facesX = draw(a, b, k + 1) < 0.5; // its front is to the street that runs along x
          const w = village ? 6 + 1.6 * draw(a, b, k + 2) : 6.6 + 1.2 * draw(a, b, k + 2);
          const d = village ? 5 + 1.2 * draw(a, b, k + 3) : 6.2 + 1 * draw(a, b, k + 3);
          const storeys = village ? 1 : (draw(a, b, k + 4) < 0.3 ? 3 : 2);
          houses.push({
            x: xs[a] + sx * (village ? 15.6 : 15.4), z: zs[b] + sz * (village ? 15.6 : 15.4), w, d, storeys,
            along: facesX ? 'x' : 'z',
            turn: facesX ? (sz > 0 ? Math.PI : 0) : (sx > 0 ? -Math.PI / 2 : Math.PI / 2),
            style: village ? 'cottage' : 'townhouse',
            wall: village ? 2.3 + 0.7 * draw(a, b, k + 5) : 2.7 * storeys + 0.4 * draw(a, b, k + 5),
            roof: village ? d * (0.62 + 0.2 * draw(a, b, k + 6)) : d * (0.42 + 0.16 * draw(a, b, k + 6)),
            gable: !village && draw(a, b, k + 7) < 0.3,
            tint: draw(a, b, k + 8),
            hue: draw(a, b, k + 9),
          });
        }
      }
    });

    // Fields: strips round a village (and thinner round a town), each a rectangle with its long side pointing away.
    const fields = [];
    const { reach: far, strip, gap } = TOWNS.fields;
    const fieldChance = village ? 0.78 : 0.4;
    const band = (from, to, fixed, sign, along) => {
      const count = Math.floor((to - from) / strip);
      for (let n = 0; n < count; n += 1) {
        const k = (along === 'x' ? 1000 : 1200) + (sign > 0 ? 100 : 0) + n * 4;
        if (draw(count, n, k) >= fieldChance) continue;
        const length = far * (0.55 + 0.45 * draw(count, n, k + 1));
        const [s0, s1] = [from + n * strip + 1, from + (n + 1) * strip - 1];
        const [near0, far0] = [fixed + sign * (TOWNS.pad + gap), fixed + sign * (TOWNS.pad + gap + length)];
        const crop = Math.floor(draw(count, n, k + 2) * 3);
        fields.push(along === 'x'
          ? { x0: s0, x1: s1, z0: Math.min(near0, far0), z1: Math.max(near0, far0), crop }
          : { z0: s0, z1: s1, x0: Math.min(near0, far0), x1: Math.max(near0, far0), crop });
      }
    };
    band(town.x0 - TOWNS.pad, town.x1 + TOWNS.pad, town.z0, -1, 'x');
    band(town.x0 - TOWNS.pad, town.x1 + TOWNS.pad, town.z1, 1, 'x');
    band(town.z0 - TOWNS.pad, town.z1 + TOWNS.pad, town.x0, -1, 'z');
    band(town.z0 - TOWNS.pad, town.z1 + TOWNS.pad, town.x1, 1, 'z');

    const layout = Object.freeze({ streets, houses, features, fields, xs, zs, featureAt, temple });
    layouts.set(town.id, layout);
    return layout;
  }

  function groundAt(x, z) {
    const town = near(x, z);
    if (!town) return null;
    const away = outside(town, x, z);
    const half = TOWNS.street[town.kind] / 2;
    if (away <= half) {
      // On a street: within half its width of a line of the grid, between that line's outer crossings.
      const col = Math.round((x - town.x0) / cell);
      const row = Math.round((z - town.z0) / cell);
      const onCol = col >= 0 && col < town.w && Math.abs(x - (town.x0 + col * cell)) <= half && z >= town.z0 - half && z <= town.z1 + half;
      const onRow = row >= 0 && row < town.h && Math.abs(z - (town.z0 + row * cell)) <= half && x >= town.x0 - half && x <= town.x1 + half;
      if (onCol || onRow) return { kind: 'street', paved: town.kind === 'town', town };
    }
    if (away <= TOWNS.pad) return { kind: 'yard', town };
    for (const field of layoutOf(town).fields) if (x >= field.x0 && x <= field.x1 && z >= field.z0 && z <= field.z1) return { kind: 'field', crop: field.crop, town };
    return null;
  }

  // Whether something may grow at (x, z): 2 outside every settlement's built ground, 1 in a settlement's gardens
  // (behind the houses, away from the streets and from anything that stands there), 0 where something is built.
  function openAt(x, z) {
    const town = near(x, z);
    if (!town) return 2;
    const away = outside(town, x, z);
    const layout = layoutOf(town);
    if (away > TOWNS.pad) {
      for (const field of layout.fields) if (x >= field.x0 - 1 && x <= field.x1 + 1 && z >= field.z0 - 1 && z <= field.z1 + 1) return 0;
      return 2;
    }
    // The houses stand within `band` metres of a street's middle, on both sides of it.
    const band = TOWNS.street[town.kind] / 2 + 14.5;
    const nearX = Math.abs(x - (town.x0 + Math.min(town.w - 1, Math.max(0, Math.round((x - town.x0) / cell))) * cell));
    const nearZ = Math.abs(z - (town.z0 + Math.min(town.h - 1, Math.max(0, Math.round((z - town.z0) / cell))) * cell));
    if (nearX < band || nearZ < band) return 0;
    if (nearX < 20.5 && nearZ < 20.5) return 0; // the corner plots of a crossing, where a house or a feature stands further out
    for (const feature of layout.features) if (Math.hypot(x - feature.x, z - feature.z) < (feature.kind === 'temple' ? 27 : 5)) return 0;
    return 1;
  }

  /** The place of a crossing: "Pudding Lane at Tallow Row", and the feature it is known by, if any. */
  function crossingOf(town, i, j) {
    const [a, b] = [i - town.i0, j - town.j0];
    return { place: `${town.cols[a]} at ${town.rows[b]}`, feature: layoutOf(town).featureAt.get(`${a},${b}`) ?? null };
  }

  function inBox(x0, z0, x1, z1) {
    const found = [];
    const [r0, r1, s0, s1] = [regionOf(Math.floor((x0 - reach) / cell)), regionOf(Math.floor((x1 + reach) / cell)), regionOf(Math.floor((z0 - reach) / cell)), regionOf(Math.floor((z1 + reach) / cell))];
    for (let ri = r0; ri <= r1; ri += 1) {
      for (let rj = s0; rj <= s1; rj += 1) {
        const town = ofRegion(ri, rj);
        if (town && town.x0 - reach < x1 && town.x1 + reach > x0 && town.z0 - reach < z1 && town.z1 + reach > z0) found.push(town);
      }
    }
    return found;
  }

  function piecesIn(x0, z0, x1, z1) {
    const inside = (item) => item.x >= x0 && item.x < x1 && item.z >= z0 && item.z < z1;
    const out = { houses: [], features: [], streets: [] };
    for (const town of inBox(x0, z0, x1, z1)) {
      const layout = layoutOf(town);
      for (const house of layout.houses) if (inside(house)) out.houses.push({ ...house, town: town.kind });
      for (const feature of layout.features) if (inside(feature)) out.features.push({ ...feature, town: town.kind });
      for (const street of layout.streets) {
        // The part of the street inside the box (streets run along one axis, so the cut is a clamp).
        const [ax, bx, az, bz] = [Math.max(x0, Math.min(street.x0, street.x1)), Math.min(x1, Math.max(street.x0, street.x1)), Math.max(z0, Math.min(street.z0, street.z1)), Math.min(z1, Math.max(street.z0, street.z1))];
        const alongX = street.z0 === street.z1;
        if (alongX ? (bx > ax && street.z0 >= z0 && street.z0 < z1) : (bz > az && street.x0 >= x0 && street.x0 < x1)) out.streets.push({ ...street, x0: alongX ? ax : street.x0, x1: alongX ? bx : street.x1, z0: alongX ? street.z0 : az, z1: alongX ? street.z1 : bz });
      }
    }
    return out;
  }

  return Object.freeze({ ofCell, near, settle, groundAt, openAt, layoutOf, crossingOf, piecesIn, inBox });
}
