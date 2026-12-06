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

const WAIT = 32000; // the reply's delay, milliseconds (2026-12-06: longer, for the race's late blow and clash)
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

  // 2026-12-06: a screenshot here takes longer than the race's 2.5 s: the taps wait for fresh words.
  const fresh = async () => {
    await page.waitForFunction(() => { const st = window.__parallangRoad.wordSlash.state; return st.phase === 'play' && st.elapsed < 0.6; }, null, { timeout: 10000 });
    return state();
  };
  s = await fresh();
  // A wrong tap: the character's blow gets through.
  const wrong = s.options.findIndex((option) => !option.right);
  await tap(buttons.nth(wrong));
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange?.deflected === false, null, { timeout: 3000 });
  await page.waitForTimeout(420);
  await shot('02-wrong-blow-gets-through');
  const said = await page.locator('.word-slash-labels').textContent();
  console.log(`     labels: ${said}`);
  // The first wound of a game costs the heart: this tap's, or a late blow's before it (a slow screenshot).
  const firstWound = await page.evaluate(() => (window.__wordSlashEvents ?? []).find((event) => event.kind === 'wound'));
  check(/Wrong: .* = /.test(said) && (firstWound?.late || /−1 ♥ for you/.test(said)), `a wrong tap says the right answer, and the first wound costs a heart${firstWound?.late ? ' (here a late blow came first)' : ''}`);
  check(await buttons.nth(s.options.findIndex((option) => option.right)).evaluate((el) => el.classList.contains('right')), 'the right answer is shown green');
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 5000 });

  // A right tap: the player's sword strikes.
  s = await state();
  check(s.prompt.text !== undefined, `new words: "${s.prompt.text}"`);
  await page.waitForTimeout(300);
  await shot('03-next-word');
  s = await fresh();
  await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange?.struck === true, null, { timeout: 3000 });
  await page.waitForTimeout(380);
  await shot('04-right-sword-strikes');
  check((await state()).hits === 1, 'the right tap is a hit: the sword strikes');

  // 2026-12-06 (the owner): the race. Words left untapped: the character's blow lands by itself at the window's end.
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
  const windows = (await state()).windows;
  check(windows?.slash === 1.5 && windows?.hit === 2.5, `the windows of a short word at the default level: strike within ${windows?.slash} s, clash within ${windows?.hit} s`);
  check(await page.locator('.word-slash-edge:not(.over)').count() === 1, 'the border swells while the character winds up');
  const edgeAt = async (seconds) => {
    await page.waitForFunction((t) => window.__parallangRoad.wordSlash.state.elapsed > t, seconds, { timeout: 4000 });
    const [time, shadow] = await page.locator('.word-slash-edge').evaluate((el) => [window.__parallangRoad.wordSlash.state.elapsed, getComputedStyle(el).boxShadow]);
    console.log(`     at ${time.toFixed(2)} s into the race: ${shadow}`);
    return shadow;
  };
  const soft = await edgeAt(1.2); // the game's clock, which the border follows
  await shot('04a-border-strike-window');
  const strong = await edgeAt(2.3);
  await shot('04b-border-clash-window');
  const spread = (shadow) => Number((/(\d+(?:\.\d+)?)px\s*(?:inset)?\s*$/.exec(shadow.replace(/rgba?\([^)]*\)/, '').trim()) ?? [])[1] ?? NaN);
  console.log(`     border at 1.2 s: ${soft}; at 2.3 s: ${strong}`);
  check(spread(strong) > 2 * spread(soft), `it has swelled by the clash's window (${spread(soft)} px to ${spread(strong)} px)`);
  check(await page.locator('.word-slash-clock').count() === 0, 'no clock on the screen');
  const late = await page.waitForFunction(() => (window.__wordSlashEvents ?? []).some((event) => event.kind === 'wound' && event.late), null, { timeout: 6000 }).then(() => true, () => false);
  check(late, 'too slow: the character\'s blow lands by itself');
  check(await page.getByText(/^Too slow: /).count() === 1, 'and the page says "Too slow"');
  // A right tap after the strike's window, before the blow: the blades clash.
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.elapsed > 1.7, null, { timeout: 4000 });
  s = await state();
  if (s.phase === 'play') await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  check((await state()).clashes === 1, 'a right tap between 1.5 s and 2.5 s: the blades clash');

  // The reply comes: the next tap is the last. Taps keep it from the character's blow meanwhile.
  // (A reply that comes during an exchange ends the game once the exchange is over: there is then no last tap.)
  const inPlay = () => page.waitForFunction(() => !window.__parallangRoad.wordSlash.playing || window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
  for (let n = 0; n < 40; n += 1) {
    await inPlay();
    s = await state();
    if (!s.playing || s.ready) break;
    await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  }
  if (s.playing) {
    check(/One last tap/.test(await page.locator('.word-slash-status').textContent()), 'the page says one last tap');
    await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  } else console.log('     the reply came during an exchange: the game ended with it');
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
