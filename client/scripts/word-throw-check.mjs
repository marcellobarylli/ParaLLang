// 2026-12-05 (the owner): the 3D Word Pop, played in the built client in headless Chromium at phone size, against the
// server with a scripted judge (RoadProvider) whose replies are held back, as a model's are. With the experiment on,
// an answer in a duel opens the game at once: the word hangs on a placard on the character's chest and three boards rest
// at the bottom of the screen. The check throws them as a thumb would, with timed moves of the pointer: a wrong word, a
// flick too slow to throw, one too weak to reach, a wild one, the right word straight, and a curveball aimed off to one
// side. Once the reply is in, the next throw is the last, and a hit costs the character one more heart.
//
//   npm run build -w client
//   node client/scripts/word-throw-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const WAIT = 26000; // the reply's delay, milliseconds
const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/word-throw',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: { breathing: true },
  delays: { '/api/encounter/dialogue': WAIT },
});
// 2026-12-06 (the owner): Word Pop 3D is the Ninja's game, and only the Ninja's.
await game.page.addInitScript(() => { if (!localStorage.getItem('parallang.class')) localStorage.setItem('parallang.class', 'ninja'); });

await game.run(async ({ page, check, shot, tap, say, sent }) => {
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.45, rain: 0, cloud: 0.1, wind: 0.2 }));
  await page.waitForTimeout(600);
  const state = () => page.evaluate(() => window.__parallangRoad.wordThrow.state);
  const foeHearts = () => page.evaluate(() => document.querySelector('.duel-bar .duel-side.foe')?.getAttribute('aria-label'));
  const heartsBefore = await foeHearts();

  // Sent: the game is there at once.
  const sentAt = Date.now();
  await say('Yes, I am fine');
  await page.waitForFunction(() => window.__parallangRoad?.wordThrow?.state.playing, null, { timeout: 5000 });
  const opened = Date.now() - sentAt;
  check(opened < 1500, `the game opens at once (${opened} ms after Send, words prefetched)`);
  let s = await state();
  check(s.placard && s.placard.text === s.prompt, `the word "${s.prompt}" hangs on the character's chest`);
  check(s.boards.length === 3 && s.boards.every((board) => board.y > 650), `three boards at the bottom: ${s.boards.map((board) => `${board.text} (${Math.round(board.x)}, ${Math.round(board.y)})`).join(', ')}`);
  console.log(`     placard at (${Math.round(s.placard.x)}, ${Math.round(s.placard.y)})`);
  await page.waitForTimeout(400);
  await shot('01-boards-and-placard');

  // A thumb: down on a board, an optional circle (spin), then a flick to `to` over `ms`. The pointer events are sent
  // inside the page, with real time between them as a thumb's come (Playwright's own moves come ~90 ms apart here).
  async function flick(index, to, { ms = 80, circle = 0, slow = false } = {}) {
    const from = (await state()).boards[index];
    await page.evaluate(({ from, to, ms, circle, steps }) => {
      const layer = document.querySelector('.word-throw');
      const wait = (gap) => { const end = performance.now() + gap; while (performance.now() < end) { /* a thumb's time */ } };
      const send = (type, x, y) => layer.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true }));
      send('pointerdown', from.x, from.y);
      wait(60);
      let at = { x: from.x, y: from.y };
      if (circle) {
        const turns = 20;
        for (let k = 1; k <= turns; k += 1) {
          const a = (k / turns) * Math.PI * 2 * Math.abs(circle);
          at = { x: from.x + Math.sign(circle) * 22 * Math.sin(a), y: from.y - 22 + 22 * Math.cos(a) };
          send('pointermove', at.x, at.y);
          wait(18);
        }
      }
      for (let k = 1; k <= steps; k += 1) {
        wait(ms / steps);
        send('pointermove', at.x + (to.x - at.x) * (k / steps), at.y + (to.y - at.y) * (k / steps));
      }
      wait(8);
      send('pointerup', to.x, to.y);
    }, { from: { x: from.x, y: from.y }, to, ms, circle, steps: slow ? 12 : 6 });
  }
  // The game's events (hit, miss, deal, done), as the page heard them; `outcome()` waits for the next hit or miss.
  const seen = () => page.evaluate(() => (window.__wordThrowEvents ?? []).length);
  let mark = 0;
  const outcome = async () => {
    await page.waitForFunction((n) => (window.__wordThrowEvents ?? []).slice(n).some((event) => event.kind === 'hit' || event.kind === 'miss'), mark, { timeout: 45000 });
    const event = await page.evaluate((n) => (window.__wordThrowEvents ?? []).slice(n).find((each) => each.kind === 'hit' || each.kind === 'miss'), mark);
    mark = await seen();
    return event.kind === 'hit' ? `${event.curve ? 'CURVEBALL!' : 'HIT!'} ${event.text} = ${event.answer}${event.first ? ' −½ ♥' : ''}` : event.how === 'short' ? 'Short!' : event.how === 'wide' ? 'Wide!' : 'Wrong word: it bounces off.';
  };
  const lastEvent = outcome;
  const flying = () => page.waitForFunction(() => window.__parallangRoad.wordThrow.state.boards?.some((board) => board.state === 'flying'), null, { timeout: 5000 });
  const backAtRest = (index) => page.waitForFunction((i) => window.__parallangRoad.wordThrow.state.boards?.[i]?.state === 'rest', index, { timeout: 45000 });
  // The flick's end: from the board towards the placard, `length` pixels along the way, shifted by `dx`.
  const toward = (board, placard, length = 220, dx = 0) => {
    const v = { x: placard.x + dx - board.x, y: placard.y - board.y };
    const d = Math.hypot(v.x, v.y);
    return { x: board.x + (v.x / d) * length, y: board.y + (v.y / d) * length };
  };

  // 1. The wrong word, straight at the placard: it knocks off and comes back.
  s = await state();
  let wrong = s.boards.findIndex((board) => !board.right);
  mark = await seen();
  await flick(wrong, toward(s.boards[wrong], s.placard));
  await flying();
  await shot('02-in-flight');
  const knocked = await lastEvent();
  check(/bounces off/.test(knocked ?? ''), `the wrong word bounces off the placard (${knocked})`);
  // 2026-12-06 (the owner): a miss lets the character's blow through: it lunges, and the screen flashes red.
  const struckBack = await page.waitForFunction(() => window.__parallangRoad.duel.exchange?.deflected === false, null, { timeout: 2000, polling: 16 }).then(() => true, () => false);
  check(struckBack, 'and the character strikes back: its blow gets through');
  await page.waitForTimeout(250);
  check(await page.locator('.duel-wound').count() > 0, 'the screen flashes red');
  await shot('03-knocked-off');
  await backAtRest(wrong);
  check(true, 'and comes back to the hand');

  // 2. Too slow a flick is no throw: the board is set back down.
  s = await state();
  const before = s.throws;
  await flick(wrong, toward(s.boards[wrong], s.placard, 60), { ms: 400, slow: true });
  await page.waitForTimeout(500);
  await backAtRest(wrong);
  check((await state()).throws === before, 'a slow push is not a throw: the board goes back');

  // 3. A weak flick falls short.
  s = await state();
  await flick(wrong, toward(s.boards[wrong], s.placard, 45), { ms: 100 });
  const short = await lastEvent();
  check(/Short/.test(short ?? ''), `a weak flick falls short (${short})`);
  await backAtRest(wrong);

  // 4. A wild one flies past.
  s = await state();
  await flick(wrong, toward(s.boards[wrong], s.placard, 220, 260));
  const wide = await lastEvent();
  check(/Wide|bounces/.test(wide ?? ''), `a wild flick misses (${wide})`);
  await backAtRest(wrong);

  // 5. The right word, straight: a hit. The character flinches and new words come.
  s = await state();
  const first = s.prompt;
  let right = s.boards.findIndex((board) => board.right);
  await flick(right, toward(s.boards[right], s.placard));
  const hit = await lastEvent();
  await shot('04-hit');
  check(/HIT!/.test(hit ?? '') && /−½ ♥/.test(hit ?? ''), `the right word hits (${hit})`);
  check((await page.evaluate(() => window.__parallangRoad.duel.flinches)) === 1, 'the character flinches');
  await page.waitForFunction((word) => window.__parallangRoad.wordThrow.state.phase === 'play' && window.__parallangRoad.wordThrow.state.prompt !== word, first, { timeout: 45000 });
  s = await state();
  check(s.placard.text === s.prompt && s.prompt !== first, `new words: the placard now says "${s.prompt}"`);
  await shot('05-new-words');

  // 6. A curveball: the thumb circled clockwise (circle -1: from the circle's bottom to the left, the top, the right),
  // the flick aimed left of the placard; it curves right, onto it.
  const curveTries = [];
  for (const dx of [-90, -60, -120, -40, -150]) {
    s = await state();
    if (s.phase !== 'play') break;
    right = s.boards.findIndex((board) => board.right);
    const hitsBefore = s.hits;
    await flick(right, toward(s.boards[right], s.placard, 220, dx), { circle: -1 });
    await flying();
    if (curveTries.length === 0) await shot('06-curveball-in-flight');
    const label = await lastEvent();
    const after = await state();
    curveTries.push(`${dx}px: ${label}`);
    if (after.hits > hitsBefore) { if (/CURVEBALL/.test(label ?? '')) await shot('07-curveball'); break; }
    await backAtRest(right).catch(() => {});
  }
  console.log(`     curveball tries: ${curveTries.join(' | ')}`);
  check(curveTries.some((entry) => /CURVEBALL/.test(entry)), 'a flick aimed off to the left, spun clockwise, curves onto the placard: CURVEBALL!');
  await page.waitForFunction(() => window.__parallangRoad.wordThrow.state.phase === 'play', null, { timeout: 45000 }).catch(() => {});

  // 7. The reply comes: the next throw is the last, here a miss; the game ends and the reply is shown.
  await page.waitForFunction(() => window.__parallangRoad.wordThrow.state.ready === true, null, { timeout: WAIT + 10000 });
  await page.waitForTimeout(300);
  await shot('08-reply-in');
  check(/One last throw/.test(await page.locator('.word-throw-status').textContent()), 'the page says one last throw');
  s = await state();
  wrong = s.boards.findIndex((board) => !board.right);
  await flick(wrong, toward(s.boards[wrong], s.placard));
  await page.waitForFunction(() => !window.__parallangRoad.wordThrow.state.playing, null, { timeout: 20000 });
  check(true, 'the last throw, a miss, ends the game');
  await page.waitForFunction(() => !document.querySelector('.word-throw'), null, { timeout: 5000 });
  // 2026-12-06: "Turn Results", the answer's exchange, then the hearts lost blink three times before they show.
  await page.waitForFunction(() => !document.querySelector('section.sheet')?.matches('.fighting'), null, { timeout: 10000 });
  await page.waitForFunction(() => /2\.5 of 3/.test(document.querySelector('.duel-bar .duel-side.foe')?.getAttribute('aria-label') ?? ''), null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(300);
  const hitSent = sent.filter((entry) => entry.path === '/api/encounter/duel-hit').length;
  check(hitSent === 1, `the hit is sent once (${hitSent})`);
  const woundSent = sent.filter((entry) => entry.path === '/api/encounter/duel-wound').length;
  check(woundSent === 1, `the misses' wound is sent once (${woundSent})`);
  const heartsAfter = await foeHearts();
  const mine = await page.evaluate(() => document.querySelector('.duel-bar .duel-side:not(.foe)')?.getAttribute('aria-label'));
  console.log(`     the character's hearts: ${heartsBefore} -> ${heartsAfter}; yours: ${mine}`);
  check(/2\.5 of 3/.test(heartsAfter ?? ''), 'the character lost half a heart to the thrown word (an English answer, no question: nothing else)');
  check(/You: 2\.5 of 3/.test(mine ?? ''), 'and you half a heart to the misses, however many');
  check(await page.locator('.duel-bar .duel-side:not(.foe) .heart.half').count() === 1, 'a half heart is drawn');
  check(await page.locator('.duel-line').count() === 0, 'no banner of the exchange (2026-12-06)');
  await shot('09-after');
});
