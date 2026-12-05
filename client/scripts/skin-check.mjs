// 2026-12-05 (the owner): a road starts in its seed's biome, and a legacy dungeon takes the look of the country it is
// entered from. Seed 4242 starts in the desert: a learner is walked on the server (scripted model, no model called)
// until Ta Prohm's gate is offered, then the built client is opened as that learner in headless Chromium: the desert
// the road starts in, and Ta Prohm built in the desert's skin (sand, the desert's trees, bare giants).
//
//   npm run build -w client
//   node client/scripts/skin-check.mjs [outDir]
import { RoadProvider, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/playtests/2026-12-05-biome-skins', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 },
  before: async (runtime) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    await road(runtime, learnerId);
    for (let walked = 0; walked < 12; walked += 1) {
      await talkHere(runtime, learnerId);
      const view = (await road(runtime, learnerId)).data.road;
      if (view.frontier.some((site) => site.offer.dungeon)) break;
      await moveTo(runtime, learnerId, view.rails);
    }
    return learnerId;
  },
});

await game.run(async ({ page, check, shot, tap }) => {
  await game.open();
  const journey = page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' });
  await journey.waitFor({ timeout: 60000 });
  const levelChoice = page.locator('.title-level input[type=radio]').first();
  if (await levelChoice.count()) await levelChoice.check();
  await tap(journey, { timeout: 60000 });
  await page.getByRole('button', { name: 'Map', exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const line = await page.locator('.biome-line').textContent();
  check(/Desert/.test(line), `the road of seed 4242 starts in the desert ("${line}")`);
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; window.__parallangRoad?.pinWeather?.({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.2 }); });
  await page.waitForTimeout(4000);
  await shot('01-the-desert-start');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = ''; });

  await tap(page.getByRole('button', { name: 'Map', exact: true }));
  const node = page.locator('.map-ahead.dungeon');
  await node.waitFor({ timeout: 20000 });
  await node.click();
  await page.waitForTimeout(400);
  await tap(page.locator('.map-choice').getByRole('button', { name: /Enter Ta Prohm|Walk here/ }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  const level = await page.evaluate(() => {
    const world = window.__parallangLevel?.world;
    const materials = new Set();
    world?.scene.traverse((object) => { if (object.isMesh) materials.add(object.material.name); });
    return { name: world?.name ?? null, trees: Boolean(world?.scene.getObjectByName('trees')), sand: materials.has('sand') };
  });
  check(level.name === 'ta-prohm-desert', `Ta Prohm is built in the desert's skin (${level.name})`);
  check(level.trees && level.sand, 'with the road\'s desert trees and a floor of sand');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; window.__parallangLevel?.pinWeather?.({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.2 }); });
  await page.waitForTimeout(4000);
  await shot('02-ta-prohm-in-the-desert');
});
