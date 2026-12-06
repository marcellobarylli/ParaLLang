// 2026-12-06 (the owner): the Ninja. The built client in headless Chromium at phone size, against the server with a
// scripted judge (RoadProvider) whose replies are held back, as a model's are. A game whose class is the Ninja: the
// player holds a shuriken, not a sword; an answer in a duel opens Word Pop 3D (the Ninja's game) with shurikens for
// answers. 2026-12-06 (the owner), later: after the game "Turn Results" flashes and the exchange follows (the dodge, the
// thrown shuriken); one heart of the character's blinks in the hearts pinned to the top of the panel (one a side a turn). The menu's Class
// names the Ninja, and Settings offers no mini game.
// 2026-12-06 (the owner): the Ninja needs distance: for the game the camera leaps back (leap.js) to 9 m in an arc,
// with the placard grown to keep its size on the screen, and leaps forward again once the game is over.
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

  // The Ninja's game: Word Pop 3D, its answers shurikens. The eye's height is kept each frame, for the leap's arc.
  await page.evaluate(() => {
    const leap = { stand: null, path: [], landed: null };
    window.__leap = leap;
    const keep = () => {
      const road = window.__parallangRoad;
      const [back, y] = [road.director.back, road.camera.position.y];
      if (leap.landed === null) { if (back === 0) leap.stand = y; else if (back < 1) leap.path.push([back, y]); else leap.landed = y; }
      requestAnimationFrame(keep);
    };
    requestAnimationFrame(keep);
  });
  await say('I am fine, how are you');
  await page.waitForFunction(() => window.__parallangRoad?.wordThrow?.state.playing, null, { timeout: 8000 });
  check(true, 'an answer in the duel opens Word Pop 3D');
  await page.waitForFunction(() => window.__parallangRoad.director.back > 0.3, null, { timeout: 3000, polling: 16 });
  await shot('01a-leap-back');
  await page.waitForFunction(() => window.__parallangRoad.director.back === 1, null, { timeout: 3000 });
  // The arc: the eye's height over the straight line from where it stood to where it landed, frame by frame.
  const arc = await page.evaluate(() => {
    const { stand, path, landed } = window.__leap;
    const share = (b) => b * b * (3 - 2 * b); // leap.js leapShare
    return Math.max(...path.map(([b, y]) => y - (stand + (landed - stand) * share(b))));
  });
  check(arc > 0.4, `the camera leaps back in an arc (${arc.toFixed(2)} m over the straight line at its top)`);
  const leapt = await page.evaluate(() => ({ close: window.__parallangRoad.director.close, size: window.__parallangRoad.wordThrow.state.placard?.size }));
  check(leapt.close === 0 && leapt.size > 2.2, `it stands back for the game, not stepped in (the placard grown ${leapt.size?.toFixed(2)}× to keep its size on the screen)`);
  await page.waitForTimeout(500);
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
  await page.waitForFunction(() => window.__parallangRoad.director.back > 0 && window.__parallangRoad.director.back < 0.7, null, { timeout: 3000, polling: 16 }).catch(() => {});
  await shot('03a-leap-forward');
  await page.waitForFunction(() => window.__parallangRoad.director.back === 0, null, { timeout: 3000 });
  check(true, 'once the game is over the camera leaps forward again');

  // 2026-12-06 (the owner), later: after the game "Turn Results" flashes and the answer's exchange is played: the dodge,
  // and the shuriken thrown for the question. The question's strike ("how are you") takes a heart and the thrown word's
  // hit half of one.
  await page.locator('.turn-results').waitFor({ timeout: 8000 });
  const results = await page.locator('.turn-results').textContent();
  check(/dodged/.test(results) && /shuriken struck/.test(results), `"Turn Results" flashes (${results})`);
  await shot('03b-turn-results');
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange, null, { timeout: 5000, polling: 16 });
  let dodged = 0;
  let thrown = false;
  for (let n = 0; n < 40; n += 1) {
    d = await duel();
    dodged = Math.max(dodged, d.dodge ?? 0);
    thrown = thrown || Boolean(d.thrown);
    if (!d.exchange) break;
    if (n === 8) await shot('03c-dodge');
    await page.waitForTimeout(60);
  }
  check(dodged > 0.1 && thrown, `then the exchange: the dodge (${dodged.toFixed(2)}) and the thrown shuriken (${thrown})`);
  const blinked = await page.waitForFunction(() => document.querySelectorAll('.duel-bar .duel-side.foe .heart.blinking').length > 0, null, { timeout: 8000, polling: 16 }).then(() => page.locator('.duel-bar .duel-side.foe .heart.blinking').count(), () => 0);
  console.log('     bar:', await page.evaluate(() => [...document.querySelectorAll('.duel-bar .duel-side')].map((side) => `${side.getAttribute('aria-label')} [${side.querySelectorAll('.heart.blinking').length} blinking]`).join(' | ')), 'hits sent:', game.sent.filter((entry) => entry.path === '/api/encounter/duel-hit').length);
  await shot('04-heart-blinks');
  check(blinked === 2, `a heart and a half of theirs blink: the strike's and the thrown word's half (${blinked} hearts blinking)`);
  await page.waitForTimeout(1600);
  const theirs = await page.evaluate(() => document.querySelector('.duel-bar .duel-side.foe')?.getAttribute('aria-label'));
  check(/1\.5 of 3/.test(theirs ?? ''), `then shown: ${theirs}`);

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
