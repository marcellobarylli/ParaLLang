// Round 246: a village in the real game, in headless Chromium at a phone's size. On the server the learner first
// walks from the start to the nearest crossing of the village near it (finishing each conversation on the way, which
// is what opens the way on); the browser then opens that game:
//
//   1. the hub names the crossing and the village ("... Lane at ... Row, <village>"; "Village of <village> · Jungle")
//   2. the level round the camera holds the village's thatch, its walls and its shrine's gilded disc
//   3. the map shows the village, and a site ahead that is another crossing can be walked to along a street
//   4. the conversation's greeting was written with the setting (the scripted provider's prompt holds it)
//
//   npm run build -w client
//   node client/scripts/town-check.mjs [outDir] [seed]
import { RoadProvider, moveTo, road, setMode, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { createTerrain } from '../../server/src/road/terrain.js';
import { createGraph } from '../../server/src/road/graph.js';
import { PHONE, openGame } from './lib/play.mjs';

const out = process.argv[2] ?? 'docs/rounds/246/shots';
const seed = Number(process.argv[3] ?? 4242);
const graph = createGraph(createTerrain(seed));
// The home village's crossings, and the shortest walk from the start to one of them.
const crossings = [];
for (let i = -4; i <= 3; i += 1) for (let j = -4; j <= 3; j += 1) { const node = graph.nodeAt(i, j); if (node?.town) crossings.push(node); }
if (!crossings.length) throw new Error(`seed ${seed} has no village near its start; try another seed`);
const walk = crossings.map((node) => graph.route(graph.start, node.id)).filter(Boolean).sort((a, b) => a.length - b.length)[0];
const village = graph.node(walk.at(-1)).town;
let prompts = null;

const game = await openGame({
  device: PHONE, out, provider: (content) => { const provider = new RoadProvider(content); prompts = provider; return provider; }, serviceOptions: { seedSource: () => seed },
  before: async (runtime) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    await road(runtime, learnerId);
    await setMode(runtime, learnerId, false); // lesson by lesson: no gate comes due on so short a walk
    for (const next of walk.slice(1)) {
      await talkHere(runtime, learnerId);
      const moved = await moveTo(runtime, learnerId, next);
      if (moved.status !== 200) throw new Error(`the walk to ${next} failed: ${JSON.stringify(moved.data.error)}`);
    }
    return learnerId;
  },
});

await game.run(async ({ page, check, shot, tap }) => {
  console.log(`the walk: ${walk.join(' → ')} (${village.kind} of ${village.name}, ${village.crossings} crossings)`);
  await game.toRoad();
  const card = await page.locator('.dock').innerText();
  check(card.includes(village.name), `the hub names the village (${village.name})`);
  check(new RegExp(`Village of ${village.name}`).test(card), 'its place line reads "Village of ..." before the biome');
  check(/ at /.test(card), 'the place is a street corner ("... at ...")');
  await page.waitForFunction(() => ['hold', 'wander'].includes(window.__parallangRoad?.stats.mode) && window.__parallangRoad.world.chunkCount >= 81, null, { timeout: 90000 });
  const level = await page.evaluate(() => {
    const names = {};
    window.__parallangRoad.world.scene.traverse((object) => { if (object.isMesh && /^chunk:/.test(object.name)) { const key = object.material.name; names[key] = (names[key] ?? 0) + object.geometry.attributes.position.count / 3; } });
    return { names, triangles: window.__parallangRoad.world.triangleCount, tracks: window.__parallangRoad.stats.tracks };
  });
  check(level.names.thatch > 100 && level.names.daub > 100, `the level holds the village: ${Math.round(level.names.thatch ?? 0)} triangles of thatch, ${Math.round(level.names.daub ?? 0)} of timber-framed wall`);
  check(level.triangles <= 64000, `the level holds ${level.triangles} triangles, inside the style's 64 000`);
  await shot('20-game-hub-at-a-village-crossing');
  // The level alone, on a clear morning, as the walk in from the last site leaves the camera (a game reopened at a
  // site has no walk behind it, and looks where it happens to).
  await page.evaluate(({ at, from }) => {
    document.querySelector('.dock').style.visibility = 'hidden';
    window.__parallangRoad.pinWeather({ phase: 0.3, rain: 0, cloud: 0.2, wind: 0.2 });
    window.__parallangRoad.setTalking(true);
    window.__parallangRoad.show({ at, from, mode: 'stand' });
  }, { at: walk.at(-1), from: walk.at(-2) });
  await page.waitForTimeout(3500);
  await shot('21-game-the-village-in-the-level');
  await page.evaluate(() => window.__parallangRoad.setTalking(false));
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = ''; });

  // The road's map: the village is in the picture, and the sites ahead are on it.
  await tap(page.getByRole('button', { name: 'Map', exact: true }));
  await page.waitForSelector('.road-map svg');
  await page.waitForTimeout(1200);
  await shot('23-game-the-map-at-the-village');
  await tap(page.getByRole('button', { name: /Back to the road/ }));

  // The greeting was written knowing where it is.
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.getByRole('textbox', { name: 'Your response' }).waitFor({ timeout: 60000 });
  const told = JSON.stringify(prompts.calls.slice(-3));
  check(told.includes(village.name) && /village/i.test(told), 'the model was told the conversation is in the village');
  await shot('22-game-a-conversation-in-the-village');
});
