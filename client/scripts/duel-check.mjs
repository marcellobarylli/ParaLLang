// 2026-12-05 (the owner): the encounter as a sword duel. The built client in headless Chromium at phone size, against
// the server with a scripted judge (RoadProvider): the first conversation of the road is fought. The character holds a
// sword and the player one in first person. An answer in English that does the three objectives blocks the blow, and a
// question in English strikes once; with all three done, an answer that says nothing lets the blow through (a heart
// lost); the full answer in Italian primes a critical, and a question in Italian lands it (two hearts).
// 2026-12-06 (the owner): both sides' hearts are pinned to the top of the panel; what a turn cost blinks there three
// times, then shows as lost. Later the same day: the answer's exchange is played again after the reply: "Turn Results"
// flashes, the exchange is fought in the view with the panel away, then the hearts blink. A turn costs each side one
// heart at most, a critical too. A player with no hearts left starts the conversation again. Later still: hearts in
// halves; a critical is two hearts and two blows; the game costs half a heart a side.
//
//   npm run build -w client
//   node client/scripts/duel-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({ out: process.argv[2] ?? 'docs/shots/duel', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 } });

await game.run(async ({ page, check, shot, tap, say, runtime }) => {
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
  check(true, 'the character holds a sword and the player\'s is raised into view');
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.45, rain: 0, cloud: 0.1, wind: 0.2 })); // daylight, for the pictures
  const hearts = () => page.evaluate(() => [...document.querySelectorAll('.duel-bar .duel-side')].map((side) => side.getAttribute('aria-label')));
  check((await hearts()).some((label) => label === 'You: 3 of 3 hearts'), `both sides' hearts in the pinned bar (${(await hearts()).join(', ')})`);
  check(await page.evaluate(() => { const bar = document.querySelector('.duel-bar'); return Boolean(bar) && !bar.closest('.sheet-scroll'); }), 'the bar is outside the scrolling text: always in view');
  await page.waitForTimeout(800);
  await shot('01-en-garde');
  const hideDock = (hidden) => page.evaluate((on) => { document.querySelector('.dock').style.visibility = on ? 'hidden' : ''; }, hidden);
  await hideDock(true);
  await page.waitForTimeout(400);
  await shot('01b-en-garde-no-panel');
  await hideDock(false);

  const replies = () => page.locator('.dialogue-panel article.npc-message').count();
  const foe = () => page.evaluate(() => document.querySelector('.duel-bar .duel-side.foe')?.getAttribute('aria-label'));
  const blinking = (side) => page.locator(`.duel-bar .duel-side${side === 'foe' ? '.foe' : ':not(.foe)'} .heart.blinking`).count();
  // One answer: sent, the reply in; "Turn Results", the exchange in the view with the panel away, then the hearts it
  // cost blink and show as lost.
  const turn = async (text, { player = 0, foe: theirs = 0, deflected = true, struck = false, critical = false, picture = null } = {}) => {
    const before = await replies();
    await say(text);
    await page.locator('.turn-results').waitFor({ timeout: 60000 });
    const results = await page.locator('.turn-results').textContent();
    check(await page.evaluate(() => document.querySelector('section.sheet')?.matches('.fighting')), `"Turn Results" flashes, the panel away (${results})`);
    if (picture) await shot(`${picture}-results`);
    await page.waitForFunction(() => window.__parallangRoad.duel.exchange, null, { timeout: 5000, polling: 16 });
    const exchange = await page.evaluate(() => window.__parallangRoad.duel.exchange);
    check(exchange.deflected === deflected && exchange.struck === struck && (exchange.critical === true) === critical, `then the exchange is played: ${JSON.stringify(exchange)}`);
    await page.waitForTimeout(450);
    if (!deflected) check(await page.locator('.duel-wound').count() > 0, 'the blow that gets through flashes red');
    if (picture) await shot(`${picture}-exchange`);
    await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n && !document.querySelector('section.sheet')?.matches('.fighting'), before, { timeout: 8000 });
    if (player || theirs) await page.waitForFunction(() => document.querySelectorAll('.duel-bar .heart.blinking').length > 0, null, { timeout: 3000 });
    const seen = { player: await blinking('player'), foe: await blinking('foe'), banner: await page.locator('.duel-line').count() };
    if (picture) await shot(picture);
    check(seen.player === player && seen.foe === theirs, `"${text}": after the exchange ${player} of your hearts and ${theirs} of theirs blink (${seen.player}, ${seen.foe})`);
    check(seen.banner === 0, 'no banner');
    await page.waitForTimeout(1700);
    check(await page.locator('.duel-bar .heart.blinking').count() === 0, 'the blinking is over after three blinks');
  };

  // 2026-12-06 (the owner): the three objectives done in English block; a question in English strikes once.
  await turn('I am fine, how are you', { foe: 1, struck: true });
  check((await hearts()).some((label) => label === 'You: 3 of 3 hearts'), `no heart lost to the English answer (${(await hearts()).join(', ')})`);
  check(/2 of 3/.test(await foe() ?? ''), `the character loses one heart (${await foe()})`);

  // With all three done, an answer that says nothing: the blow gets through.
  await turn('...', { player: 1, deflected: false, picture: '02-heart-blinks' });
  check((await hearts()).some((label) => label === 'You: 2 of 3 hearts'), `then shown as lost (${(await hearts()).join(', ')})`);

  // Two more: the last hearts go, and the conversation is started again.
  await turn('...', { player: 1, deflected: false });
  await turn('...', { player: 1, deflected: false });
  await page.locator('.beaten-note').waitFor({ timeout: 5000 });
  check(await page.locator('section.sheet textarea').count() === 0, 'out of hearts: no reply box');
  await shot('04-beaten');
  await tap(page.getByRole('button', { name: 'Start the conversation again' }));
  await page.waitForFunction(() => [...document.querySelectorAll('.duel-bar .duel-side')].every((side) => /: 3 of 3 hearts$/.test(side.getAttribute('aria-label'))), null, { timeout: 60000 });
  check(true, 'the conversation starts again with three hearts each');
  await page.locator('section.sheet textarea').waitFor({ timeout: 60000 });
  check(await page.locator('.beaten-note').count() === 0, 'and the reply box is back');

  // 2026-12-06 (the owner): the full answer in Italian and a question in Italian: primed, and the critical lands at
  // once: two hearts, and two blows seen.
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const session = runtime.service.encounters.get(learnerId);
  const full = runtime.service.definition(session).encounter.objectives.map((objective) => objective.accepted_examples[0]).join(' ');
  const watch = page.evaluate(() => new Promise((resolve) => {
    const seen = { second: false, hits: 0 };
    const tick = () => { const ex = window.__parallangRoad.duel.exchange; if (ex?.second) seen.second = true; if (seen.second && !ex) { resolve(seen); return; } requestAnimationFrame(tick); };
    tick();
  }));
  await turn(`${full} E tu come stai`, { foe: 2, struck: true, critical: true, picture: '03-critical' });
  const blows = await watch;
  check(blows.second, 'the critical is two blows: a second strike follows the first');
  check(/1 of 3/.test(await foe() ?? ''), `the critical takes two hearts (${await foe()})`);
});
