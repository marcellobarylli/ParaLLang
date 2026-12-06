// 2026-12-06 (the owner): the Ninja. The built client in headless Chromium at phone size, against the server with a
// scripted judge (RoadProvider) whose replies are held back, as a model's are. A game whose class is the Ninja: the
// player holds a shuriken, not a sword; an answer in a duel opens Word Pop 3D (the Ninja's game) with shurikens for
// answers. 2026-12-06 (the owner): no exchange follows the reply (no dodge, no thrown shuriken: the answer's exchange is
// not played); the heart the thrown word took blinks in the hearts pinned to the top of the panel. The menu's Class
// names the Ninja, and Settings offers no mini game.
//
//   npm run build -w client
//   node client/scripts/ninja-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const WAIT = 6000; // the reply's delay, milliseconds
const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/ninja',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: { breathing: true },
  delays: { '/api/encounter/dialogue': WAIT },
});
await game.page.addInitScript(() => { if (!localStorage.getItem('parallang.class')) localStorage.setItem('parallang.class', 'ninja'); });

await game.run(async ({ page, check, shot, tap, say }) => {
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.45, rain: 0, cloud: 0.1, wind: 0.2 }));
  await page.waitForTimeout(800);
  const duel = () => page.evaluate(() => window.__parallangRoad.duel);
  let d = await duel();
  check(d.weapon === 'shuriken' && d.starHeld, `the Ninja holds a shuriken (weapon ${d.weapon}, held ${d.starHeld})`);
  await shot('01-shuriken-in-hand');

  // The Ninja's game: Word Pop 3D, its answers shurikens.
  await say('I am fine, how are you');
  await page.waitForFunction(() => window.__parallangRoad?.wordThrow?.state.playing, null, { timeout: 8000 });
  check(true, 'an answer in the duel opens Word Pop 3D');
  await page.waitForTimeout(700);
  const stars = await page.evaluate(() => window.__parallangRoad.wordThrow.state.boards.length);
  check(stars === 3, `three answers at the bottom (${stars})`);
  await shot('02-shuriken-answers');
  // The right one, thrown straight.
  const right = await page.evaluate(() => window.__parallangRoad.wordThrow.state.boards.findIndex((board) => board.right));
  await page.evaluate((index) => window.__parallangRoad.wordThrow.throwAt(index), right);
  await page.waitForTimeout(250);
  await shot('03-shuriken-answer-thrown');
  // The reply comes: the next throw is the last.
  await page.waitForFunction(() => window.__wordThrowEvents?.some((event) => event.kind === 'hit'), null, { timeout: 8000 });
  await page.waitForTimeout(WAIT);
  const again = await page.evaluate(() => window.__parallangRoad.wordThrow.state.boards.findIndex((board) => board.right));
  if (await page.evaluate(() => window.__parallangRoad.wordThrow.state.playing)) await page.evaluate((index) => window.__parallangRoad.wordThrow.throwAt(index), again);
  await page.waitForFunction(() => !window.__parallangRoad.wordThrow.state.playing, null, { timeout: 15000 });

  // 2026-12-06 (the owner): no exchange after the game: no dodge, no thrown shuriken. What the turn cost the character
  // blinks, summed: the question's strike ("how are you") and the thrown word's hit, two hearts.
  const blinked = await page.waitForFunction(() => document.querySelectorAll('.duel-bar .duel-side.foe .heart.blinking').length > 0, null, { timeout: 8000, polling: 16 }).then(() => page.locator('.duel-bar .duel-side.foe .heart.blinking').count(), () => 0);
  console.log('     bar:', await page.evaluate(() => [...document.querySelectorAll('.duel-bar .duel-side')].map((side) => `${side.getAttribute('aria-label')} [${side.querySelectorAll('.heart.blinking').length} blinking]`).join(' | ')), 'hits sent:', game.sent.filter((entry) => entry.path === '/api/encounter/duel-hit').length);
  await shot('04-heart-blinks');
  check(blinked === 2, `the question's strike and the thrown word's hit blink together in the pinned bar (${blinked} hearts)`);
  d = await duel();
  check(d.exchange === null && !(d.dodge > 0.1) && !d.thrown, `no exchange played after the reply (exchange ${JSON.stringify(d.exchange)}, dodge ${d.dodge}, thrown ${d.thrown})`);

  // The menu's Class, and no mini game in Settings.
  await page.waitForTimeout(2500);
  await tap(page.getByRole('button', { name: /^Menu/ }));
  const row = await page.getByRole('button', { name: /^Class/ }).textContent();
  check(/Ninja/.test(row), `the menu's Class names the class (${row.trim()})`);
  await tap(page.getByRole('button', { name: /^Class/ }));
  await page.waitForTimeout(300);
  await shot('07-class-sheet');
  await tap(page.getByRole('region', { name: 'Class' }).getByRole('button', { name: 'Close' }));
  await tap(page.getByRole('button', { name: /^Menu/ }));
  await tap(page.getByRole('button', { name: 'Settings' }));
  check(await page.getByLabel('While you wait').count() === 0, 'Settings offers no mini game');
});
