// Round 176: the line the camera follows from one site to another. It goes the way a walker would: the shortest walk
// along the graph's ways (graph.route), each way's points end to end. Round 259 (the owner: the camera "ignores roads
// a lot of the time"): it keeps to them. Round 176 smoothed the whole line 16 m wide, which cut every corner well off
// the 1.6 m track; now only the corners at the sites, where one way meets the next, are rounded, by a short curve
// reaching `round` metres along each way (never more than half of either), and the ways' own small kinks by a faint
// smoothing `smooth` metres wide. The camera looks ROAD_CAMERA.lookAhead metres ahead along it (roadDirector.js), so
// its view turns before the corner, not at it. Its two ends stay where they are. Pure: tested in Node.

export const ROAD_PATH = Object.freeze({
  spacing: 3, // metres between the points of the line
  round: 7, // metres along each way that a corner at a site is rounded over
  smooth: 1.5, // metres: the faint smoothing of the ways' own kinks (round 176: 16)
  passes: 1,
  // Round 247: a way into a site that a pull has sunk (its ground under the sea, or in the abyss) counts as this many
  // times its length, so a walk goes round sunk country where there is a way round, and leaves it by the shortest way.
  sunk: 6,
});

/** Round 247: whether a site of a pulled land's graph is sunk: its ground under the sea there, or in the abyss. */
export const isSunk = (node) => Boolean(node && (node.drowned || node.abyss));

const lengths = (points) => {
  const out = [0];
  for (let n = 1; n < points.length; n += 1) out.push(out[n - 1] + Math.hypot(points[n][0] - points[n - 1][0], points[n][1] - points[n - 1][1]));
  return out;
};

/** `points` ([[x, z], ...]) again, a point every `spacing` metres along them, both ends kept. */
export function resample(points, spacing = ROAD_PATH.spacing) {
  if (points.length < 2) return points.map((point) => [...point]);
  const run = lengths(points);
  const total = run.at(-1);
  const count = Math.max(1, Math.round(total / spacing));
  const out = [];
  let k = 1;
  for (let n = 0; n <= count; n += 1) {
    const d = (n / count) * total;
    while (k < points.length - 1 && run[k] < d) k += 1;
    const span = run[k] - run[k - 1] || 1;
    const u = Math.min(1, Math.max(0, (d - run[k - 1]) / span));
    out.push([points[k - 1][0] + (points[k][0] - points[k - 1][0]) * u, points[k - 1][1] + (points[k][1] - points[k - 1][1]) * u]);
  }
  return out;
}

/**
 * Round 259: `points` with the corners at `joints` (indices into `points`; every inner point when not given) rounded:
 * the line within `round` metres of the corner (along it, either side, no more than half of either side) is replaced
 * by a quadratic curve that leaves and rejoins it on its own direction. Elsewhere the points are kept as they are.
 */
export function roundCorners(points, { joints = null, round = ROAD_PATH.round } = {}) {
  if (points.length < 3) return points.map((point) => [...point]);
  const run = lengths(points);
  const at = (d) => {
    let k = 1;
    while (k < points.length - 1 && run[k] < d) k += 1;
    const u = Math.min(1, Math.max(0, (d - run[k - 1]) / (run[k] - run[k - 1] || 1)));
    return [points[k - 1][0] + (points[k][0] - points[k - 1][0]) * u, points[k - 1][1] + (points[k][1] - points[k - 1][1]) * u];
  };
  const corners = (joints ?? points.map((unused, n) => n)).filter((n) => n > 0 && n < points.length - 1).sort((a, b) => a - b);
  // Each corner's reach, halved against its neighbours' so that two curves never overlap.
  const spans = corners.map((n, k) => {
    const before = k > 0 ? (run[n] - run[corners[k - 1]]) / 2 : run[n];
    const after = k < corners.length - 1 ? (run[corners[k + 1]] - run[n]) / 2 : run.at(-1) - run[n];
    return { n, reach: Math.min(round, before * 0.999, after * 0.999) };
  });
  const out = [];
  let k = 0; // the next point of `points` to keep
  for (const { n, reach } of spans) {
    if (reach <= 0.05) continue;
    const [d0, d1] = [run[n] - reach, run[n] + reach];
    while (k < points.length && run[k] < d0) out.push([...points[k++]]);
    const [a, c, b] = [at(d0), points[n], at(d1)];
    const steps = Math.max(4, Math.ceil((2 * reach) / 1));
    for (let m = 0; m <= steps; m += 1) {
      const t = m / steps;
      out.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]);
    }
    while (k < points.length && run[k] <= d1) k += 1;
  }
  while (k < points.length) out.push([...points[k++]]);
  return out;
}

/**
 * `points` smoothed: a Gaussian average along the line, `smooth` metres wide, narrowed towards the ends so that the
 * first and the last point stay put and the line leaves and reaches them without a kink. Round 259: `joints` (the
 * indices of the sites where one way meets the next) are rounded first (roundCorners); the smoothing is then faint.
 */
export function smoothPath(points, { spacing = ROAD_PATH.spacing, smooth = ROAD_PATH.smooth, passes = ROAD_PATH.passes, joints = null, round = ROAD_PATH.round } = {}) {
  let line = resample(roundCorners(points, { joints, round }), 1);
  const sigma = smooth; // in points, a metre apart
  for (let pass = 0; pass < passes; pass += 1) {
    const last = line.length - 1;
    line = line.map((point, n) => {
      const reach = Math.min(Math.ceil(sigma * 2.5), n, last - n);
      if (reach <= 0) return point;
      let [x, z, w] = [0, 0, 0];
      for (let k = -reach; k <= reach; k += 1) {
        const weight = Math.exp(-(k * k) / (2 * sigma * sigma));
        x += line[n + k][0] * weight;
        z += line[n + k][1] * weight;
        w += weight;
      }
      return [x / w, z / w];
    });
  }
  return resample(line, spacing);
}

/**
 * The camera's line from site `fromId` to site `toId` on `graph`: the shortest walk along the ways, smoothed. Null
 * when no walk is found (the caller then goes straight over the country).
 */
export function travelLine(graph, fromId, toId, options = {}) {
  // Round 247: round what the pulls have sunk, not through it (the site walked to is the walk's own business).
  const walk = graph.route?.(fromId, toId, { weigh: (id) => (id !== toId && isSunk(graph.node(id)) ? ROAD_PATH.sunk : 1) });
  if (!walk || walk.length < 2) return null;
  const points = [];
  const joints = []; // where one way meets the next: the sites passed through
  for (let n = 1; n < walk.length; n += 1) {
    const leg = graph.pathPoints(walk[n - 1], walk[n]);
    if (!leg) return null;
    if (points.length) joints.push(points.length - 1);
    points.push(...(points.length ? leg.slice(1) : leg));
  }
  return { sites: walk, points: smoothPath(points, { joints, ...options }) };
}
