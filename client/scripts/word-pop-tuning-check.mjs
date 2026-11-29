// Round 230: developer mode's "Word Pop tuning" window in a real browser (headless Chromium, phone size): opened from
// Settings, a practice game under the sliders, a slider moved and kept, the line to report. Pictures.
//
//   npm run build -w client
//   node client/scripts/word-pop-tuning-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({ out: process.argv[2] ?? 'docs/rounds/230/shots', provider: (content) => new RoadProvider(content), display: { dev: true } });
await game.run(async ({ page, check, shot, tap }) => {
  await game.open();
  await tap(page.getByRole('button', { name: /^Menu/ }), { timeout: 60000 });
  await tap(page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Settings' }));
  // Developer mode on: its group is open already.
  const open = page.getByRole('button', { name: 'Word Pop tuning' });
  await open.scrollIntoViewIfNeeded();
  await shot('01-settings-developer');
  await tap(open);
  const window = page.getByRole('dialog', { name: 'Word Pop tuning' });
  await window.waitFor({ timeout: 5000 });
  await page.waitForFunction(() => document.querySelector('.word-pop')?.wordPopGame?.phase === 'play', null, { timeout: 8000 });
  check(await window.getByRole('slider').count() === 7, 'seven sliders: the throw, its cap, friction, bounce and the word\'s three speeds');
  check(/throwScale=0\.5 maxThrow=1400 friction=0\.55 bounce=0\.86 wordSpeed=46 wordQuicken=7 wordMax=112/.test(await window.locator('code').textContent()), 'the line to report shows the defaults');
  await page.waitForTimeout(600);
  await shot('02-window');
  await window.getByLabel('Word speed (px/s)').fill('100');
  const speed = await page.evaluate(() => new Promise((done) => setTimeout(() => done(Math.abs(document.querySelector('.word-pop').wordPopGame.prompt.vx)), 200)));
  check(speed === 100, `the word's speed follows the slider at once (${speed} px/s)`);
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('parallang.wordPopTune')).wordSpeed) === 100, 'and is kept in this browser');
  await tap(window.getByRole('button', { name: 'Close' }));
  check(await window.count() === 0, 'Close closes it');
});
