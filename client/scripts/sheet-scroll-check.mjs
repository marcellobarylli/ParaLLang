// 2026-12-05 (the owner): "Sometimes I can't scroll the text box, it just jitters during certain parts of the
// encounter." The conversation's panel (.sheet-scroll) is scrolled by touch (CDP touch events, with a flick) and by the
// wheel in every phase of an encounter, and its scrollTop is sampled for a second after the finger lifts. Momentum
// moves one way; a scroll that is put back, or that goes up and down, is the bug.
//
//   npm run build -w client
//   node client/scripts/sheet-scroll-check.mjs [outDir] [slash|pop|meditation]
// With a wait game named, the answer is played in it (a duel's exchange follows) and the panel is probed after.
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const MODE = process.argv[3] ?? null;
const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/sheet-scroll',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: MODE ? { breathing: true, waitMode: { slash: 'slash', pop: 'pop', meditation: 'meditation' }[MODE] } : { breathing: false },
  delays: { '/api/encounter/dialogue': 6000 },
});

await game.run(async ({ page, check, tap, say }) => {
  const cdp = await page.context().newCDPSession(page);
  const sleep = (ms) => page.waitForTimeout(ms);
  const rect = () => page.evaluate(() => { const r = document.querySelector('.sheet-scroll')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height } : null; });
  const top = () => page.evaluate(() => document.querySelector('.sheet-scroll')?.scrollTop ?? -1);
  const room = () => page.evaluate(() => { const e = document.querySelector('.sheet-scroll'); return e ? e.scrollHeight - e.clientHeight : 0; });
  // Samples scrollTop every 25 ms in the page, for `ms`.
  const sample = (ms) => page.evaluate((ms) => new Promise((done) => {
    const element = document.querySelector('.sheet-scroll');
    const out = [];
    const start = performance.now();
    const timer = setInterval(() => { out.push(Math.round(element.scrollTop * 10) / 10); if (performance.now() - start >= ms) { clearInterval(timer); done(out); } }, 25);
  }), ms);
  // The finger drags `dy` pixels (negative: the text moves up) and lifts, in a flick.
  const touch = async (dy) => {
    const box = await rect();
    if (!box) return [];
    const steps = 8;
    const start = box.y - dy / 2;
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x, y }] });
    const sampling = sample(1400);
    await send('touchStart', start);
    for (let i = 1; i <= steps; i += 1) { await send('touchMove', start + (dy * i) / steps); await sleep(8); }
    await send('touchEnd');
    return sampling;
  };
  const reversals = (series) => {
    let last = 0; let count = 0;
    for (let i = 1; i < series.length; i += 1) {
      const d = series[i] - series[i - 1];
      if (Math.abs(d) < 0.5) continue;
      const sign = Math.sign(d);
      if (last && sign !== last) count += 1;
      last = sign;
    }
    return count;
  };
  // Scrolls the panel up and down by touch, and by the wheel; it must move, and without turning back on itself.
  const probe = async (label) => {
    await page.waitForFunction(() => !document.querySelector('.sheet-scroll')?.closest('.sheet')?.matches('.fighting, .breathing, .popping, .throwing'), null, { timeout: 20000 }).catch(() => {});
    const space = await room();
    if (space < 40) { console.log(`     ${label}: the text does not scroll (${space} px of room)`); return; }
    const outcomes = [];
    for (const dy of [-260, 200, -140]) {
      const before = await top();
      const series = await touch(dy);
      await sleep(200);
      const after = await top();
      const turned = reversals(series);
      const moved = Math.abs(after - before);
      const wanted = dy < 0 ? after > before - 0.5 : after < before + 0.5; // the text follows the finger's way
      outcomes.push({ dy, before, after, turned, moved, wanted });
      await sleep(300);
    }
    const ok = outcomes.every((o) => o.turned === 0 && o.moved > 20 && o.wanted);
    check(ok, `${label}: touch scroll moves the text and does not jitter ${outcomes.map((o) => `[${o.dy}: ${o.before}->${o.after}, moved ${Math.round(o.moved)}, ${o.turned} turns]`).join(' ')}`);
    const before = await top();
    const box = await rect();
    await page.mouse.move(box.x, box.y);
    await page.mouse.wheel(0, before > 10 ? -120 : 120);
    const series = await sample(900);
    check(reversals(series) === 0 && Math.abs(series.at(-1) - before) > 10, `${label}: the wheel scrolls it too (${before} -> ${series.at(-1)}, ${reversals(series)} turns)`);
  };

  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await sleep(1200);
  await probe('1 opening line');

  if (!MODE) {
    // Waiting for a reply, with no game: the answer is sent and the text is scrolled while the reply is on its way.
    await say('Yes, I am fine');
    await sleep(500);
    await probe('2 waiting for the reply (no wait game)');
    await page.waitForFunction(() => document.querySelectorAll('.dialogue-panel article.npc-message').length >= 2, null, { timeout: 30000 }).catch(() => {});
    await sleep(1500);
    await probe('3 after the verdict and the reply');
  }
  await game.shot('01-after');
  if (MODE) {
    // A wait game over the panel, then the fight: once the panel is back, it is the player's again.
    await say('Yes, I am fine');
    await page.waitForFunction(() => document.querySelector('.word-slash, .word-pop, .breath') !== null, null, { timeout: 8000 }).catch(() => {});
    for (let i = 0; i < 40; i += 1) { // the games' taps are played out by the check's own pace: skip to the reply
      if (await page.evaluate(() => document.querySelector('section.sheet') && !document.querySelector('.word-slash, .word-pop, .breath') && !document.querySelector('section.sheet').classList.contains('fighting'))) break;
      await page.getByRole('button', { name: /Read the reply|Skip/ }).first().tap({ timeout: 800 }).catch(() => {});
      await sleep(500);
    }
    await sleep(1500);
    await probe(`6 ${MODE} after the game and the fight`);
    return;
  }

  // A reply arrives while the finger is down, dragging the text slowly (dy of 1 px each 30 ms, back and forth). The
  // text must go where the finger takes it; a jump of the panel to the new line is the player's scroll lost.
  const hold = async (label, ms, until) => {
    const box = await rect();
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x, y }] });
    const seen = [];
    const startAt = Date.now();
    let y = box.y; let dir = 1;
    await send('touchStart', y);
    while (Date.now() - startAt < ms) {
      y += dir * 2; if (Math.abs(y - box.y) > 60) dir = -dir;
      await send('touchMove', y);
      seen.push({ t: Date.now() - startAt, top: await top(), y });
      await sleep(20);
    }
    await send('touchEnd');
    const after = await sample(1500);
    // The text follows the finger: a step of the text between two samples above 12 px is a jump.
    let jump = 0; let worst = 0;
    for (let i = 1; i < seen.length; i += 1) { const d = Math.abs(seen[i].top - seen[i - 1].top); if (d > 12) jump += 1; worst = Math.max(worst, d); }
    check(jump === 0, `${label}: the text under a held finger does not jump (${jump} jumps, worst step ${Math.round(worst)} px, ${seen.length} samples)`);
    check(reversals(after) <= 1, `${label}: it does not jitter after the finger lifts (${reversals(after)} turns, ${after[0]} -> ${after.at(-1)})`);
  };
  await say('I am well, thank you');
  await hold('4 a reply arriving under the finger', 9000);
  await sleep(500);
});
