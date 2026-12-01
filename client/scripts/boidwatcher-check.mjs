// Round 245: the follower of the boids in a real browser. A learner is walked along the road's rails on the server
// (scripted model) until the boidwatcher takes a site of the frontier (a chance of 0.1 at each hop); the built client is
// then opened as that learner in headless Chromium at phone size: the map's sign with a bird on it, the walk to him,
// and his figure (the follower's, dressed for a safari) at the site.
//
//   npm run build -w client
//   node client/scripts/boidwatcher-check.mjs [outDir]
import { RoadProvider, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { PHONE, openGame } from './lib/play.mjs';

let hops = 0;
const game = await openGame({
  device: PHONE, out: process.argv[2] ?? 'docs/rounds/245/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 },
  before: async (runtime, content) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    await road(runtime, learnerId);
    for (let walked = 0; walked < 150; walked += 1) {
      await talkHere(runtime, learnerId);
      const view = (await road(runtime, learnerId)).data.road;
      hops = view.hops;
      if (view.frontier.some((site) => site.offer.kind === 'boids')) break;
      // A gate's site would take the walk into a dungeon: back to the first unit then (the developer's jump), as
      // abyss-check.mjs does, so the walk stays on the road.
      let next = view.frontier.find((site) => site.id === view.rails && !site.offer.dungeon) ?? view.frontier.find((site) => !site.offer.dungeon);
      if (!next) {
        const jumped = (await api(runtime, '/api/road/jump', { learnerId, method: 'POST', body: { unitId: content.curriculum.units[0].id } })).data.road;
        next = jumped.frontier.find((site) => !site.offer.dungeon);
      }
      await moveTo(runtime, learnerId, next.id);
    }
    return learnerId;
  },
});

await game.run(async ({ page, check, shot, tap }) => {
  await game.open();
  const level = page.locator('.title-level input[type=radio]').first();
  await page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }).waitFor({ timeout: 60000 });
  if (await level.count()) await level.check();
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }), { timeout: 60000 });
  await page.getByRole('button', { name: 'Map', exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  check(hops > 0, `the boidwatcher took a site after ${hops} hops`);
  await tap(page.getByRole('button', { name: 'Map', exact: true }));
  const sign = page.locator('.map-ahead.kind-boids');
  await sign.waitFor({ timeout: 20000 });
  check(await sign.count() === 1, 'the map shows one site as his');
  check(await sign.locator('.bird').count() === 1 && await sign.locator('text').count() === 0, 'its sign is a bird, not a letter');
  check(!/rails/.test(await sign.getAttribute('class')), 'not the pacing\'s choice');
  check(/Boidwatching, A man with binoculars/.test(await sign.getAttribute('aria-label')), `labelled "${await sign.getAttribute('aria-label')}"`);
  await sign.click();
  await page.waitForTimeout(400);
  await shot('01-the-map-with-a-bird');
  const card = await page.locator('.map-choice').textContent();
  check(/Cuthbert Plover/.test(card) && /follower of the boids/.test(card), 'the choice names Cuthbert Plover, a follower of the boids');
  await tap(page.locator('.map-choice').getByRole('button', { name: 'Walk here' }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  check(/CUTHBERT PLOVER/i.test(await page.locator('.dialogue-panel').innerText()), 'the walk opens his conversation');
  const figure = await page.evaluate(() => { let found = 0; window.__parallangRoad.world.scene.traverse((object) => { if (object.name === 'follower-safari') found += 1; }); return found; });
  check(figure === 1, 'his figure stands at the site, the follower\'s dressed for a safari');
  await page.waitForTimeout(3000);
  await shot('02-talking-to-cuthbert');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; window.__parallangRoad?.pinWeather?.({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.2 }); });
  await page.waitForTimeout(5000);
  await shot('03-cuthbert-at-the-site');
});
