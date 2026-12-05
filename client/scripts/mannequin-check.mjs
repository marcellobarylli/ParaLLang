// The owner (2026-12-05): the road's characters as dressed mannequins, and the cloaked stand-ins behind a switch. Opens the built
// client in headless Chromium at the road's first site: by default every character is a mannequin; Settings,
// "Cloaked characters", turns them into round 144's stand-ins at once, and off again into the same mannequins.
//
//   npm run build -w client
//   node client/scripts/mannequin-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({ out: process.argv[2] ?? 'docs/shots/mannequins', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 } });

await game.run(async ({ page, check, shot, tap }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('parallang.title')) localStorage.setItem('parallang.title', JSON.stringify({ seed: 4242, at: '0,0' })); });
  await game.toRoad();
  await page.waitForFunction(() => window.__parallangRoad?.stats?.figures > 0, null, { timeout: 60000 });
  const looks = () => page.evaluate(() => window.__parallangRoad.stats.looks);
  const dressed = await looks();
  check(dressed.length >= 1 && dressed.every((name) => name === 'mannequin'), `by default the characters are mannequins (${dressed.join(', ')})`);
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('parallang.display')).cloaks === false), 'the switch is stored off');
  const clear = () => page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; window.__parallangRoad.pinWeather({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.2 }); });
  await clear();
  await page.waitForTimeout(2500);
  await shot('01-mannequins');

  await page.evaluate(() => { document.querySelector('.dock').style.visibility = ''; });
  await tap(page.getByRole('button', { name: /^Menu/ }));
  await tap(page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Settings' }));
  const box = page.getByLabel('Cloaked characters');
  await box.waitFor({ state: 'attached' });
  check(!(await box.isChecked()), 'Settings has "Cloaked characters", off');
  await box.evaluate((element) => { element.closest('details').open = true; });
  await tap(box);
  await page.waitForTimeout(500);
  const cloaked = await looks();
  check(cloaked.length === dressed.length && cloaked.every((name) => name === 'stand-in'), `ticked, they are the cloaked stand-ins at once (${cloaked.join(', ')})`);
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('parallang.display')).cloaks === true), 'and it is stored');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Close settings' }).click({ timeout: 3000 }).catch(() => {});
  await clear();
  await page.waitForTimeout(1500);
  await shot('02-cloaked');

  await page.evaluate(() => { document.querySelector('.dock').style.visibility = ''; });
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('parallang.display')); return d; });
  await page.evaluate(() => window.__parallangRoad.setCloaks(false));
  check(JSON.stringify(await looks()) === JSON.stringify(dressed), 'off again, the same mannequins');
});
