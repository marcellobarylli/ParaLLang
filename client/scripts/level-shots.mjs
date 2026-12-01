// Round 246: pictures of the road's level alone (no game, no server), in headless Chromium: the new biomes, a village
// with its shrine, a town with its temple. The level's code is bundled as it is (lib/level-entry.js) and the camera is
// put where each picture wants it.
//
//   node client/scripts/level-shots.mjs [outDir] [seed]
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { createTerrain } from '../../server/src/road/terrain.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(import.meta.dirname, '..', '..');
const out = resolve(root, process.argv[2] ?? 'docs/rounds/246/shots');
const seed = Number(process.argv[3] ?? 4242);
mkdirSync(out, { recursive: true });
const bundle = await build({ entryPoints: [resolve(import.meta.dirname, 'lib/level-entry.js')], bundle: true, format: 'esm', write: false, logLevel: 'error', define: { 'import.meta.env': '{}' } });
const script = bundle.outputFiles[0].text;
const server = createServer((request, response) => {
  if (request.url === '/level.js') { response.writeHead(200, { 'content-type': 'text/javascript' }); response.end(script); return; }
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#000}canvas{width:100vw;height:100vh;display:block;image-rendering:pixelated}</style><canvas></canvas><script type="module" src="/level.js"></script>');
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
page.on('pageerror', (error) => console.error('page error:', error.message));
page.on('console', (message) => { if (message.type() === 'error') console.error('console:', message.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => typeof window.openLevel === 'function');
await page.evaluate((value) => window.openLevel(value), seed);

// Places are found on the same land here in Node.
const terrain = createTerrain(seed);
const settlements = [];
const seen = new Set();
for (let i = -140; i <= 140; i += 1) for (let j = -140; j <= 140; j += 1) { const town = terrain.towns.ofCell(i, j); if (town && !seen.has(town.id)) { seen.add(town.id); settlements.push(town); } }
const nearest = (list) => [...list].sort((a, b) => Math.hypot(a.cx, a.cz) - Math.hypot(b.cx, b.cz));
const villages = nearest(settlements.filter((town) => town.kind === 'village'));
const towns = nearest(settlements.filter((town) => town.kind === 'town'));
function placeIn(biome, cover = null) {
  for (let r = 800; r < 14000; r += 150) {
    for (let a = 0; a < 6.28; a += 0.12) {
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (terrain.biomeAt(x, z) !== biome) continue;
      const h = terrain.heightAt(x, z);
      if (h < 3 || (cover ? terrain.coverAt(x, z, h) !== cover : h > 34)) continue;
      if (terrain.biomeAt(x + 60, z) === biome && terrain.biomeAt(x, z + 60) === biome && terrain.heightAt(x + 25, z + 25) > 2) return [x, z];
    }
  }
  return null;
}
let count = 0;
async function shot(name, options) {
  const stats = await page.evaluate((value) => window.shoot(value), options);
  count += 1;
  const file = resolve(out, `level-${String(count).padStart(2, '0')}-${name}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 84 });
  console.log(`${file}  ${stats.chunks} chunks, ${stats.triangles} triangles`);
}
const crossing = (town, a, b) => [town.x0 + a * 88, town.z0 + b * 88];

for (const [biome, cover] of [['desert', 'meadow'], ['desert', 'forest'], ['redwood', 'forest'], ['emberwood', 'forest'], ['blossom', 'forest'], ['savanna', 'meadow']]) {
  const at = placeIn(biome, cover);
  if (!at) { console.log(`no ${biome} (${cover}) found for seed ${seed}`); continue; }
  await shot(`${biome}-${cover}`, { from: at, to: [at[0] + 30, at[1] + 22], up: 2.2, lift: 3 });
}
const peak = placeIn('peaks', 'highland') ?? placeIn('peaks', null);
if (peak) await shot('peaks', { from: peak, to: [peak[0] + 40, peak[1] + 10], up: 2.5, lift: 14 });

const village = villages[0];
if (village) {
  const layout = terrain.towns.layoutOf(village);
  const [mx, mz] = crossing(village, ...village.main);
  const shrine = layout.features.find((feature) => feature.kind === 'shrine');
  await shot('village-shrine-from-its-crossing', { from: [mx - (shrine.x - mx) * 0.9, mz - (shrine.z - mz) * 0.9], to: [shrine.x, shrine.z], up: 1.8, lift: 5 });
  await shot('village-lane', { from: [mx, mz], to: [mx + (village.main[0] > 0 ? -40 : 40), mz], up: 1.8, lift: 2 });
  await shot('village-from-above', { from: [village.cx - 90, village.cz - 90], to: [village.cx, village.cz], up: 70, lift: 0, fog: { near: 150, far: 520 } });
}
const town = towns[0];
if (town) {
  const layout = terrain.towns.layoutOf(town);
  const [mx, mz] = crossing(town, ...town.main);
  await shot('town-street', { from: [mx, mz], to: [mx + (town.main[0] > 0 ? -40 : 40), mz], up: 1.8, lift: 3 });
  await shot('town-temple-from-the-street', { from: [layout.temple.x, layout.temple.z - 44], to: [layout.temple.x, layout.temple.z], up: 1.8, lift: 9 });
  const market = layout.features.find((feature) => feature.kind === 'stall');
  if (market) await shot('town-market', { from: [market.x - 9, market.z - 9], to: [market.x, market.z], up: 1.8, lift: 1.5 });
  await shot('town-from-above', { from: [town.cx - 150, town.cz - 150], to: [town.cx, town.cz], up: 110, lift: 0, fog: { near: 220, far: 700 } });
  await shot('town-at-dusk', { from: [mx, mz], to: [layout.temple.x, layout.temple.z], up: 1.8, lift: 10, weather: { phase: 0.49, rain: 0, cloud: 0.3, wind: 0.2 } });
}
// The same village once the pulls have drawn it under the sea: every crossing pulled once (its ground a few metres
// under: the houses stand in the water), and three times (the abyss: they stand on its bed).
if (village) {
  const sites = [];
  for (let i = village.i0; i < village.i0 + village.w; i += 1) for (let j = village.j0; j < village.j0 + village.h; j += 1) sites.push(`${i},${j}`);
  const [mx, mz] = crossing(village, ...village.main);
  for (const pulls of [1, 3]) {
    await page.evaluate(([value, pulled]) => window.openLevel(value, pulled), [seed, Array.from({ length: pulls }, (unused, n) => ({ step: n + 1, depth: 26, sites: n === 0 ? sites : [] }))]);
    await shot(`village-after-${pulls}-pull${pulls > 1 ? 's' : ''}-from-above`, { from: [village.cx - 90, village.cz - 90], to: [village.cx, village.cz], up: pulls > 1 ? 30 : 60, lift: 0, fog: { near: 150, far: 520 } });
    await shot(`village-after-${pulls}-pull${pulls > 1 ? 's' : ''}-from-its-crossing`, { from: [mx, mz], to: [mx + (village.main[0] > 0 ? -40 : 40), mz], up: pulls > 1 ? 3 : 2.2, lift: 2 });
  }
}
await browser.close();
server.close();
