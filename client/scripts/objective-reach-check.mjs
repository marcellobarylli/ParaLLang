// 2026-12-12 (the owner): the box the player writes in waits, unseen, until the objective box has come into view; after
// 15 s without it an arrow bobs in the bottom right corner, pointing down. Played in the built client at phone size.
//
//   npm run build -w client
//   node client/scripts/objective-reach-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { PHONE, openGame } from './lib/play.mjs';
const out = process.argv[2] ?? 'docs/shots/objective-reach';
// A phone's browser with its toolbars shown leaves less height than the whole screen (the owner's screenshots).
const game = await openGame({ out, provider: (c) => new RoadProvider(c), device: { ...PHONE, viewport: { width: 390, height: 560 } } });
await game.run(async ({ page, shot, tap, check, reveal, say }) => {
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('section.objective-card').waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const state = () => page.evaluate(() => {
    const scroll = document.querySelector('.sheet-scroll');
    const card = document.querySelector('section.objective-card');
    const bar = document.querySelector('.input-bar');
    return {
      cardTop: Math.round(card.getBoundingClientRect().top), viewBottom: Math.round(scroll.getBoundingClientRect().bottom),
      waiting: bar?.classList.contains('waiting'), barVisibility: bar ? getComputedStyle(bar).visibility : null,
      arrow: Boolean(document.querySelector('.objective-nudge')),
    };
  });
  const first = await state();
  console.log('opened:', JSON.stringify(first));
  if (first.cardTop + 32 > first.viewBottom) {
    check(first.waiting && first.barVisibility === 'hidden', 'the reply box waits while the objective is below the view');
    check(!first.arrow, 'no arrow at first');
    await shot('01-waiting');
    await page.waitForTimeout(14500);
    const late = await state();
    console.log('after 16 s:', JSON.stringify(late));
    check(late.arrow, 'the arrow shows after 15 s');
    await shot('02-arrow');
    await page.waitForTimeout(900);
    await shot('03-arrow-bobbed');
    // A tap on the arrow scrolls to the objective; the reply box fades in.
    await page.getByRole('button', { name: 'Scroll down to the objective' }).tap({ force: true }); // it bobs: never "stable"
    await page.waitForTimeout(1200);
    const after = await state();
    console.log('after the tap:', JSON.stringify(after));
    check(!after.waiting && after.barVisibility === 'visible' && !after.arrow, 'the reply box shows and the arrow goes once the objective is in view');
    await shot('04-shown');
    // Scrolled back up, the reply box stays.
    await page.evaluate(() => { const s = document.querySelector('.sheet-scroll'); s.dispatchEvent(new Event('wheel')); s.scrollTop = 0; s.dispatchEvent(new Event('scroll')); });
    await page.waitForTimeout(400);
    check(!(await state()).waiting, 'the reply box stays when the text is scrolled back up');
    await shot('05-back-up');
  } else {
    check(!first.waiting, 'the objective is in view at once and the reply box shows');
    await shot('01-in-view');
  }
  await say('Ciao! Sono di Londra e abito a Roma. Parlo un po\' di italiano.');
  await page.waitForTimeout(2000);
  await shot('06-answered');
});
