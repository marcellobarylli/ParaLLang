// 2026-12-06 (the owner): the way into a legacy dungeon and out of it, in a real browser. A learner stands before Ta
// Prohm's gate (scripted model, no model called). A review walked to while the gate waits has somebody there; Ta Prohm,
// chosen on the map, is entered through black; out of it, through black again, the camera comes down from the sky.
//
//   npm run build -w client
//   NODE_PATH=<a folder with playwright>/node_modules node client/scripts/place-veil-check.mjs [outDir]
//
// CHROME=1 runs the installed Chrome on the machine's GPU.
import { RoadProvider, fullAnswer, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/place-veil', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 },
  display: { strict: true },
  before: async (runtime) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    for (let unit = 0; unit < 3; unit += 1) {
      await talkHere(runtime, learnerId);
      if (unit < 2) await moveTo(runtime, learnerId, (await road(runtime, learnerId)).data.road.rails);
    }
    return learnerId;
  },
});

await game.run(async ({ page, check, shot, tap, runtime }) => {
  // What the page shows, frame by frame: the veil and how black it is, which 3D view there is, the camera's height.
  await page.addInitScript(() => {
    window.__frames = [];
    const look = () => {
      const veil = document.querySelector('.place-veil');
      const view = window.__parallangRoad;
      window.__frames.push({ t: performance.now(), veil: veil?.className.split(' ')[1] ?? null, black: veil ? Number(getComputedStyle(veil).opacity) : 0, level: Boolean(document.querySelector('.level-canvas')) && Boolean(window.__parallangLevel), y: view?.camera?.position?.y ?? null, x: view?.camera?.position?.x ?? null });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const learner = () => page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const here = async () => (await road(runtime, await learner())).data.road;
  const frames = async () => page.evaluate(() => window.__frames.splice(0));
  const film = async (name, times) => { let last = 0; for (const at of times) { await page.waitForTimeout(at - last); last = at; await shot(`${name}-${String(at).padStart(5, '0')}`); } };
  const pick = async (site) => {
    const open = page.getByRole('button', { name: 'Choose next destination from map' });
    await open.waitFor({ timeout: 60000 });
    await open.evaluate((element) => element.click());
    await page.locator('.road-map-panel').waitFor();
    const mark = page.locator(`.map-ahead[aria-label*="${site.name}"]`).first();
    await mark.waitFor({ timeout: 20000 });
    await mark.dispatchEvent('click');
  };
  // A fight to its end: every objective, with a question, until the way on is there.
  const talkThrough = async () => {
    const box = page.getByRole('textbox', { name: 'Your response' });
    const wayOn = page.getByRole('button', { name: 'Choose next destination from map' });
    for (let turn = 0; turn < 6 && !(await wayOn.count()); turn += 1) {
      await box.waitFor({ timeout: 90000 });
      const before = await page.locator('.dialogue-panel article.npc-message').count();
      await box.fill(`${fullAnswer(runtime, await learner())} E tu come stai?`);
      await page.getByRole('button', { name: 'Send' }).evaluate((element) => element.click());
      await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n, before, { timeout: 60000 });
      await page.waitForTimeout(3500);
    }
    await wayOn.waitFor({ timeout: 60000 });
    await page.waitForTimeout(3000); // the last blow, and the fall
  };
  // How far the beaten character leans (radians; a standing one about 0), by its rig.
  const leans = () => page.evaluate(() => { const out = []; window.__parallangRoad?.world.scene.traverse((each) => { if (each.name === 'duel-rig') out.push(Math.round(each.rotation.z * 100) / 100); }); return { leans: out, sinking: window.__parallangRoad?.stats.sinking ?? null }; });

  await game.open();
  await tap(page.getByRole('button', { name: 'Journathan Returns' }), { timeout: 60000 });
  await page.getByRole('button', { name: 'Choose next destination from map' }).waitFor({ timeout: 90000 });

  // A review, while the gate waits.
  const review = (await here()).frontier.find((site) => site.offer.kind === 'review');
  await frames();
  await pick(review);
  await tap(page.locator('.map-choice').getByRole('button', { name: 'Walk here' }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  check(!/Nobody/.test(await page.locator('.dock').textContent()), `somebody is at ${review.name}, where the map offered a review`);
  check((await frames()).every((frame) => frame.veil === null), 'a walk on the road has no black');
  await shot('01-review');
  await talkThrough();

  // On to another review: the beaten character goes down into the ground as it fell.
  const second = (await here()).frontier.find((site) => site.offer.kind === 'review');
  check((await leans()).leans.some((lean) => lean < -0.4), `the beaten character is down (${JSON.stringify(await leans())})`);
  await pick(second);
  await tap(page.locator('.map-choice').getByRole('button', { name: 'Walk here' }));
  const sinks = [];
  for (let n = 0; n < 45; n += 1) { const now = await leans(); if (now.sinking !== null) sinks.push(now); if (n === 14 || n === 24) await shot(`01-sinking-${n}`); await page.waitForTimeout(80); }
  check(sinks.length > 8 && sinks.every((each) => each.leans.some((lean) => lean < -0.4)), `and keeps its slump all the way down (${sinks.length} readings, ${sinks.filter((each) => !each.leans.some((lean) => lean < -0.4)).length} of them standing)`);
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await talkThrough();

  // Into Ta Prohm.
  const gate = (await here()).frontier.find((site) => site.offer.dungeon);
  await pick(gate);
  await shot('02-map');
  await frames();
  await tap(page.locator('.map-choice').getByRole('button', { name: 'Enter Ta Prohm' }));
  await film('03-enter', [350, 800, 1500, 2200, 3000, 4500]);
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  const passage = (list, label) => {
    const seen = list.map((frame) => frame.veil).filter((veil, n, all) => veil !== all[n - 1]);
    check(JSON.stringify(seen.filter(Boolean)) === JSON.stringify(['closing', 'closed', 'opening']), `${label}: the black closes, holds and opens (${seen.join(', ')})`);
    const swap = list.findIndex((frame, n) => n > 0 && frame.level !== list[n - 1].level);
    check(swap > 0 && list[swap].black > 0.99, `${label}: the place changes behind the black (${list[swap]?.black})`);
    const closed = list.filter((frame) => frame.veil === 'closed');
    console.log(`     black for ${Math.round(closed.at(-1).t - closed[0].t)} ms`);
  };
  passage(await frames(), 'into Ta Prohm');
  await talkThrough();
  await shot('04-in-ta-prohm');

  // Out again, to a site of the road.
  const outside = (await here()).frontier.find((site) => site.offer.kind === 'review');
  await pick(outside);
  await frames();
  await tap(page.locator('.map-choice').getByRole('button', { name: 'Walk here' }));
  await film('05-leave', [350, 800, 1500, 2000, 2500, 3000, 3600, 4500]);
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  const out = await frames();
  passage(out, 'out of Ta Prohm');
  const down = out.filter((frame) => frame.veil === 'opening' || (frame.veil === null && out.indexOf(frame) > out.findIndex((each) => each.veil === 'opening'))).filter((frame) => frame.y !== null);
  const drop = down[0].y - down.at(-1).y;
  check(drop > 20, `the camera is ${Math.round(drop)} m over where it ends when the road fades in, and comes down`);
  check(down.every((frame, n) => n === 0 || frame.y <= down[n - 1].y + 0.5), 'all the way down, never up');
  await page.waitForTimeout(1500);
  await shot('06-landed');
});
