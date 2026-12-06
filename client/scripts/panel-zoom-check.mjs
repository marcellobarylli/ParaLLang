// 2026-12-06 (the owner): the camera's distance in a conversation no longer follows the panel; later the same day,
// nothing in the view does (the part of the screen framed is the panel-down one, whatever the panel). Pulled up, the panel
// sent the camera back to 14 m; dragged down, it stood at 6.5 m, the distance the owner wants. The check opens the
// road's first conversation in headless Chromium at phone size, reads the hold's distance with the panel up, half way
// down and down (moved with the keyboard, as the handle allows), and reads it each time; then sends an answer with Word Slash on and reads the distance
// while the game is played (the camera steps in for a fight).
//
//   npm run build -w client
//   node client/scripts/panel-zoom-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/panel-zoom',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: { breathing: true },
  delays: { '/api/encounter/dialogue': 9000 },
});

await game.run(async ({ page, check, shot, tap, say }) => {
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.45, rain: 0, cloud: 0.1, wind: 0.2 }));
  await page.waitForTimeout(1500);
  const frame = () => page.evaluate(() => window.__parallangRoad.stats.frame);
  const sheetTop = () => page.evaluate(() => Math.round(document.querySelector('section.sheet')?.getBoundingClientRect().top ?? -1));
  const up = await frame();
  const tops = [await sheetTop()];
  await shot('01-panel-up');
  // Half way down: the panel covers the bottom of the screen (on the owner's phone, a full panel did too).
  await page.locator('.sheet-handle').first().focus();
  for (let n = 0; n < 3; n += 1) await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1500);
  const half = await frame();
  tops.push(await sheetTop());
  await shot('02-panel-half');
  await page.locator('.sheet-handle').first().focus();
  await page.keyboard.press('End');
  await page.waitForTimeout(1500);
  const down = await frame();
  tops.push(await sheetTop());
  check(tops[0] < tops[1] && tops[1] < tops[2], `the panel moved: its top at ${tops.join(', ')} px`);
  await shot('03-panel-down');
  const viewHeight = await page.evaluate(() => window.innerHeight);
  // 2026-12-06 (the owner): moving the text changes nothing in the view: the part framed is the same, up, half way, down.
  const frames = [up, half, down].map((entry) => `${Math.round(entry.free.centreY)}/${Math.round(entry.free.height)}`).join(', ');
  check([half, down].every((entry) => Math.abs(entry.free.centreY - up.free.centreY) < 3 && Math.abs(entry.free.height - up.free.height) < 3), `the framed part of the screen is the same up, half way and down (middle/height ${frames} px)`);
  check(down.free.height > viewHeight * 0.75, `and is the panel-down view (${Math.round(down.free.height)} of ${viewHeight} px)`);
  const distances = [up, half, down].map((entry) => entry.distance.toFixed(2)).join(', ');
  check([half, down].every((entry) => Math.abs(entry.distance - up.distance) < 0.01), `the hold's distance is the same with the panel up, half way and down (${distances} m)`);
  check(Math.abs(up.distance - 6.5) < 0.01, `and is 6.5 m (${up.distance.toFixed(2)} m)`);
  await page.locator('.sheet-handle').first().focus();
  await page.keyboard.press('Home');
  await page.waitForTimeout(800);

  await say('Yes, I am fine');
  await page.waitForFunction(() => window.__parallangRoad?.wordSlash?.state.playing, null, { timeout: 5000 });
  await page.waitForTimeout(1200);
  const fight = await frame();
  check(fight.close > 0.99, `in Word Slash the camera has stepped in (close ${fight.close.toFixed(2)})`);
  await shot('04-word-slash');
});
