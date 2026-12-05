// 2026-12-05 (the owner): the encounter as a sword duel. The built client in headless Chromium at phone size, against
// the server with a scripted judge (RoadProvider): the first conversation of the road is fought. The character holds a
// sword and the player one in first person. No answer lets the character's blow through (a heart lost, a red flash); an
// answer in English blocks it, and a question in English strikes once; the answer in Italian primes a critical, and a
// question in Italian lands it (two hearts), which beats the character.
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
  const hearts = () => page.evaluate(() => [...document.querySelectorAll('.objective-card .duel-side')].map((side) => side.getAttribute('aria-label')));
  check((await hearts()).some((label) => label === 'You: 3 of 3 hearts'), `both sides' hearts in the box (${(await hearts()).join(', ')})`);
  await page.waitForTimeout(800);
  await shot('01-en-garde');
  const hideDock = (hidden) => page.evaluate((on) => { document.querySelector('.dock').style.visibility = on ? 'hidden' : ''; }, hidden);
  await hideDock(true);
  await page.waitForTimeout(400);
  await shot('01b-en-garde-no-panel');
  await hideDock(false);

  // No answer: the blow gets through.
  const replies = () => page.locator('.dialogue-panel article.npc-message').count();
  const foe = () => page.evaluate(() => document.querySelector('.objective-card .duel-side.foe')?.getAttribute('aria-label'));
  let before = await replies();
  await say('...');
  await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n, before, { timeout: 60000 });
  await hideDock(true);
  await page.waitForTimeout(250);
  await shot('02-lunge');
  const flash = await page.locator('.duel-wound').count();
  check(flash === 1, 'the screen flashes red when the blow gets through');
  await page.waitForTimeout(1500);
  await hideDock(false);
  check((await page.locator('.duel-wounded').count()) === 1, 'the banner says the blow got through');
  check((await hearts()).some((label) => label === 'You: 2 of 3 hearts'), `a heart lost (${(await hearts()).join(', ')})`);

  // An answer in English blocks; a question in English strikes once.
  before = await replies();
  await say('I am fine, how are you');
  await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n, before, { timeout: 60000 });
  await page.waitForTimeout(2600);
  check((await page.locator('.duel-parried').count()) === 1, 'an answer in English blocks');
  check((await hearts()).some((label) => label === 'You: 2 of 3 hearts'), `no heart lost to the English answer (${(await hearts()).join(', ')})`);
  check((await page.locator('.duel-struck').count()) === 1 && (await page.locator('.duel-critical').count()) === 0, 'the English question strikes once, no critical');
  check(/2 of 3/.test(await foe() ?? ''), `the character loses one heart (${await foe()})`);

  // An answer in Italian that leaves a point of the line unanswered (the scripted judge marks "altrove" so): a heart.
  before = await replies();
  await say('Sto bene altrove');
  await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n, before, { timeout: 60000 });
  await page.waitForTimeout(2600);
  check((await hearts()).some((label) => label === 'You: 1 of 3 hearts'), `a point left unanswered costs a heart (${(await hearts()).join(', ')})`);

  // The full answer in Italian and a question in Italian: primed, and the critical lands at once.
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const session = runtime.service.encounters.get(learnerId);
  const full = runtime.service.definition(session).encounter.objectives.map((objective) => objective.accepted_examples[0]).join(' ');
  before = await replies();
  await say(`${full} E tu come stai`);
  await page.waitForFunction((n) => document.querySelectorAll('.dialogue-panel article.npc-message').length > n, before, { timeout: 60000 });
  await hideDock(true);
  await page.waitForTimeout(280);
  await shot('03-parry');
  await page.waitForTimeout(820);
  await shot('04-swing');
  await page.waitForTimeout(260);
  await shot('05-critical');
  await page.waitForTimeout(1200);
  await hideDock(false);
  check((await page.locator('.duel-critical').count()) === 1, 'the banner says the critical struck twice');
  check((await page.locator('.duel-won').count()) === 1, 'the critical takes the last two hearts and wins the duel');
  const state = await page.evaluate(() => window.__parallangRoad.duel);
  check(state.down > 0, `the character is beaten, down on its knees (${JSON.stringify(state)})`);
  await hideDock(true);
  await page.waitForTimeout(300);
  await shot('06-beaten');
  await hideDock(false);
  await shot('07-won-panel');
});
