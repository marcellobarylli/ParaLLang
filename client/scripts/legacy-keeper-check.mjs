// The owner (2026-12-05): the road's characters as dressed mannequins in the legacy dungeons too. A gate's keeper in a
// legacy dungeon showed the beacon of a character without a model; it now stands at the gate's site as on the road, a
// mannequin dressed by its name, or with "Cloaked characters" on the stand-in. A learner is walked along the road on
// the server (scripted model) until the gate is offered, then the built client enters Ta Prohm in headless Chromium.
//
//   npm run build -w client
//   node client/scripts/legacy-keeper-check.mjs [outDir]
import { RoadProvider, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/legacy-keeper', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 },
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
  const keeperName = await page.evaluate(() => document.querySelector('.dialogue-panel article.npc-message .speaker, .dialogue-panel article.npc-message strong')?.textContent ?? '');
  const atGate = () => page.evaluate(() => window.__parallangLevel?.figures?.find((figure) => figure?.site === 'face_gate') ?? null);
  await page.waitForFunction(() => window.__parallangLevel?.figures?.some((figure) => figure?.keeper), null, { timeout: 30000 });
  const dressed = await atGate();
  check(dressed?.name === 'mannequin' && Boolean(dressed.keeper), `the gate's keeper stands at the Face Gate as a dressed mannequin (${JSON.stringify(dressed && { name: dressed.name, keeper: dressed.keeper, triangles: dressed.triangles })})`);
  check(!keeperName || keeperName.includes(dressed?.keeper ?? '\u0000'), `and it is the character talking ("${keeperName}")`);
  await page.waitForTimeout(2500);
  const visible = await atGate();
  check(visible?.visible === true, `the mannequin is shown (scale ${visible?.scale?.toFixed(2)})`);
  // 2026-12-06 (the owner): the level's own figures are old assets: none stands at any other site.
  const others = await page.evaluate(() => window.__parallangLevel.figures.filter((figure) => figure && figure.site !== 'face_gate').map((figure) => figure.name));
  check(others.length === 0, `no other site holds a figure of the level's own (${others.join(', ') || 'none'})`);
  const triangles = await page.evaluate(() => window.__parallangLevel.sceneTriangles);
  check(Number.isFinite(triangles.total), `the scene holds ${triangles.total} triangles (level ${triangles.level}, markers ${triangles.markers})`);
  await shot('01-keeper-dressed');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; });
  await page.waitForTimeout(1500);
  await shot('01b-keeper-dressed-no-panel');
  await page.evaluate(() => { document.querySelector('.dock').style.visibility = ''; });

  // "Cloaked characters" turns it into the stand-in at once, and off again into the same clothes.
  await tap(page.getByRole('button', { name: /^Menu/ }));
  await tap(page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Settings' }));
  const box = page.getByLabel('Cloaked characters');
  await box.waitFor({ state: 'attached' });
  await box.evaluate((element) => { element.closest('details').open = true; });
  await tap(box);
  await page.waitForFunction(() => window.__parallangLevel.figures.find((figure) => figure?.site === 'face_gate')?.name === 'stand-in', null, { timeout: 10000 });
  check(true, 'with Cloaked characters on, the keeper is the cloaked stand-in');
  await tap(box);
  await page.waitForFunction(() => window.__parallangLevel.figures.find((figure) => figure?.site === 'face_gate')?.name === 'mannequin', null, { timeout: 10000 });
  check((await atGate())?.keeper === dressed.keeper, 'and off again, the same mannequin');
  await tap(page.getByRole('button', { name: 'Close', exact: true }));

  // Pass the gate: the keeper stays at the site until the player walks on.
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const session = runtime.service.encounters.get(learnerId);
  // 2026-12-06: the gate is a duel (the keeper falls at no hearts): every objective met, with a question in Italian.
  const full = runtime.service.definition(session).encounter.objectives.map((objective) => objective.accepted_examples[0]).join(' ');
  const cont = page.getByRole('button', { name: 'Continue' });
  for (let turn = 0; turn < 4 && !(await cont.isVisible()); turn += 1) {
    await say(`${full} E tu, come stai?`);
    await cont.or(page.getByRole('button', { name: 'Send' })).first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(6000);
  }
  await cont.waitFor({ timeout: 60000 });
  await page.waitForTimeout(1000);
  const after = await atGate();
  check(after?.keeper === dressed?.keeper, `after the gate is passed the keeper still stands there (${after?.keeper})`);
  await shot('02-gate-passed');

  // The keeper leaves when the player walks on: the site stays empty, with no old figure in its place.
  await page.evaluate(() => window.__parallangLevel.setKeeper(null));
  await page.waitForTimeout(600);
  check(await atGate() === null, `once the keeper has left, the Face Gate holds no figure (${JSON.stringify(await atGate())})`);
});
