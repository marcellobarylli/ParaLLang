// 2026-12-05 (the owner): Word Slash, played in the built client in headless Chromium at phone size, against the
// server with a scripted judge (RoadProvider) whose replies are held back, as a model's are. With "While you wait" set
// to Word Slash, an answer in a duel opens the game at once: the word hangs on the placard on the character's chest and
// three answers are buttons at the bottom. The check taps a wrong one (the character's blow gets through), then the
// right one (the player's sword strikes), and once the reply is in, the last tap; then one heart each is counted.
// 2026-12-05 (the owner): Word Slash is the default, and after the last tap the panel stays away while the answer's
// exchange is played (the character's attack, the block, the strike back), and comes back after it. 2026-12-06: with
// "Turn Results" flashed first; the blow lands at 2 s. Later: no frame of the panel between the game and "Turn Results".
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
  const hearts = () => page.evaluate(() => [...document.querySelectorAll('.duel-bar .duel-side')].map((side) => side.getAttribute('aria-label')).join(' | '));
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

  // 2026-12-06: a screenshot here takes longer than the race's 2 s: the taps wait for fresh words.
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
  // 2026-12-06 (the owner): no text over the view: no instructions, no label of the translation.
  check(!(await page.locator('.word-slash-status, .word-slash-label').count()), 'a wrong tap shows no text: no instructions, no label');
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
  check(windows?.slash === 1 && windows?.hit === 2, `the windows of a short word at the default level: strike within ${windows?.slash} s, clash within ${windows?.hit} s`);
  check(await page.locator('.word-slash-edge:not(.over)').count() === 1, 'the border swells while the character winds up');
  const edgeAt = async (seconds) => {
    await page.waitForFunction((t) => window.__parallangRoad.wordSlash.state.elapsed > t, seconds, { timeout: 4000 });
    const [time, shadow] = await page.locator('.word-slash-edge').evaluate((el) => [window.__parallangRoad.wordSlash.state.elapsed, getComputedStyle(el).boxShadow]);
    console.log(`     at ${time.toFixed(2)} s into the race: ${shadow}`);
    return shadow;
  };
  const soft = await edgeAt(0.8); // the game's clock, which the border follows (2026-12-06: the strike's window is 1 s)
  await shot('04a-border-strike-window');
  const strong = await edgeAt(1.85);
  await shot('04b-border-clash-window');
  const spread = (shadow) => Number((/(\d+(?:\.\d+)?)px\s*(?:inset)?\s*$/.exec(shadow.replace(/rgba?\([^)]*\)/, '').trim()) ?? [])[1] ?? NaN);
  console.log(`     border at 0.8 s: ${soft}; at 1.85 s: ${strong}`);
  check(spread(strong) > 2 * spread(soft), `it has swelled by the clash's window (${spread(soft)} px to ${spread(strong)} px)`);
  check(await page.locator('.word-slash-clock').count() === 0, 'no clock on the screen');
  const late = await page.waitForFunction(() => (window.__wordSlashEvents ?? []).some((event) => event.kind === 'wound' && event.late), null, { timeout: 6000 }).then(() => true, () => false);
  check(late, 'too slow: the character\'s blow lands by itself');
  check(await page.locator('.word-slash-option.right').count() === 1, 'and the right answer is shown green');
  // A right tap after the strike's window, before the blow: the blades clash.
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.elapsed > 1.4, null, { timeout: 4000 });
  s = await state();
  if (s.phase === 'play') await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  check((await state()).clashes === 1, 'a right tap between 1 s and 2 s: the blades clash');

  // The reply comes: the next tap is the last. Taps keep it from the character's blow meanwhile.
  // (A reply that comes during an exchange ends the game once the exchange is over: there is then no last tap.)
  // 2026-12-06 (the owner): from the game's end to "Turn Results" the panel stays away: no frame shows the conversation.
  await page.evaluate(() => {
    const seen = { frames: 0, shown: 0 };
    window.__gap = seen;
    const tick = () => {
      if (document.querySelector('.turn-results')) return;
      const sheet = document.querySelector('section.sheet');
      if (!document.querySelector('.word-slash') && sheet && !sheet.matches('.fighting, .throwing')) seen.shown += 1;
      seen.frames += 1;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const inPlay = () => page.waitForFunction(() => !window.__parallangRoad.wordSlash.playing || window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
  for (let n = 0; n < 40; n += 1) {
    await inPlay();
    s = await state();
    if (!s.playing || s.ready) break;
    await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  }
  if (s.playing) {
    check(await page.getByRole('button', { name: 'Read the reply' }).count() === 0, 'once the reply is in, no "Read the reply": the game goes on to its end (2026-12-06)');
    if (s.phase === 'play') await tap(buttons.nth(s.options.findIndex((option) => option.right)));
  } else console.log('     the reply came during an exchange: the game ended with it');
  await page.waitForFunction(() => !document.querySelector('.word-slash'), null, { timeout: 10000 });
  // 2026-12-06 (the owner): after the game "Turn Results" flashes and the answer's exchange is played (the block: the
  // answer answered the line, and asked nothing), the panel away; then what the turn cost (the game's wound and hit, with
  // the answer's own, one heart a side at most) blinks in the pinned hearts, then shows.
  await page.locator('.turn-results').waitFor({ timeout: 8000 });
  const gap = await page.evaluate(() => window.__gap);
  check(gap.shown === 0, `from the game's end to "Turn Results" the panel never shows (${gap.shown} of ${gap.frames} frames)`);
  check(await page.evaluate(() => document.querySelector('section.sheet')?.matches('.fighting')), `after the last tap "Turn Results" flashes, the panel away (${await page.locator('.turn-results').textContent()})`);
  await shot('05a-turn-results');
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange, null, { timeout: 5000, polling: 16 });
  const exchange = await page.evaluate(() => window.__parallangRoad.duel.exchange);
  check(exchange.deflected === true && exchange.struck === false, `then the answer's exchange: the block (${JSON.stringify(exchange)})`);
  await page.waitForTimeout(400);
  await shot('05b-exchange-block');
  await page.waitForFunction(() => document.querySelectorAll('.duel-bar .heart.blinking').length > 0, null, { timeout: 8000 });
  check(await page.evaluate(() => !document.querySelector('section.sheet')?.matches('.fighting')), 'the panel is back after the exchange');
  const blinks = await page.evaluate(() => ({ player: document.querySelectorAll('.duel-bar .duel-side:not(.foe) .heart.blinking').length, foe: document.querySelectorAll('.duel-bar .duel-side.foe .heart.blinking').length }));
  await shot('05-hearts-blink');
  check(blinks.player === 1 && blinks.foe === 1, `the turn's losses blink together: one of yours, one of theirs (${blinks.player}, ${blinks.foe})`);
  await page.waitForTimeout(1500);
  await page.waitForTimeout(600);
  const wounds = sent.filter((entry) => entry.path === '/api/encounter/duel-wound').length;
  const hits = sent.filter((entry) => entry.path === '/api/encounter/duel-hit').length;
  check(wounds === 1 && hits === 1, `the wound and the hit are sent once each (${wounds}, ${hits})`);
  const after = await hearts();
  console.log(`     hearts: ${before} -> ${after}`);
  check(/You: 2\.5 of 3/.test(after) && /: 2\.5 of 3 hearts$/.test(after), 'the player and the character each lost half a heart (2026-12-06: the game costs half a heart a side)');
  check(await page.locator('.duel-line').count() === 0, 'no banner of the exchange');
  await shot('06-after');
});
