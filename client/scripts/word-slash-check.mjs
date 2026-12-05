// 2026-12-05 (the owner): Word Slash, played in the built client in headless Chromium at phone size, against the
// server with a scripted judge (RoadProvider) whose replies are held back, as a model's are. With "While you wait" set
// to Word Slash, an answer in a duel opens the game at once: the word hangs on the placard on the character's chest and
// three answers are buttons at the bottom. The check taps a wrong one (the character's blow gets through), then the
// right one (the player's sword strikes), and once the reply is in, the last tap; then one heart each is counted.
// 2026-12-05 (the owner): Word Slash is the default, and after the last tap the panel stays away while the answer's
// exchange is played (the character's attack, the block, the strike back), and comes back after it.
//
//   npm run build -w client
//   node client/scripts/word-slash-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const WAIT = 14000; // the reply's delay, milliseconds
const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/word-slash',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: { breathing: true }, // 2026-12-05 (the owner): Word Slash is the default
  delays: { '/api/encounter/dialogue': WAIT },
});

await game.run(async ({ page, check, shot, tap, say, sent }) => {
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.45, rain: 0, cloud: 0.1, wind: 0.2 }));
  await page.waitForTimeout(600);
  const state = () => page.evaluate(() => window.__parallangRoad.wordSlash.state);
  const hearts = () => page.evaluate(() => [...document.querySelectorAll('.objective-card .duel-side')].map((side) => side.getAttribute('aria-label')).join(' | '));
  const before = await hearts();

  const sentAt = Date.now();
  await say('Yes, I am fine');
  await page.waitForFunction(() => window.__parallangRoad?.wordSlash?.state.playing, null, { timeout: 5000 });
  check(Date.now() - sentAt < 1500, `the game opens at once (${Date.now() - sentAt} ms after Send)`);
  let s = await state();
  check(s.placard?.text === s.prompt.text, `the word "${s.prompt.text}" hangs on the character's chest (${s.prompt.sense === 'target' ? 'in Italian, answers in English' : 'in English, answers in Italian'})`);
  const buttons = page.locator('.word-slash-option');
  check(await buttons.count() === 3, `three answers: ${(await buttons.allTextContents()).join(', ')}`);
  const box = await buttons.first().boundingBox();
  const size = await buttons.first().evaluate((el) => getComputedStyle(el).fontSize);
  check(box.height >= 44 && parseFloat(size) >= 13.5, `the answers are large to tap and read (${Math.round(box.height)} px high, ${size} type)`);
  await page.waitForTimeout(500);
  await shot('01-word-and-answers');

  // A wrong tap: the character's blow gets through.
  const wrong = s.options.findIndex((option) => !option.right);
  await tap(buttons.nth(wrong));
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange?.deflected === false, null, { timeout: 3000 });
  await page.waitForTimeout(420);
  await shot('02-wrong-blow-gets-through');
  check(/Wrong: .* = .*−1 ♥ for you/.test(await page.locator('.word-slash-labels').textContent()), 'a wrong tap says the right answer and costs a heart');
  check(await buttons.nth(s.options.findIndex((option) => option.right)).evaluate((el) => el.classList.contains('right')), 'the right answer is shown green');
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 5000 });

  // A right tap: the player's sword strikes.
  s = await state();
  check(s.prompt.text !== undefined, `new words: "${s.prompt.text}"`);
  await page.waitForTimeout(300);
  await shot('03-next-word');
  await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange?.struck === true, null, { timeout: 3000 });
  await page.waitForTimeout(380);
  await shot('04-right-sword-strikes');
  check((await state()).hits === 1, 'the right tap is a hit: the sword strikes');

  // The reply comes: the next tap is the last.
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.ready === true && window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: WAIT + 10000 });
  check(/One last tap/.test(await page.locator('.word-slash-status').textContent()), 'the page says one last tap');
  s = await state();
  await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  await page.waitForFunction(() => !document.querySelector('.word-slash'), null, { timeout: 10000 });
  const fightSeen = await page.waitForFunction(() => document.querySelector('section.sheet')?.classList.contains('fighting') && window.__parallangRoad.duel.exchange, null, { timeout: 4000 }).then(() => true, () => false);
  check(fightSeen, 'after the last tap the panel is away and the answer\'s exchange is played');
  await page.waitForTimeout(300);
  await shot('05-the-exchange-before-the-text');
  const fightStart = Date.now();
  await page.waitForFunction(() => !document.querySelector('section.sheet')?.classList.contains('fighting'), null, { timeout: 6000 });
  const fought = Date.now() - fightStart;
  check(fought > 500, `the text comes back once the exchange has been played (${fought + 300} ms)`);
  await page.waitForTimeout(600);
  const wounds = sent.filter((entry) => entry.path === '/api/encounter/duel-wound').length;
  const hits = sent.filter((entry) => entry.path === '/api/encounter/duel-hit').length;
  check(wounds === 1 && hits === 1, `the wound and the hit are sent once each (${wounds}, ${hits})`);
  const after = await hearts();
  console.log(`     hearts: ${before} -> ${after}`);
  check(/You: 2 of 3/.test(after) && /: 2 of 3 hearts$/.test(after), 'the player and the character each lost one heart');
  const banner = await page.locator('.duel-line').textContent();
  check(banner.includes('Your sword struck') && banner.includes('blow got through'), 'the banner tells the strike and the wound');
  await shot('06-after');
});
