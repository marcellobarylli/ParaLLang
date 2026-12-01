// Round 244: the boid flocks over the road. The built client is opened on the road in headless Chromium; the flocks
// are read from the road's view (window.__parallangRoad) for some seconds: every flock one colour and one shape, its
// size a whole number of at least 1, every boid over the ground and slow, some boids on the screen. A picture of
// the road at the end.
//
//   npm run build -w client
//   node client/scripts/boids-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { PHONE, openGame } from './lib/play.mjs';

const game = await openGame({ device: PHONE, out: process.argv[2] ?? 'docs/rounds/244/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 } });

await game.run(async ({ page, check, shot }) => {
  // As game.toRoad(), with the title's level (round 242's title asks a new game for one first).
  await game.open();
  const level = page.locator('.title-level input[type=radio]').first();
  if (await level.count()) await level.check();
  await page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }).click({ timeout: 60000 });
  await page.getByRole('button', { name: /^Talk to / }).waitFor({ timeout: 60000 });
  await page.waitForFunction(() => window.__parallangRoad?.boidStats?.boids > 0, null, { timeout: 30000 });
  const stats = await page.evaluate(() => window.__parallangRoad.boidStats);
  const flocks = await page.evaluate(() => window.__parallangRoad.flocks);
  check(stats.flocks === 3, `three flocks (${flocks.map((f) => `${f.size} ${f.shape}`).join(', ')})`);
  // Round 248: the hunters.
  const hunters = await page.evaluate(() => window.__parallangRoad.hunters);
  check(stats.hunters === 2 && hunters.length === 2, `two hunters (${hunters.map((h) => h.shape).join(', ')})`);
  check(flocks.every((f) => Number.isInteger(f.size) && f.size >= 1), 'every flock has a whole number of boids, at least one');
  check(new Set(flocks.map((f) => f.hue.toFixed(3))).size === flocks.length, 'each flock its own colour');
  // Read for thirty seconds: the boids' height over the ground, their speed, and how many are on the screen (the
  // flocks are drawn at random and the hub covers most of the view, so a flock may take a while to cross it).
  const readings = await page.evaluate(async () => {
    const view = window.__parallangRoad;
    const out = [];
    for (let n = 0; n < 60; n += 1) {
      await new Promise((done) => setTimeout(done, 500));
      const { camera, terrain } = view;
      camera.updateMatrixWorld();
      let low = Infinity; let fast = 0; let shown = 0; let count = 0;
      for (const flock of view.boids) {
        for (const { p, v } of flock) {
          count += 1;
          low = Math.min(low, p[1] - Math.max(terrain.heightAt(p[0], p[2]), terrain.waterY));
          fast = Math.max(fast, Math.hypot(...v));
          const q = camera.position.clone().set(p[0], p[1], p[2]).project(camera);
          if (q.z > -1 && q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) shown += 1;
        }
      }
      out.push({ low, fast, shown, count });
    }
    return out;
  });
  check(readings.every((r) => r.low > 0), `every boid over the ground or the water (lowest ${Math.min(...readings.map((r) => r.low)).toFixed(1)} m)`);
  check(readings.every((r) => r.fast <= 4.41), `slow (fastest ${Math.max(...readings.map((r) => r.fast)).toFixed(2)} m/s)`);
  check(readings.some((r) => r.shown > 0), `boids on the screen (at most ${Math.max(...readings.map((r) => r.shown))} of ${readings[0].count})`);
  await shot('00-road');
});
