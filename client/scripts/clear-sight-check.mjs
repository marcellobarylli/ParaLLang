// 2026-12-06 (the owner): the Ninja's leap back with something in the way (clearSight.js). The level view of every legacy
// dungeon, at each of its sites, and the road's at some sites of a landscape, leapt back for the 3D Word Pop: pictures
// with the clear view off and on, to compare by eye; and that it is off again after the leap forward.
//
//   npm run dev:client      (the dev server: the views are imported from the source)
//   NODE_PATH=<a folder with playwright>/node_modules node client/scripts/clear-sight-check.mjs [outDir] [url]
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = resolve(process.argv[2] ?? 'docs/shots/clear-sight');
const url = process.argv[3] ?? 'http://localhost:5173/';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
const problems = [];
page.on('console', (message) => { if (/shader|GLSL|WebGLProgram/i.test(message.text()) && message.type() === 'error') problems.push(message.text().slice(0, 400)); });
await page.goto(url);
await page.evaluate(() => {
  window.WORDS = [['ciao', 'hello'], ['pane', 'bread'], ['acqua', 'water'], ['casa', 'house'], ['gatto', 'cat']].map(([target, meaning]) => ({ id: target, target, meaning, meanings: [meaning] }));
  window.newCanvas = () => {
    document.querySelector('#check')?.remove();
    const canvas = Object.assign(document.createElement('canvas'), { id: 'check' });
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;background:#000';
    document.body.append(canvas);
    return canvas;
  };
  // Leapt back for the game, at the site the view is at.
  window.leap = async () => {
    const { view } = window;
    view.setPractice({ on: true, weapon: 'shuriken' });
    for (let n = 0; n < 40 && !view.duel.opponent; n += 1) view.step(0.05);
    if (!view.wordThrow.start({ words: window.WORDS })) return null;
    for (let n = 0; n < 40; n += 1) view.step(0.05);
    const heights = view.world.uniforms.uClearHeights.value;
    return { back: view.director.back, reach: heights.x, eye: heights.y, floor: heights.z, feet: heights.w };
  };
  const on = { value: null };
  window.clearing = (wanted) => {
    const uniform = window.view.world.uniforms.uClearHeights;
    if (!wanted) { on.value = uniform.value; uniform.value = { x: 0, y: 0, z: 0, w: 0, set() {} }; } else if (on.value) { uniform.value = on.value; on.value = null; }
    window.view.step(0.001);
  };
});
const pair = async (name) => {
  const state = await page.evaluate(() => window.leap());
  if (!state) { problems.push(`${name}: no game`); return; }
  await page.evaluate(() => window.clearing(false));
  await page.waitForTimeout(120);
  await page.screenshot({ path: join(out, `${name}-a-off.jpg`), type: 'jpeg', quality: 80 });
  await page.evaluate(() => window.clearing(true));
  await page.waitForTimeout(120);
  await page.screenshot({ path: join(out, `${name}-b-on.jpg`), type: 'jpeg', quality: 80 });
  const ok = state.back === 1 && state.reach > 3;
  if (!ok) problems.push(`${name}: not cleared`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${JSON.stringify(Object.fromEntries(Object.entries(state).map(([key, value]) => [key, Math.round(value * 100) / 100])))}`);
  const off = await page.evaluate(() => {
    const { view } = window;
    view.wordThrow.stop();
    view.setPractice({ on: false });
    for (let n = 0; n < 40; n += 1) view.step(0.05);
    return [view.director.back, view.world.uniforms.uClearHeights.value.x];
  });
  if (off[0] !== 0 || off[1] !== 0) problems.push(`${name}: still cleared after the leap forward (${off})`);
};

const places = await page.evaluate(async () => {
  const all = await import('/src/dungeon.js');
  window.PLACES = { taprohm: all.DUNGEON, kiln: all.KILN, micromort: all.MICROMORT_MOUNTAIN, angkor: all.ANGKOR_WAT };
  return Object.entries(window.PLACES).map(([key, dungeon]) => [key, dungeon.sites.length]);
});
for (const [key, count] of places) {
  await page.evaluate(async (id) => {
    const { createLevelView } = await import('/src/scene/levelView.js');
    window.view?.dispose();
    window.view = createLevelView(window.newCanvas(), { dungeon: window.PLACES[id] });
  }, key);
  for (let site = 0; site < count; site += 1) {
    await page.evaluate((index) => { const { view } = window; view.setPhase({ phase: 'approach', siteIndex: index }); view.director.skip(); for (let n = 0; n < 10; n += 1) view.step(0.05); }, site);
    await pair(`${key}-${site}`);
  }
}
// The road: sites of one landscape, a town's crossing among them when there is one near.
const sites = await page.evaluate(async () => {
  const { createRoadView } = await import('/src/scene/roadView.js');
  window.view?.dispose();
  window.view = createRoadView(window.newCanvas(), { seed: 4242, spacing: 2.5 });
  const { graph } = window.view;
  const seen = new Set([graph.start]);
  const queue = [graph.start];
  for (let n = 0; n < queue.length && queue.length < 400; n += 1) for (const id of graph.neighbours(queue[n])) if (!seen.has(id)) { seen.add(id); queue.push(id); }
  const kinds = new Map();
  for (const id of queue) { const node = graph.node(id); const kind = node.town ? `town-${node.town.kind}` : node.biome; if (!kinds.has(kind)) kinds.set(kind, []); if (kinds.get(kind).length < 2) kinds.get(kind).push(id); }
  return [...kinds].flatMap(([kind, ids]) => ids.map((id, n) => [`road-${kind}-${n}`, id]));
});
for (const [name, id] of sites) {
  await page.evaluate(async (at) => {
    const { view } = window;
    view.pinWeather({ phase: 0.4, rain: 0, cloud: 0.1, wind: 0.2 });
    const near = view.graph.neighbours(at)[0];
    view.setRoad({ at, step: 1, current: { kind: 'lesson', character: { name: 'Eva', hue: 0.3 } }, frontier: [], trail: [at], cleared: [], ruins: [] });
    view.show({ at, from: near, mode: 'stand' });
    view.setTalking(true);
    for (let n = 0; n < 160; n += 1) view.step(0.03);
  }, id);
  await pair(name);
}
await browser.close();
for (const problem of problems) console.error('problem:', problem);
console.log(`${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
