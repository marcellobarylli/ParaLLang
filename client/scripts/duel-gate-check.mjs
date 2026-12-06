// 2026-12-05 (the owner): the duel at a gate in a legacy dungeon (levelView.js). A learner is walked along the road on
// the server (scripted model) until Ta Prohm's gate is offered; the built client enters it in headless Chromium, the
// keeper holds a sword, and the gate is won once every objective is met: the full answer in Italian with a question in
// Italian is a critical (two hearts), and one more question takes the last (2026-12-06: a statement in Italian primes,
// so it is a critical too).
//
//   npm run build -w client
//   node client/scripts/duel-gate-check.mjs [outDir]
import { RoadProvider, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/duel-gate', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 },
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

await game.run(async ({ page, check, shot, tap, say, runtime }) => {
  await game.open();
  const journey = page.getByRole('button', { name: 'Journathan Returns' });
  await journey.waitFor({ timeout: 60000 });
  const level = page.locator('.title-level input[type=radio]').first();
  if (await level.count()) await level.check();
  await tap(journey, { timeout: 60000 });
  await page.getByRole('button', { name: 'Map', exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await tap(page.getByRole('button', { name: 'Map', exact: true }));
  const node = page.locator('.map-ahead.dungeon');
  await node.waitFor({ timeout: 20000 });
  await node.click();
  await page.waitForTimeout(400);
  await tap(page.locator('.map-choice').getByRole('button', { name: /Enter Ta Prohm|Walk here/ }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangLevel?.duel?.opponent && window.__parallangLevel.duel.shown >= 1, null, { timeout: 40000 });
  check(true, 'the gate\'s keeper holds a sword and the player\'s is raised');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; });
  await page.waitForTimeout(600);
  await shot('01-gate-en-garde');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = ''; });
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const full = () => { const session = runtime.service.encounters.get(learnerId); return runtime.service.definition(session).encounter.objectives.map((objective) => objective.accepted_examples[0]).join(' '); };
  const replies = () => page.locator('.dialogue-panel article.npc-message').count();
  for (const text of [`${full()} E tu come stai`, 'Dove abiti']) {
    const before = await replies();
    await say(text);
    await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n, before, { timeout: 60000 });
    await page.waitForTimeout(2600);
  }
  // The pinned bar shows the keeper with no hearts left (there is no banner since 2026-12-06).
  const won = await page.waitForFunction(() => /: 0 of 3 hearts$/.test(document.querySelector('.duel-bar .duel-side.foe')?.getAttribute('aria-label') ?? ''), null, { timeout: 10000 }).then(() => true, () => false);
  check(won, `a critical and one more question, with every objective met, win the gate (${await page.evaluate(() => document.querySelector('.duel-bar .duel-side.foe')?.getAttribute('aria-label'))})`);
  await page.waitForFunction(() => window.__parallangLevel.duel.down > 0, null, { timeout: 8000 }).catch(() => {}); // after the exchange
  const state = await page.evaluate(() => window.__parallangLevel.duel);
  check(state.down > 0, `the keeper is beaten (${JSON.stringify(state)})`);
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; });
  await page.waitForTimeout(400);
  await shot('02-gate-beaten');
});
