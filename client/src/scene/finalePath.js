// Round 256: the way back. After the B2 test the last follower of the void flies the player back over the whole
// journey to where it began. The owner: "Side by side, you slowly fly over the world in a smooth path, tracing a smooth
// locally averaged curve over your path ... we want to follow the journey in reverse, but not hit every point, rather
// the aggregate centroids only."
//
// So: the journey's sites (the walk, its start first) as points, reversed; cut into runs of about `run` metres of
// walking, and each run's centroid taken (a back-and-forth or a loop is one point, a long straight walk several);
// centroids nearer each other than half a run merged; the player's site first and the journey's first site last, both
// exact. A centripetal Catmull-Rom spline through them (no loops or cusps between uneven points), resampled by arc
// length, then smoothed by a few passes of a moving average with its ends held, so it has no kinks. Its height is
// `height` metres over the land as it was before the pulls (so it never dives into the pits and clears every hill),
// the largest within `window` metres either way along the path, smoothed the same way. The speed eases in and out over
// `ramp` seconds and is steady between; the duration follows the length, within `duration`.
//
// Pure: createFinalePath(points, { heightAt }) -> { length, duration, samples, at(t) }. `at(t)`, t in seconds from 0
// to `duration`, gives { x, y, z, dx, dz } (dx, dz the unit direction of flight, smoothed).
export const FINALE_PATH = Object.freeze({
  run: 320, // metres of walk a centroid stands for
  sample: 4, // metres between samples of the smoothed path
  passes: 4, // passes of the moving average
  smooth: 9, // samples either side in each pass (about 36 m)
  height: 50, // metres over the land as it was
  window: 160, // metres either way along the path whose highest land the height clears
  speed: 22, // metres a second, the steady part
  duration: Object.freeze([35, 240]), // seconds, at least and at most (Codex critique 2, finding 12: 150 flew a long journey too fast)
  reverse: 1.75, // radians: a centroid the way turns back at more sharply than this goes (Codex critique 2, finding 5)
  ramp: 6, // seconds of easing in and out
  ahead: 40, // metres ahead the facing looks
});

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The aggregate centroids of a walk ([x, z] points, in the order flown): its first and last points exact. Pure. */
export function centroidsOf(points, { run = FINALE_PATH.run, reverse = FINALE_PATH.reverse } = {}) {
  const walk = points.filter((p, n) => n === 0 || dist(p, points[n - 1]) > 1e-6);
  if (walk.length < 2) return walk.map((p) => [...p]);
  const out = [[...walk[0]]];
  let group = [];
  let walked = 0;
  for (let n = 1; n < walk.length - 1; n += 1) {
    walked += dist(walk[n], walk[n - 1]);
    group.push(walk[n]);
    if (walked >= run) {
      out.push([group.reduce((s, p) => s + p[0], 0) / group.length, group.reduce((s, p) => s + p[1], 0) / group.length]);
      group = [];
      walked = 0;
    }
  }
  if (group.length && walked >= run / 2) out.push([group.reduce((s, p) => s + p[0], 0) / group.length, group.reduce((s, p) => s + p[1], 0) / group.length]);
  const last = [...walk.at(-1)];
  // Merge what is too close: a point nearer than half a run to the one kept before it goes (the ends stay).
  const kept = [out[0]];
  for (const p of out.slice(1)) if (dist(p, kept.at(-1)) >= run / 2) kept.push(p);
  while (kept.length > 1 && dist(kept.at(-1), last) < run / 2) kept.pop();
  kept.push(last);
  // A back-and-forth leaves centroids the way doubles back at, which no smoothing takes out: the sharpest such turn
  // goes, then the next, until the way turns back nowhere (the ends stay).
  for (;;) {
    let worst = 0;
    let at = -1;
    for (let n = 1; n < kept.length - 1; n += 1) {
      const turn = turnAt(kept[n - 1], kept[n], kept[n + 1]);
      if (turn > worst) { worst = turn; at = n; }
    }
    if (worst <= reverse) return kept;
    kept.splice(at, 1);
  }
}

/** The angle the way turns through at `b`, from `a` to `c` (0 straight on, π straight back). */
function turnAt(a, b, c) {
  const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
  return Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
}

/** Points along a centripetal Catmull-Rom spline through `controls` ([x, z]), `per` a segment. */
function spline(controls, per = 16) {
  if (controls.length < 3) {
    const [a, b] = [controls[0], controls.at(-1)];
    return Array.from({ length: per + 1 }, (unused, n) => [a[0] + ((b[0] - a[0]) * n) / per, a[1] + ((b[1] - a[1]) * n) / per]);
  }
  const ext = [[2 * controls[0][0] - controls[1][0], 2 * controls[0][1] - controls[1][1]], ...controls, [2 * controls.at(-1)[0] - controls.at(-2)[0], 2 * controls.at(-1)[1] - controls.at(-2)[1]]];
  const out = [];
  for (let k = 1; k < ext.length - 2; k += 1) {
    const [p0, p1, p2, p3] = [ext[k - 1], ext[k], ext[k + 1], ext[k + 2]];
    const t1 = Math.max(1e-6, Math.sqrt(dist(p0, p1)));
    const t2 = t1 + Math.max(1e-6, Math.sqrt(dist(p1, p2)));
    const t3 = t2 + Math.max(1e-6, Math.sqrt(dist(p2, p3)));
    for (let n = 0; n < per; n += 1) {
      const t = t1 + ((t2 - t1) * n) / per;
      const mix = (a, b, ta, tb) => [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)];
      const a1 = mix(p0, p1, 0, t1);
      const a2 = mix(p1, p2, t1, t2);
      const a3 = mix(p2, p3, t2, t3);
      const b1 = mix(a1, a2, 0, t2);
      const b2 = mix(a2, a3, t1, t3);
      out.push(mix(b1, b2, t1, t2));
    }
  }
  out.push([...controls.at(-1)]);
  return out;
}

/** `line` resampled every `step` metres along it (its last point kept). */
function resample(line, step) {
  const out = [line[0]];
  let carry = 0;
  for (let n = 1; n < line.length; n += 1) {
    const [a, b] = [line[n - 1], line[n]];
    const d = dist(a, b);
    let at = step - carry;
    while (at <= d) { out.push([a[0] + ((b[0] - a[0]) * at) / d, a[1] + ((b[1] - a[1]) * at) / d]); at += step; }
    carry = d - (at - step);
  }
  if (dist(out.at(-1), line.at(-1)) > 1e-6) out.push(line.at(-1));
  return out;
}

/** A moving average of `values` (numbers or [x, z]), `half` either side, `passes` times; the ends held. */
function average(values, half, passes) {
  let now = values.map((v) => (Array.isArray(v) ? [...v] : v));
  for (let pass = 0; pass < passes; pass += 1) {
    now = now.map((v, n) => {
      if (n === 0 || n === now.length - 1) return v;
      const reach = Math.min(half, n, now.length - 1 - n); // shorter near the ends, so they stay put
      const span = now.slice(n - reach, n + reach + 1);
      return Array.isArray(v) ? [span.reduce((s, p) => s + p[0], 0) / span.length, span.reduce((s, p) => s + p[1], 0) / span.length] : span.reduce((s, p) => s + p, 0) / span.length;
    });
  }
  return now;
}

/**
 * The flight back over `points` (the journey's sites as [x, z], in the order flown: the player's site first, the first
 * site of the journey last). `heightAt(x, z)` is the land as it was before the pulls (its surface: the sea's level over
 * water). Returns { length, duration, samples: [{ x, y, z, s }], at(t) }.
 */
export function createFinalePath(points, { heightAt, options = FINALE_PATH } = {}) {
  const o = { ...FINALE_PATH, ...options };
  const controls = centroidsOf(points, o);
  const flat = controls.length >= 2 ? average(resample(spline(controls), o.sample), o.smooth, o.passes) : [controls[0] ?? [0, 0], controls[0] ?? [0, 0]];
  const s = [0];
  for (let n = 1; n < flat.length; n += 1) s.push(s[n - 1] + dist(flat[n], flat[n - 1]));
  const length = s.at(-1);
  // The height: the highest land within `window` either way, smoothed, plus `height`.
  const ground = flat.map(([x, z]) => heightAt(x, z));
  const reach = Math.max(1, Math.round(o.window / o.sample));
  const highest = ground.map((unused, n) => Math.max(...ground.slice(Math.max(0, n - reach), n + reach + 1)));
  const ys = average(highest, reach, 3).map((y, n) => Math.max(y, highest[n] - 10) + o.height);
  const samples = flat.map(([x, z], n) => ({ x, z, y: ys[n], s: s[n] }));
  const duration = Math.min(o.duration[1], Math.max(o.duration[0], length / o.speed + o.ramp));
  // Trapezoidal speed: up over `ramp`, steady, down over `ramp`; covers `length` in `duration`.
  const ramp = Math.min(o.ramp, duration / 2);
  const top = length / Math.max(1e-6, duration - ramp);
  const travelled = (t) => {
    const u = Math.min(duration, Math.max(0, t));
    if (u < ramp) return (top * u * u) / (2 * ramp);
    if (u > duration - ramp) { const left = duration - u; return length - (top * left * left) / (2 * ramp); }
    return (top * ramp) / 2 + top * (u - ramp);
  };
  const pointAt = (distance) => {
    const d = Math.min(length, Math.max(0, distance));
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (samples[mid].s <= d) lo = mid; else hi = mid; }
    const [a, b] = [samples[lo], samples[hi]];
    const t = b.s === a.s ? 0 : (d - a.s) / (b.s - a.s);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  };
  function at(t) {
    const d = travelled(t);
    const p = pointAt(d);
    const ahead = pointAt(d + o.ahead);
    const behind = pointAt(d - o.ahead / 4);
    let [dx, dz] = [ahead.x - behind.x, ahead.z - behind.z];
    if (Math.hypot(dx, dz) < 1e-6) { const start = samples[0]; const next = samples[Math.min(samples.length - 1, 3)]; [dx, dz] = [next.x - start.x, next.z - start.z]; }
    const k = Math.hypot(dx, dz) || 1;
    return { ...p, dx: dx / k, dz: dz / k, travelled: d };
  }
  return Object.freeze({ length, duration, controls, samples, at });
}
