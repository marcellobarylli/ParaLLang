// Round 144: the graph of sites over the endless landscape (terrain.js). Pure and deterministic: the same seed gives
// the same sites and the same ways between them, on the server (which rules on moves) and in the web client (which
// draws them). Nothing is stored; any part of the graph can be asked for at any time.
//
// The landscape comes first and the graph is read off it:
//
//   site   The plane is cut into square cells. In each cell a handful of hashed points are tried, and the site is
//          the flattest one on dry ground. A cell with no dry point (open water) has no site.
//   way    Two sites in touching cells are joined when the ground between them is easy: little water, no steep
//          climb. Each way is the best of three gently bowed lines. At most one diagonal crosses a square of four
//          cells, so ways never cross.
//   forced Every site also keeps the cheaper of its two ways to the next site north and the next site east, however
//          hard: a ford through water, a pass over a ridge, or a ferry across the cells that have no site. So every
//          site has a way on, and a walk can never be boxed in.
//   town   Round 246: where the landscape has a village or a town (towns.js), the sites of its cells are not the
//          flattest points but the cells' middles: the crossings of its grid of streets. Inside it the ways are that
//          grid and nothing else: two crossings side by side are always joined, by a straight street, and none
//          diagonally. Its edge is hooked into the country by the rules above, unchanged: a crossing on the edge
//          has a way to a site outside wherever the ground between them is easy, and the forced ways hold as ever.
//          Those ways are drawn straight, and a diagonal leaves a settlement only from one of its four corners, so
//          no way runs through its houses.

//   spacing Round 255: the graph's cell is a property of a road (`road.spacing`, a developer's setting): 1, 2 or 2.5
//          times GRAPH.cell. A settlement keeps its streets TOWNS.cell apart at every spacing. At 1x its crossings are
//          cells of the graph, as above. Wider, the graph's own cells hold the sites of the open country (none stands
//          within GRAPH.keepOff of a settlement's outer streets, and no natural way runs through its houses), and a
//          settlement's crossings are sites of their own among them (ids `t:i,j`, in its streets' cells): joined by
//          their streets, and each country site within a cell of the settlement joined straight to its nearest crossing
//          on the settlement's edge (`hooks`). A forced way that would run through a settlement its site is hooked to
//          gives way to those hooks.

import { TERRAIN, hash } from './terrain.js';
import { TOWNS } from './towns.js';

export const GRAPH = Object.freeze({
  cell: 88, // metres: the side of a cell, and so about the distance between sites
  inset: 0.18, // a site keeps this share of a cell away from the cell's edge
  candidates: 10, // points tried per cell
  dry: 1.2, // a site stands at least this far above the water
  step: 8, // metres between the samples along a way
  easy: 0.12, // a natural way costs at most this much more than its length in cells (about half of all ways do)
  reach: 40, // how many cells a forced way may cross to find the next site
  cache: 6000, // entries kept per cache before it is emptied
  spacings: Object.freeze([1, 2, 2.5]), // round 255: a road's spacing, times `cell`
  // The owner (2026-12-05): a new road is laid out at 2.5 (220 m), the Hollow's spread, so its trees stand under the
  // sites. A save without `spacing` is a road from before and stays at 1x.
  defaultSpacing: 2.5,
  keepOff: 66, // round 255, wider spacings: metres a site of the open country keeps from a settlement's outer streets
  cluster: 50, // round 259: about how many cells (and so sites) a neighbourhood of the road's look holds
  surfaces: 10, // round 259: how many looks the road has (the web's textures.js ROAD_SURFACES)
});

/**
 * Round 259: the neighbourhoods of the road's look. The plane is cut into squares of about GRAPH.cluster cells, each
 * with a hashed centre in its middle 60%, and a point belongs to the nearest centre (so a neighbourhood's edge is
 * uneven, not the squares'). Its `style` (0 to GRAPH.surfaces - 1) comes from (3I + 5J) mod 10 through a shuffle of
 * the seed's: no two squares of a 3 by 3 block share one, so two neighbourhoods side by side always look different.
 * Pure, in metres: { key, style }.
 */
export function roadClusterAt(seed, cell, x, z) {
  const side = Math.sqrt(GRAPH.cluster) * cell;
  const [I0, J0] = [Math.floor(x / side), Math.floor(z / side)];
  let best = null;
  for (let dI = -1; dI <= 1; dI += 1) for (let dJ = -1; dJ <= 1; dJ += 1) {
    const [I, J] = [I0 + dI, J0 + dJ];
    const cx = (I + 0.2 + 0.6 * hash(I * 7 + 3, J, seed + 611)) * side;
    const cz = (J + 0.2 + 0.6 * hash(I, J * 7 + 5, seed + 612)) * side;
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (!best || d < best.d) best = { I, J, d };
  }
  const order = Array.from({ length: GRAPH.surfaces }, (unused, k) => k);
  for (let k = order.length - 1; k > 0; k -= 1) { const swap = Math.floor(hash(k, 17, seed + 613) * (k + 1)); [order[k], order[swap]] = [order[swap], order[k]]; }
  const n = GRAPH.surfaces;
  return { key: `${best.I},${best.J}`, style: order[(((3 * best.I + 5 * best.J) % n) + n) % n] };
}

/** Round 255: a road's spacing made whole: 1, 2 or 2.5 (anything else is 1, today's land). */
export const spacingOf = (value) => (GRAPH.spacings.includes(Number(value)) ? Number(value) : 1);

export const nodeId = (i, j) => `${i},${j}`;
/** Round 255: the id of a settlement's crossing on a graph wider than its streets: (i, j) is its cell of TOWNS.cell. */
export const crossingId = (i, j) => `t:${i},${j}`;
const isCrossingId = (id) => typeof id === 'string' && id.startsWith('t:');
/** [i, j] of a site's id (a crossing's are its streets' cell): numbers to hash with, or null. */
export function parseNodeId(id) {
  const match = /^(?:t:)?(-?\d{1,7}),(-?\d{1,7})$/.exec(String(id ?? ''));
  return match ? [Number(match[1]), Number(match[2])] : null;
}

const ORTHOGONAL = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function createGraph(terrain, { spacing: asked = 1 } = {}) {
  const { seed, heightAt, slopeAt, coverAt, biomeAt, plateauAt } = terrain;
  // Round 255: the side of this graph's cells (a road's spacing). At 1x a settlement's crossings are the graph's own
  // cells (`aligned`); wider, they are sites of their own among them.
  const spacing = spacingOf(asked);
  const cell = GRAPH.cell * spacing;
  // Round 250: a site on a chasm plateau says so (`plateau: true`); elsewhere a site is as it was.
  const onPlateau = (x, z) => (plateauAt && plateauAt(x, z) > 0.5 ? { plateau: true } : {});
  const towns = terrain.towns ?? null; // round 246
  const aligned = !towns || cell === TOWNS.cell;
  const townOf = (i, j) => (towns && aligned ? towns.ofCell(i, j) : null);
  const nodes = new Map();
  const edges = new Map();
  const forced = new Map();
  const hooks = new Map();
  const remember = (cache, key, value) => { if (cache.size >= GRAPH.cache) cache.clear(); cache.set(key, value); return value; };

  // Round 255, wider spacings: how far (x, z) is outside the rectangle of a settlement's outer crossings (0 inside).
  const gap = (town, x, z) => Math.hypot(Math.max(town.x0 - x, 0, x - town.x1), Math.max(town.z0 - z, 0, z - town.z1));
  // Whether a site of the open country may not stand at (x, z): too near a settlement's outer streets.
  const builtUp = (x, z) => { if (aligned) return false; const town = towns.near(x, z); return Boolean(town && gap(town, x, z) < GRAPH.keepOff); };
  // The settlement a line of points runs through (its streets and the houses along the outer ones), or null.
  const crossedTown = (points) => {
    if (aligned) return null;
    for (const [x, z] of points) { const town = towns.near(x, z); if (town && gap(town, x, z) < TOWNS.pad) return town; }
    return null;
  };

  // The k-th point tried for the site of cell (i, j).
  const tried = (i, j, k) => [
    (i + GRAPH.inset + (1 - 2 * GRAPH.inset) * hash(i * 31 + k, j, seed + 401)) * cell,
    (j + GRAPH.inset + (1 - 2 * GRAPH.inset) * hash(i, j * 31 + k, seed + 402)) * cell,
  ];
  /** Round 213: the points tried for the site of cell (i, j), in order: [[x, z], ...] (the web's wave shows them). */
  // Round 246: a settlement's cell tries one point, its crossing.
  const candidates = (i, j) => (townOf(i, j) ? [[(i + 0.5) * cell, (j + 0.5) * cell]] : Array.from({ length: GRAPH.candidates }, (unused, k) => tried(i, j, k)));

  // A crossing of a settlement as a site: the cell (i, j) of its streets (TOWNS.cell; at 1x also the graph's).
  function crossingNode(id, town, i, j, x, z) {
    const y = heightAt(x, z);
    const { place, feature } = towns.crossingOf(town, i, j);
    return Object.freeze({
      id, i, j, x, z, y, cover: coverAt(x, z, y), biome: biomeAt ? biomeAt(x, z) : null, ...onPlateau(x, z),
      town: Object.freeze({ id: town.id, kind: town.kind, name: town.name, place, feature, crossings: town.w * town.h }),
    });
  }

  /** The site of cell (i, j), or null when the cell has no dry ground. Wider than 1x: the open country's site. */
  function nodeAt(i, j) {
    const id = nodeId(i, j);
    if (nodes.has(id)) return nodes.get(id);
    // Round 246: a cell of a settlement has its site at its middle, a crossing of the streets.
    const town = townOf(i, j);
    if (town) return remember(nodes, id, crossingNode(id, town, i, j, (i + 0.5) * cell, (j + 0.5) * cell));
    let best = null;
    for (let k = 0; k < GRAPH.candidates; k += 1) {
      const [x, z] = tried(i, j, k);
      const y = heightAt(x, z);
      if (y < GRAPH.dry || builtUp(x, z)) continue;
      const score = slopeAt(x, z) * 10 + (y < 3 ? 0.6 : 0) + (y > 60 ? 1.5 : 0) + 0.2 * hash(i + k, j - k, seed + 403);
      if (!best || score < best.score) best = { score, x, z, y };
    }
    const node = best ? Object.freeze({ id, i, j, x: best.x, z: best.z, y: best.y, cover: coverAt(best.x, best.z, best.y), biome: biomeAt ? biomeAt(best.x, best.z) : null, ...onPlateau(best.x, best.z) }) : null; // `biome`: round 160
    return remember(nodes, id, node);
  }

  /** Round 255: a settlement's crossing at its streets' cell (i, j) on a graph wider than its streets, or null. */
  function crossingAt(i, j) {
    if (aligned) return null;
    const id = crossingId(i, j);
    if (nodes.has(id)) return nodes.get(id);
    const town = towns.ofCell(i, j);
    return remember(nodes, id, town ? crossingNode(id, town, i, j, (i + 0.5) * TOWNS.cell, (j + 0.5) * TOWNS.cell) : null);
  }

  const node = (id) => {
    const at = parseNodeId(id);
    if (!at) return null;
    return isCrossingId(id) ? crossingAt(at[0], at[1]) : nodeAt(at[0], at[1]);
  };

  // One line from a to b, bowed sideways by `bow` metres at its middle: its points and what the ground does to it.
  function line(a, b, bow) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.max(2, Math.ceil(length / GRAPH.step));
    const [nx, nz] = [-(b.z - a.z) / length, (b.x - a.x) / length];
    const points = [];
    let wet = 0;
    let steepest = 0;
    let climb = 0;
    let previous = null;
    for (let n = 0; n <= count; n += 1) {
      const t = n / count;
      const side = Math.sin(Math.PI * t) * bow;
      const x = a.x + (b.x - a.x) * t + nx * side;
      const z = a.z + (b.z - a.z) * t + nz * side;
      const y = heightAt(x, z);
      if (y < TERRAIN.waterY + 0.3) wet += 1;
      if (previous !== null) {
        const rise = Math.abs(y - previous) / (length / count);
        steepest = Math.max(steepest, rise);
        climb += Math.abs(y - previous);
      }
      previous = y;
      points.push([x, z]);
    }
    const wetShare = wet / (count + 1);
    // Round 255: the climb is counted per cell's length, so a wider graph's ways are as easy as 1x's.
    const extra = 5 * wetShare + 3 * Math.max(0, steepest - 0.45) + climb / (60 * spacing);
    return { points, length, wetShare, steepest, extra, cost: length / cell + extra };
  }

  /** The way between two sites as the ground allows it (whether or not the graph keeps it), or null. */
  function way(a, b) {
    if (!a || !b || a.id === b.id) return null;
    const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    if (edges.has(key)) return edges.get(key);
    const [from, to] = a.id < b.id ? [a, b] : [b, a];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    // Round 255: a way between a crossing and the open country on a wider graph (a hook) counts as between neighbours.
    const hook = !aligned && Boolean(a.town) !== Boolean(b.town);
    const adjacent = hook || (Math.abs(a.i - b.i) <= 1 && Math.abs(a.j - b.j) <= 1);
    // Round 246: two crossings of one settlement. Side by side they are joined by a street, whatever the ground;
    // across a block they are not joined at all.
    const sameTown = Boolean(a.town) && a.town.id === b.town?.id;
    if (sameTown && adjacent) {
      const street = a.i === b.i || a.j === b.j;
      const straight = line(from, to, 0);
      return remember(edges, key, Object.freeze({
        between: [from.id, to.id], kind: street ? 'street' : 'path', cost: street ? length / cell : Infinity, length: straight.length,
        natural: street, points: Object.freeze(straight.points.map((point) => Object.freeze(point))),
      }));
    }
    const bend = (hash(from.i * 7 + to.i, from.j * 7 + to.j, seed + 411) - 0.5) * 0.3 * length;
    // A way into a settlement runs straight to its crossing, so it comes in between the houses.
    const best = (a.town || b.town ? [0] : [bend, 0, -bend]).map((bow) => line(from, to, bow)).reduce((x, y) => (y.cost < x.cost ? y : x));
    const kind = !adjacent ? (best.wetShare > 0.2 ? 'ferry' : 'pass')
      : best.wetShare > 0.12 ? 'ford' : best.steepest > 0.6 ? 'pass' : 'path';
    // Round 255, wider spacings: a way of the open country through a settlement is not natural (`through` names it).
    const through = aligned || hook ? null : crossedTown(best.points);
    return remember(edges, key, Object.freeze({
      between: [from.id, to.id], kind, cost: best.cost, length: best.length,
      natural: adjacent && kind === 'path' && best.extra <= GRAPH.easy && !through,
      points: Object.freeze(best.points.map((point) => Object.freeze(point))),
      ...(aligned ? {} : { through: through?.id ?? null }),
    }));
  }

  function firstSite(i, j, di, dj) {
    for (let k = 1; k <= GRAPH.reach; k += 1) {
      const found = nodeAt(i + di * k, j + dj * k);
      if (found) return found;
    }
    return null;
  }

  /**
   * Round 255, wider spacings: the hooks of a settlement: [[crossing id, country site id]], each site of the open
   * country within a cell of its outer streets joined to the crossing on its edge nearest to it.
   */
  function hooksOf(town) {
    if (hooks.has(town.id)) return hooks.get(town.id);
    const edge = [];
    for (let a = 0; a < town.w; a += 1) {
      for (let b = 0; b < town.h; b += 1) if (a === 0 || b === 0 || a === town.w - 1 || b === town.h - 1) edge.push(crossingAt(town.i0 + a, town.j0 + b));
    }
    const out = [];
    const [i0, i1] = [Math.floor((town.x0 - cell) / cell), Math.floor((town.x1 + cell) / cell)];
    const [j0, j1] = [Math.floor((town.z0 - cell) / cell), Math.floor((town.z1 + cell) / cell)];
    for (let i = i0; i <= i1; i += 1) {
      for (let j = j0; j <= j1; j += 1) {
        const site = nodeAt(i, j);
        if (!site || gap(town, site.x, site.z) > cell) continue;
        const nearest = edge.reduce((x, y) => (Math.hypot(y.x - site.x, y.z - site.z) < Math.hypot(x.x - site.x, x.z - site.z) ? y : x));
        out.push(Object.freeze([nearest.id, site.id]));
      }
    }
    return remember(hooks, town.id, Object.freeze(out));
  }
  // The settlements whose hooks may reach a site of the open country.
  const townsBy = (a) => (aligned ? [] : towns.inBox(a.x - 2 * cell, a.z - 2 * cell, a.x + 2 * cell, a.z + 2 * cell));
  const hookedTo = (a, town) => hooksOf(town).some(([, site]) => site === a.id);

  // The forced way of a site: the cheaper of the ways to the next site north and the next site east. Round 255: on a
  // wider graph, not one through a settlement the site is hooked to (the hooks and its streets are the way on).
  function forcedOf(a) {
    if (forced.has(a.id)) return forced.get(a.id);
    const options = [firstSite(a.i, a.j, 0, 1), firstSite(a.i, a.j, 1, 0)].filter(Boolean)
      .filter((b) => { const through = way(a, b).through; return !through || !townsBy(a).some((town) => town.id === through && hookedTo(a, town)); });
    const best = options.map((b) => ({ b, cost: way(a, b).cost })).reduce((x, y) => (!x || y.cost < x.cost ? y : x), null);
    return remember(forced, a.id, best ? best.b.id : null);
  }

  // Which diagonal the square of cells with its low corner at (i, j) may hold: 0 for (i,j)-(i+1,j+1), 1 for the other.
  const diagonalOf = (i, j) => (hash(i, j, seed + 421) < 0.5 ? 0 : 1);

  /** The ids of the sites joined to `id` by a way, each once, in a fixed order. */
  function neighbours(id) {
    const a = node(id);
    if (!a) return [];
    const out = [];
    const add = (b) => { if (b && b.id !== a.id && !out.includes(b.id)) out.push(b.id); };
    // Round 255: a crossing on a wider graph: its streets, and the hooks of its settlement that end at it.
    if (!aligned && a.town) {
      for (const [di, dj] of ORTHOGONAL) { const b = crossingAt(a.i + di, a.j + dj); if (b && b.town.id === a.town.id) add(b); }
      const town = towns.ofCell(a.i, a.j);
      for (const [crossing, site] of hooksOf(town)) if (crossing === a.id) add(nodeAt(...parseNodeId(site)));
      return out;
    }
    for (const [di, dj] of ORTHOGONAL) {
      const b = nodeAt(a.i + di, a.j + dj);
      if (b && way(a, b).natural) add(b);
    }
    // The four squares that touch this cell, and the corner of each that lies across it.
    for (const [qi, qj, di, dj] of [[a.i, a.j, 1, 1], [a.i - 1, a.j - 1, -1, -1], [a.i - 1, a.j, -1, 1], [a.i, a.j - 1, 1, -1]]) {
      const kind = di === dj ? 0 : 1;
      if (diagonalOf(qi, qj) !== kind) continue;
      // Round 246: a diagonal touches a settlement only at one of its corners (the square's other two cells are
      // open country), so it leaves between no houses.
      if (towns && (townOf(a.i, a.j) || townOf(a.i + di, a.j + dj)) && (townOf(a.i + di, a.j) || townOf(a.i, a.j + dj))) continue;
      const b = nodeAt(a.i + di, a.j + dj);
      if (b && way(a, b).natural) add(b);
    }
    const mine = forcedOf(a);
    if (mine) add(node(mine));
    for (const [di, dj] of [[0, -1], [-1, 0]]) {
      const b = firstSite(a.i, a.j, di, dj);
      if (b && forcedOf(b) === a.id) add(b);
    }
    // Round 255: the hooks into the settlements round a site of the open country on a wider graph.
    for (const town of townsBy(a)) for (const [crossing, site] of hooksOf(town)) if (site === a.id) add(node(crossing));
    return out;
  }

  /** The way between two joined sites ({ between, kind, cost, length, points }), or null when they are not joined. */
  function edge(idA, idB) {
    if (!neighbours(idA).includes(idB)) return null;
    return way(node(idA), node(idB));
  }

  /** The points of the way from `idA` to `idB`, in walking order. */
  function pathPoints(idA, idB) {
    const found = edge(idA, idB);
    if (!found) return null;
    return found.between[0] === idA ? found.points : [...found.points].reverse();
  }

  // Round 255: the crossings of the settlements reaching into a box, on a graph wider than their streets.
  function crossingsIn(x0, z0, x1, z1) {
    if (aligned) return [];
    const out = [];
    for (const town of towns.inBox(x0, z0, x1, z1)) {
      for (let a = 0; a < town.w; a += 1) {
        for (let b = 0; b < town.h; b += 1) {
          const crossing = crossingAt(town.i0 + a, town.j0 + b);
          if (crossing.x >= x0 && crossing.x < x1 && crossing.z >= z0 && crossing.z < z1) out.push(crossing);
        }
      }
    }
    return out;
  }

  /** Every site whose cell lies within `cells` cells of (x, z). */
  function nodesNear(x, z, cells = 4) {
    const [ci, cj] = [Math.floor(x / cell), Math.floor(z / cell)];
    const out = [];
    for (let i = ci - cells; i <= ci + cells; i += 1) {
      for (let j = cj - cells; j <= cj + cells; j += 1) {
        const found = nodeAt(i, j);
        if (found) out.push(found);
      }
    }
    out.push(...crossingsIn((ci - cells) * cell, (cj - cells) * cell, (ci + cells + 1) * cell, (cj + cells + 1) * cell));
    return out;
  }

  /** Round 255: every site standing in the graph's cell (i, j): its own site, and on a wider graph the crossings there. */
  const sitesInCell = (i, j) => [nodeAt(i, j), ...crossingsIn(i * cell, j * cell, (i + 1) * cell, (j + 1) * cell)].filter(Boolean);

  // The start: the site of the origin's cell (dry by terrain.js's home rise), or the nearest one found.
  function start() {
    for (let ring = 0; ring <= 6; ring += 1) {
      for (let i = -ring; i <= ring; i += 1) {
        for (let j = -ring; j <= ring; j += 1) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
          const found = nodeAt(i, j);
          if (found) return found.id;
        }
      }
    }
    throw new Error(`The landscape of seed ${seed} has no dry ground near its origin.`);
  }

  const lengthOf = (points) => points.reduce((sum, point, n) => (n ? sum + Math.hypot(point[0] - points[n - 1][0], point[1] - points[n - 1][1]) : 0), 0);
  /**
   * Round 176: the shortest walk along the ways from `fromId` to `toId`, by the length of the ways walked (A*, the
   * straight distance as the estimate): the ids of the sites in walking order, both ends included. Null when either
   * site does not exist or no walk is found within `limit` sites looked at.
   */
  function route(fromId, toId, { limit = 4000, weigh = null } = {}) {
    const [a, b] = [node(fromId), node(toId)];
    if (!a || !b) return null;
    if (a.id === b.id) return [a.id];
    const guess = (n) => Math.hypot(n.x - b.x, n.z - b.z);
    const walked = new Map([[a.id, 0]]);
    const came = new Map();
    const open = [{ id: a.id, f: guess(a) }];
    const done = new Set();
    while (open.length && done.size < limit) {
      let best = 0;
      for (let k = 1; k < open.length; k += 1) if (open[k].f < open[best].f) best = k;
      const { id } = open.splice(best, 1)[0];
      if (done.has(id)) continue;
      if (id === b.id) {
        const path = [id];
        while (came.has(path[0])) path.unshift(came.get(path[0]));
        return path;
      }
      done.add(id);
      for (const next of neighbours(id)) {
        if (done.has(next)) continue;
        // Round 247: `weigh(id)` (1 or more) makes the way into a site that much longer: a walk goes round such sites
        // where it can, and through them where it must.
        const cost = walked.get(id) + lengthOf(pathPoints(id, next)) * (weigh ? Math.max(1, weigh(next)) : 1);
        if (cost >= (walked.get(next) ?? Infinity)) continue;
        walked.set(next, cost);
        came.set(next, id);
        open.push({ id: next, f: cost + guess(node(next)) });
      }
    }
    return null;
  }

  /**
   * Round 255: the site of this graph nearest to (x, z) (for a save moved over from another spacing): its own cell's
   * site or one round it, or a crossing there. Null only where no site stands for many cells (open sea).
   */
  function nearest(x, z) {
    for (let cells = 1; cells <= 6; cells += 1) {
      const found = nodesNear(x, z, cells);
      if (found.length) return found.reduce((p, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z) ? q : p));
    }
    return null;
  }

  /** Round 259: the neighbourhood of the road's look a site is in (roadClusterAt), or null for no such site. */
  function clusterOf(id) {
    const site = node(id);
    return site ? roadClusterAt(seed, cell, site.x, site.z) : null;
  }

  return Object.freeze({ seed, terrain, cell, spacing, nodeAt, node, neighbours, edge, pathPoints, nodesNear, sitesInCell, nearest, route, candidates, clusterOf, start: start() });
}

// A few graphs are kept by seed and spacing: each learner's road has its own, and a request needs only a handful of
// sites. Round 255: one landscape is read once for all its spacings.
const graphs = new Map();
const terrains = new Map();
export function graphFor(seed, createTerrainFor, spacing = 1) {
  const key = `${Number(seed) | 0}@${spacingOf(spacing)}`;
  if (!graphs.has(key)) {
    if (graphs.size >= 40) graphs.delete(graphs.keys().next().value);
    const at = Number(seed) | 0;
    if (!terrains.has(at)) { if (terrains.size >= 40) terrains.delete(terrains.keys().next().value); terrains.set(at, createTerrainFor(at)); }
    graphs.set(key, createGraph(terrains.get(at), { spacing }));
  }
  return graphs.get(key);
}
