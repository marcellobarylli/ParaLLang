// Round 256: the way back over the journey: through its aggregate centroids, smooth, at a height over the land as it
// was, from the player's site to the journey's first site, both exact.
import { describe, expect, it } from 'vitest';
import { FINALE_PATH, centroidsOf, createFinalePath } from '../finalePath.js';

// A wandering walk: east with a loop and a back-and-forth, 88 m a step.
const walk = [];
let [x, z] = [0, 0];
for (let n = 0; n < 60; n += 1) {
  walk.push([x, z]);
  const turn = n % 17 < 4 ? Math.PI / 2 : n % 11 === 0 ? Math.PI : 0;
  x += 88 * Math.cos(turn + n * 0.05);
  z += 88 * Math.sin(turn + n * 0.05);
}
const flown = [...walk].reverse();
const flat = () => 10;

describe('the way back', () => {
  it('goes through few aggregate centroids, its ends exact', () => {
    const c = centroidsOf(flown);
    expect(c[0]).toEqual(flown[0]);
    expect(c.at(-1)).toEqual(flown.at(-1));
    expect(c.length).toBeLessThan(flown.length / 2);
    expect(c.length).toBeGreaterThan(3);
    for (let n = 1; n < c.length - 1; n += 1) expect(Math.hypot(c[n][0] - c[n - 1][0], c[n][1] - c[n - 1][1])).toBeGreaterThanOrEqual(FINALE_PATH.run / 2);
  });

  it('is smooth, starts over the player\'s site and ends over the first site, at the height over the land', () => {
    const path = createFinalePath(flown, { heightAt: flat });
    const start = path.at(0);
    const end = path.at(path.duration);
    expect(Math.hypot(start.x - flown[0][0], start.z - flown[0][1])).toBeLessThan(1e-6);
    expect(Math.hypot(end.x - flown.at(-1)[0], end.z - flown.at(-1)[1])).toBeLessThan(1e-6);
    expect(start.y).toBeCloseTo(10 + FINALE_PATH.height, 6);
    // No kink: the heading turns by at most a few degrees a sample.
    const { samples } = path;
    let worst = 0;
    for (let n = 2; n < samples.length; n += 1) {
      const a = Math.atan2(samples[n - 1].z - samples[n - 2].z, samples[n - 1].x - samples[n - 2].x);
      const b = Math.atan2(samples[n].z - samples[n - 1].z, samples[n].x - samples[n - 1].x);
      worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))));
    }
    expect(worst).toBeLessThan(0.12);
    expect(path.duration).toBeGreaterThanOrEqual(FINALE_PATH.duration[0]);
    expect(path.duration).toBeLessThanOrEqual(FINALE_PATH.duration[1]);
    // It eases in and out, and the facing is a unit vector.
    const early = path.at(0.5).travelled;
    const middle = path.at(path.duration / 2 + 0.5).travelled - path.at(path.duration / 2).travelled;
    expect(early).toBeLessThan(middle);
    const mid = path.at(path.duration / 2);
    expect(Math.hypot(mid.dx, mid.dz)).toBeCloseTo(1, 6);
  });

  it('clears the highest land near it', () => {
    const hill = (px) => (Math.abs(px - 2000) < 100 ? 120 : 0);
    const path = createFinalePath(flown, { heightAt: (px) => hill(px) });
    for (const sample of path.samples) if (Math.abs(sample.x - 2000) < 60) expect(sample.y).toBeGreaterThanOrEqual(120 + FINALE_PATH.height - 10);
  });

  it('never doubles back where the journey went back and forth (Codex critique 2, finding 5)', () => {
    // Ten times out east and back, 100 m a step, then on north.
    const there = [];
    for (let leg = 0; leg < 10; leg += 1) for (let n = 0; n < 15; n += 1) there.push([leg % 2 ? 1500 - n * 100 : n * 100, leg * 7]);
    for (let n = 1; n <= 20; n += 1) there.push([0, 70 + n * 100]);
    const path = createFinalePath([...there].reverse(), { heightAt: flat });
    const { samples } = path;
    let worst = 0;
    for (let n = 2; n < samples.length; n += 1) {
      const a = Math.atan2(samples[n - 1].z - samples[n - 2].z, samples[n - 1].x - samples[n - 2].x);
      const b = Math.atan2(samples[n].z - samples[n - 1].z, samples[n].x - samples[n - 1].x);
      worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))));
    }
    expect(worst).toBeLessThan(0.12);
    expect(path.at(path.duration).x).toBeCloseTo(0, 6);
  });

  it('a journey of one site is a path of no length', () => {
    const path = createFinalePath([[5, 5]], { heightAt: flat });
    expect(path.length).toBe(0);
    expect(path.at(3).x).toBe(5);
  });
});
