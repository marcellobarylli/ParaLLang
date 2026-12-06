// 2026-12-06 (the owner): superseded. The mini games are the class's (a duel plays the Knight's Word Slash or the
// Ninja's Word Pop 3D) and "While you wait" is gone, so Word Pop is no longer played in the duels of Ta Prohm and the
// road that these runs use: they stop at the first wait. Word Pop is played where there is no duel (a follower of the
// void, a Word Pop encounter); its unit tests are word-pop.test.jsx and wordPop.test.js.
// Round 228: Word Pop, the default waiting game, in a real browser. Round 238: its first game is told by a card. Headless Chromium at phone size against the real
// server code with a scripted grader (no model is called). Two runs:
//   1. Ta Prohm's first conversation, the reply held back: Word Pop is played (not the meditation); a wrong answer
//      flicked at the word passes through it, the right one pops it, a flick off a side wall is a bank shot; the
//      reply ready does not end the game until the next pop; then the panel comes back with the reply. Settings'
//      "While you wait" reads Word Pop and offers four choices.
//   2. The road: Word Pop over the first conversation's wait, and nothing played over the walk on (round 231: the
//      meditation only when it is the setting); the walk is told in the travel caption instead (round 234).
//   3. Round 237, `curve`: the block across the middle, long translations wrapped, a box circled while held leaves
//      spinning and curves, a box rebounds off the block, and a combination's name (DOUBLE BANK CURVEBALL!). The
//      Spellbook's words are given by the check (long ones), in place of the server's.
// The thumb is scripted touches (CDP), aimed with the game's own state. Runs 1 and 2 check round 228's flows and take
// the block away first (its aim does not allow for it); run 3 checks the block.
//
//   npm run build -w client
//   node client/scripts/word-pop-check.mjs [outDir] encounter
//   node client/scripts/word-pop-check.mjs [outDir] road
//   node client/scripts/word-pop-check.mjs [outDir] curve
import { PassingProvider } from '../../server/test/helpers.js';
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const OUT = process.argv[2] ?? 'docs/rounds/228/shots';
const RUN = process.argv[3] ?? 'encounter';
const ANSWER = 'Buongiorno! Mi chiamo Luigione. Come ti chiami?';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const DIALOGUE = '/api/encounter/dialogue';

const pop = (page) => page.getByRole('group', { name: 'Word Pop' });
const breathing = (page) => page.getByRole('group', { name: 'Breathing' });
const state = (page) => page.evaluate(() => {
  const root = document.querySelector('.word-pop');
  const game = root?.wordPopGame;
  if (!game) return null;
  const rect = root.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: game.width, height: game.height, phase: game.phase, round: game.round, popped: game.popped, banks: game.banks, done: game.done, prompt: game.prompt && { ...game.prompt }, options: game.options.map(({ text, right, x, y, w, h, vx, vy, through, bounces }) => ({ text, right, x, y, w, h, moving: Math.hypot(vx, vy) > 0, through, bounces })) };
});
// Round 238: the first Word Pop of a game is told first, on a card ("Word Hockey"); Begin starts the game.
const hockeyCard = (page) => page.getByRole('dialog', { name: 'Word Hockey' });
const begin = async (page) => { await hockeyCard(page).waitFor({ timeout: 5000 }); await hockeyCard(page).getByRole('button', { name: 'Begin' }).click(); };
const noBlock = (page) => page.evaluate(() => { const game = document.querySelector('.word-pop')?.wordPopGame; if (game) game.block = null; });
const until = async (page, test, ms = 8000) => { const end = Date.now() + ms; let s = await state(page); while (!test(s) && Date.now() < end) { await sleep(40); s = await state(page); } return s; };

/**
 * A flick of the thumb from (x, y) towards (tx, ty), in page pixels: pointer events dispatched in the page, six moves
 * 12 ms apart, then let go. (Touches sent from outside arrive as fast as the machine allows, so their speed, and the
 * box's, varied from run to run.)
 */
async function flick(page, x, y, tx, ty, reach = 200) {
  await page.evaluate(async ({ x, y, tx, ty, reach }) => {
    const root = document.querySelector('.word-pop');
    const length = Math.hypot(tx - x, ty - y) || 1;
    const ux = (tx - x) / length;
    const uy = (ty - y) / length;
    const fire = (type, px, py) => root.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: px, clientY: py, bubbles: true }));
    fire('pointerdown', x, y);
    for (let i = 1; i <= 6; i += 1) {
      await new Promise((done) => setTimeout(done, 12));
      fire('pointermove', x + ux * reach * (i / 6), y + uy * reach * (i / 6));
    }
    fire('pointerup', x + ux * reach, y + uy * reach);
  }, { x, y, tx, ty, reach });
}

/** Throws an answer at the word: `right` picks which; `wall` ('left' or 'right') sends it off that wall first. */
async function throwAt(page, { right = true, wall = null, touch = false } = {}) {
  const s = await until(page, (each) => each?.phase === 'play' && each.options.every((option) => !option.moving));
  const option = s.options.find((each) => each.right === right);
  const reach = 200;
  // The flick of a thumb is played once with touches (`flick`, for the wrong answer); the aimed throws are let go at
  // the game's own fastest (1400 px/s) straight from the box's place, since scripted touches arrive at a speed that
  // depends on how loaded the machine is. The time to the word allows for the table's friction (0.55 a second).
  const speed = 1400;
  const travel = (distance) => { const k = 0.55; const share = Math.min(0.95, (distance * k) / speed); return -Math.log(1 - share) / k; };
  const target = (lead) => {
    const px = s.prompt.x + s.prompt.vx * lead;
    if (wall === 'left') return { x: option.w - px, y: s.prompt.y }; // its mirror in the wall the box's edge meets
    if (wall === 'right') return { x: 2 * (s.width - option.w / 2) - px, y: s.prompt.y };
    return { x: px, y: s.prompt.y };
  };
  let aim = target(0);
  for (let n = 0; n < 4; n += 1) aim = target(travel(Math.hypot(aim.x - option.x, aim.y - option.y)));
  if (touch) await flick(page, s.left + option.x, s.top + option.y, s.left + aim.x, s.top + aim.y);
  else {
    await page.evaluate(({ text, aim, speed }) => {
      const game = document.querySelector('.word-pop').wordPopGame;
      const box = game.options.find((each) => each.text === text);
      const length = Math.hypot(aim.x - box.x, aim.y - box.y) || 1;
      Object.assign(box, { held: false, bounces: 0, vx: ((aim.x - box.x) / length) * speed, vy: ((aim.y - box.y) / length) * speed });
    }, { text: option.text, aim, speed });
  }
  return option.text;
}

// 1. Ta Prohm: the encounter's wait.
if (RUN === 'encounter') {
const first = await openGame({ out: OUT, provider: (content) => new PassingProvider(content), display: { breathing: true, strict: true, waitPick: 'pop' }, delays: { [DIALOGUE]: 70000 } }); // strict: the scripted grader answers no light turn
await first.run(async ({ page, check, shot, arrived, tap, runtime }) => {
  await first.toPortia();
  const alpha = await page.locator('.app-shell').evaluate((node) => getComputedStyle(node).getPropertyValue('--panel-alpha').trim());
  await first.say(ANSWER);
  await hockeyCard(page).waitFor({ timeout: 5000 });
  const card = (await hockeyCard(page).textContent()).replace(/\s+/g, ' ');
  check(card.includes('Play this while the reply is loading. Shoot the word using its matching translation. Hold to pick up, release to throw. Try bank shots and adding spin for extra points. Once the reply is ready, the next pop shows it.') && card.includes('Entered in your guidebook.') && await pop(page).count() === 0, `the first Word Pop is told first, on a card: "${card}"`);
  await shot('00-word-hockey-card');
  await hockeyCard(page).getByRole('button', { name: 'Begin' }).click();
  await pop(page).waitFor({ timeout: 5000 });
  check(await hockeyCard(page).count() === 0, 'Begin starts the game');
  check(await breathing(page).count() === 0, 'the default is Word Pop, not the meditation');
  await sleep(800);
  const sheet = await page.locator('.sheet').evaluate((node) => ({ popping: node.classList.contains('popping'), panel: getComputedStyle(node, '::before').opacity, field: getComputedStyle(node.querySelector('.word-pop')).backgroundColor, text: getComputedStyle(node.querySelector('.sheet-scroll') ?? node.firstElementChild).opacity }));
  check(sheet.popping && sheet.panel === '1' && sheet.field === 'rgba(0, 0, 0, 0)', `the panel keeps the player's own see-through under the game (panel ${sheet.panel}, field ${sheet.field})`);
  check(sheet.text === '0', 'the text of the conversation fades under the game');
  let s = await until(page, (each) => each?.phase === 'play');
  await noBlock(page);
  check(s?.options.length === 3 && s.options.filter((option) => option.right).length === 1, `a word at the top ("${s?.prompt.text}") and three answers, one right: ${s?.options.map((option) => option.text).join(' / ')}`);
  await sleep(500);
  await shot('01-playing');
  const word = s.prompt.text;
  await throwAt(page, { right: false, touch: true }); // a real flick: pointer events, the thumb's speed halved
  await sleep(250);
  await shot('02-passing');
  s = await until(page, (each) => each?.options.find((option) => !option.right && option.through > 0), 3000);
  check(s.popped === 0 && s.prompt?.text === word, 'a wrong answer passes through the word, which stays');
  s = await until(page, (each) => each?.options.every((option) => !option.moving), 9000);
  let popped = 0;
  for (let n = 0; n < 8 && popped === 0; n += 1) {
    await throwAt(page);
    s = await until(page, (each) => each?.popped > 0 || each?.options.every((option) => !option.moving), 4000);
    popped = s.popped;
    if (popped) { await sleep(90); await shot('03-pop'); }
  }
  check(popped === 1, `the right answer flicked at it pops the word (${popped} popped)`);
  s = await until(page, (each) => each?.phase === 'play', 3000);
  check(s.prompt?.text && s.round !== 1, `a new word comes: "${s.prompt?.text}"`);
  // Round 232: the popped word went to the bottom of the stack, and the page kept it for the next game.
  const kept = await page.evaluate(() => Object.keys(window.__parallang.store.getState().popSeen));
  check(kept.length === 1 && s.prompt.id !== kept[0], `the popped word is kept as popped (${kept.join(', ')}) and a different one is asked`);
  let banks = 0;
  for (let n = 0; n < 8 && banks === 0; n += 1) {
    await throwAt(page, { wall: n % 2 ? 'right' : 'left' });
    s = await until(page, (each) => each?.banks > 0 || (each?.phase === 'play' && each.options.every((option) => !option.moving)), 5000);
    banks = s.banks;
    if (banks) { await sleep(160); await shot('04-bank-shot'); await sleep(260); await shot('05-bank-shot-later'); }
  }
  check(banks >= 1, `a flick off a side wall into the word is a bank shot (${banks})`);
  // The reply comes: the game is not interrupted. (The boxes are let come to rest first: one still sliding could pop
  // the word, and that pop would rightly end the game.)
  s = await until(page, (each) => each?.phase === 'play' && each.options.every((option) => !option.moving), 15000);
  check(!arrived[DIALOGUE], 'the reply is still held back while the game is played');
  while (!arrived[DIALOGUE]) await sleep(100);
  await sleep(400);
  check(await pop(page).count() === 1, 'the reply has come and the game goes on');
  check((await page.getByRole('status').filter({ hasText: 'Portia has answered. Pop this one to read it.' }).count()) === 1, 'it says the reply is here and the next pop ends it');
  check(await pop(page).evaluate((node) => Number(getComputedStyle(node).opacity)) === 1 && await page.locator('.sheet.popping').count() === 1, 'the reply waits under the game, its text faded');
  await shot('06-reply-ready');
  await sleep(3000);
  check(await pop(page).count() === 1, 'three seconds on, still not interrupted');
  for (let n = 0; n < 10 && await pop(page).count(); n += 1) { await throwAt(page).catch(() => {}); await until(page, (each) => !each || each.popped > s.popped || each.options.every((option) => !option.moving), 4000); }
  await pop(page).waitFor({ state: 'detached', timeout: 8000 });
  check(await page.locator('.assessment-banner').isVisible(), 'after the pop the game fades and the reply shows');
  check(await page.locator('.app-shell').evaluate((node) => getComputedStyle(node).getPropertyValue('--panel-alpha').trim()) === alpha, `the panel is back at its own opacity (${alpha})`);
  await shot('07-back');
  await tap(page.getByRole('button', { name: /^Menu/ }));
  await tap(page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: 'Settings' }));
  await tap(page.getByText('Display and controls', { exact: true }));
  const select = page.getByLabel('While you wait');
  await select.scrollIntoViewIfNeeded();
  check(await select.evaluate((node) => node.value) === 'pop', 'Settings: "While you wait" reads Word Pop');
  check(JSON.stringify(await select.evaluate((node) => [...node.options].map((option) => option.textContent))) === JSON.stringify(['Word Pop', 'Meditation', 'Space Invaders', 'Nothing']), 'the dropdown offers Word Pop, Meditation, Space Invaders and Nothing');
  await shot('08-settings');
  // Round 238: the card's words are entered in the guidebook, as read, and no longer offered for the next wait.
  const learnerId = await page.evaluate(() => window.__parallang.store.getState().learnerId);
  const saved = (await runtime.storage.load(learnerId)).guidebook?.word_hockey;
  const ahead = await page.evaluate(() => (window.__parallang.store.getState().guideNote?.ahead ?? []).map((entry) => entry.event));
  check(saved?.read === true && !ahead.includes('pop_wait'), `"Word Hockey" is in the guidebook, read, and not told again (ahead: ${ahead.join(', ') || 'nothing'})`);
});
}

// 2. The road: Word Pop over the first conversation's wait; nothing over the walk on (round 231, the owner: the
// meditation is played between two conversations only when it is the setting).
if (RUN === 'road') {
  const road = await openGame({ out: OUT, provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 }, display: { breathing: true, strict: true, waitPick: 'pop' }, delays: { [DIALOGUE]: 2500 } });
  await road.run(async ({ page, check, shot, runtime, tap }) => {
    await road.open(); // a new game asks the learner's level first (round 216)
    await page.locator('.title-level input[type=radio]').first().check({ timeout: 60000 });
    await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }));
    await page.getByRole('button', { name: /^Talk to / }).waitFor({ timeout: 60000 });
    await tap(page.getByRole('button', { name: /^Talk to / }));
    await page.getByRole('textbox', { name: 'Your response' }).waitFor({ timeout: 60000 });
    const learnerId = await page.evaluate(() => window.__parallang.store.getState().learnerId);
    const answer = runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.objectives.map((objective) => objective.accepted_examples[0]).join(' ');
    await road.say(answer);
    await begin(page);
    await pop(page).waitFor({ timeout: 5000 });
    await until(page, (each) => each?.phase === 'play');
    await noBlock(page);
    check(await breathing(page).count() === 0, 'road: the conversation\'s wait is Word Pop');
    await sleep(600);
    await shot('road-01-word-pop');
    for (let n = 0; n < 10 && await pop(page).count(); n += 1) { await throwAt(page).catch(() => {}); await until(page, (each) => !each || each.popped > 0 || each.options.every((option) => !option.moving), 4000); }
    await pop(page).waitFor({ state: 'detached', timeout: 8000 });
    check(true, 'road: popped, and the reply shows');
    await page.getByRole('button', { name: /^(Continue|Enter )/ }).waitFor({ state: 'attached', timeout: 30000 });
    await page.evaluate(() => window.__parallang.store.getState().roadContinue()); // the Continue under the panel's text
    await page.waitForFunction(() => window.__parallang.store.getState().roadPhase === 'travel', null, { timeout: 8000 });
    await sleep(400);
    check(await breathing(page).count() === 0 && await page.getByRole('dialog', { name: 'A breath while you wait' }).count() === 0, 'road: no meditation over the walk (Word Pop is the setting)');
    check(await pop(page).count() === 0, 'road: no Word Pop over the walk');
    // Round 234 (the owner): with nothing over the walk, the narrator tells it, ending on what the game is doing.
    const caption = page.locator('section.caption[role=status]');
    await caption.waitFor({ timeout: 5000 });
    const told = (await caption.textContent()).trim();
    check(/(On the way to|Entering) .+…$|is getting ready to talk…$/.test(told) && await caption.locator('p.narration').count() === 1, `road: the walk is told ("${told}")`);
    await shot('road-02-walk');
    await page.getByLabel(/^Conversation with /).waitFor({ timeout: 30000 });
    check(true, 'road: the next conversation opens when the camera is there');
    await shot('road-03-next-conversation');
  });
}

// 3. Round 237: the block, wrapping, spin and curveballs, combinations.
if (RUN === 'curve') {
  const LONG = [
    { id: 'l1', target: 'mi piacerebbe un caffè', meaning: 'I would like a coffee', meanings: ['I would like a coffee'] },
    { id: 'l2', target: 'dove si trova la stazione', meaning: 'where is the station', meanings: ['where is the station'] },
    { id: 'l3', target: 'non ho capito niente', meaning: 'I did not understand anything', meanings: ['I did not understand anything'] },
    { id: 'l4', target: 'buongiorno', meaning: 'good morning', meanings: ['good morning'] },
    { id: 'l5', target: 'arrivederci a domani', meaning: 'see you tomorrow', meanings: ['see you tomorrow'] },
  ];
  const game = await openGame({ out: OUT, provider: (content) => new PassingProvider(content), display: { breathing: true, strict: true, waitPick: 'pop' }, delays: { [DIALOGUE]: 70000 } });
  await game.run(async ({ page, check, shot }) => {
    await page.route('**/api/spellbook/pairs**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ words: LONG }) }));
    await game.toPortia();
    await game.say(ANSWER);
    await begin(page);
    await pop(page).waitFor({ timeout: 5000 });
    let s = await until(page, (each) => each?.phase === 'play');
    await sleep(500);
    const layout = await page.evaluate(() => {
      const g = document.querySelector('.word-pop').wordPopGame;
      return { block: g.block && { ...g.block }, line: Math.round(g.height * 0.5), width: g.width, prompt: { ...g.prompt }, options: g.options.map(({ lines, w, h }) => ({ lines, w, h })) };
    });
    const widest = Math.floor(layout.width * 0.42);
    check(layout.block && layout.block.y - layout.block.h / 2 > layout.prompt.y && layout.block.y + layout.block.h / 2 < layout.line, `a block (${layout.block?.w} px wide) across the middle, between the word and the line`);
    check(layout.block.w + widest + 32 <= layout.width, `beside the block, at either wall, there is room for the widest box (${widest} px of ${layout.width})`);
    check(layout.options.every((option) => option.w <= widest) && layout.options.some((option) => option.lines.length > 1), `long translations wrap within the widest box: ${layout.options.map((option) => option.lines.join(' / ')).join(' | ')}`);
    await shot('curve-01-block-and-wrapping');
    // A box circled quickly while held, then flicked up: it leaves spinning, and its path curves.
    s = await until(page, (each) => each?.phase === 'play' && each.options.every((option) => !option.moving));
    const wrong = s.options.find((option) => !option.right);
    await page.evaluate(() => { const g = document.querySelector('.word-pop').wordPopGame; g.block.x = g.block.w / 2; g.block.vx = 0; });
    const wound = await page.evaluate(async ({ x, y, left, top }) => {
      const root = document.querySelector('.word-pop');
      const g = root.wordPopGame;
      const fire = (type, px, py) => root.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: left + px, clientY: top + py, bubbles: true }));
      const wait = () => { const end = performance.now() + 16; while (performance.now() < end); }; // a busy wait: the page's timers run late under WebGL, and the thumb's pace is the point here
      const cx = Math.min(g.width - 90, Math.max(90, x));
      const cy = g.height - 90;
      fire('pointerdown', x, y);
      let peak = 0;
      for (let i = 1; i <= 36; i += 1) { wait(); const a = (i / 36) * 4 * Math.PI; fire('pointermove', cx + 28 * Math.sin(a), cy + 28 * (1 - Math.cos(a))); const held = g.options.find((each) => each.held); peak = Math.max(peak, Math.abs(held?.spin ?? 0)); }
      for (let i = 1; i <= 5; i += 1) { wait(); fire('pointermove', cx, cy - i * 22); }
      fire('pointerup', cx, cy - 110);
      const box = g.options.reduce((a, b) => (Math.hypot(b.vx, b.vy) > Math.hypot(a.vx, a.vy) ? b : a)); // the one let go
      return { peak, spin: box.spin, speed: Math.hypot(box.vx, box.vy), text: box.text };
    }, { x: wrong.x, y: wrong.y, left: s.left, top: s.top });
    check(wound.peak > 3, `circling the box while held winds up spin, shown as it winds (${wound.peak.toFixed(1)} rad/s at most)`);
    check(Math.abs(wound.spin) > 3 && wound.speed > 100, `let go with a flick, it leaves spinning (${wound.spin.toFixed(1)} rad/s at ${Math.round(wound.speed)} px/s)`);
    await sleep(120);
    await shot('curve-02-spinning');
    const bent = await page.evaluate(async (text) => { await new Promise((done) => setTimeout(done, 500)); const box = document.querySelector('.word-pop').wordPopGame.options.find((each) => each.text === text); return box?.curve ?? 0; }, wound.text);
    check(bent > 0.2, `its path curves (${bent.toFixed(2)} rad turned by the spin)`);
    // A box thrown at the block rebounds off it, and that counts as a rebound.
    s = await until(page, (each) => each?.phase === 'play' && each.options.every((option) => !option.moving), 12000);
    const off = await page.evaluate(async () => {
      const g = document.querySelector('.word-pop').wordPopGame;
      const box = g.options.find((each) => !each.right);
      Object.assign(g.block, { x: box.x, vx: 0 });
      Object.assign(box, { y: g.height - box.h / 2 - 4, held: false, bounces: 0, vx: 0, vy: -800, spin: 0, ghost: false }); // from below the line
      let lowest = Infinity;
      for (let i = 0; i < 40 && box.vy <= 0; i += 1) { await new Promise((done) => setTimeout(done, 16)); lowest = Math.min(lowest, box.y - box.h / 2); }
      return { turned: box.vy > 0, top: lowest, under: g.block.y + g.block.h / 2, bounces: box.bounces };
    });
    check(off.turned && off.top >= off.under - 1 && off.bounces === 1, `a box thrown at the block rebounds off its underside, counted as a rebound (top ${Math.round(off.top)}, block's underside ${Math.round(off.under)})`);
    await sleep(60);
    await shot('curve-03-off-the-block');
    // The combination's name: the right box, counted as off two walls and let past the block (staged), thrown with
    // spin so its curve brings it onto the word (held still for the check).
    s = await until(page, (each) => each?.phase === 'play' && each.options.every((option) => !option.moving), 12000);
    let combo = null;
    for (const [spin, offset] of [6, 8, 10].flatMap((each) => [-40, -60, -80, -100, -120].map((at) => [each, at]))) {
      s = await until(page, (each) => each?.phase === 'play' && each.options.every((option) => !option.moving), 12000);
      combo = await page.evaluate(async ({ spin, offset }) => {
        const g = document.querySelector('.word-pop').wordPopGame;
        const before = g.popped;
        g.block.x = g.width - g.block.w / 2; g.block.vx = 0;
        Object.assign(g.prompt, { x: g.width * 0.62, vx: 0 });
        const box = g.options.find((each) => each.right);
        Object.assign(box, { x: g.prompt.x + offset, y: g.height - box.h / 2 - 4, held: false, ghost: true, vx: 0, vy: -1100, spin, curve: 0, bounces: 2 }); // staged: past the block
        for (let i = 0; i < 60 && g.popped === before; i += 1) await new Promise((done) => setTimeout(done, 16));
        return g.popped > before ? { ...g.effects[g.effects.length - 1] } : null;
      }, { spin, offset });
      console.log(`  try ${spin} ${offset}: ${JSON.stringify(combo && { label: combo.label, bounces: combo.bounces, tier: combo.tier })}`);
      if (combo?.label === 'DOUBLE BANK CURVEBALL!') break;
    }
    await sleep(200);
    await shot('curve-04-double-bank-curveball');
    check(combo?.label === 'DOUBLE BANK CURVEBALL!' && combo.tier === 3, `a double bank on a curved path pops as "${combo?.label}" (${combo?.tier} stars)`);
    const stars = await page.locator('.wait-game-score').getAttribute('aria-label');
    check(/★/.test(await page.locator('.wait-game-score').textContent()) && /stars$/.test(stars), `the score counts stars ("${stars}")`);
  });
}
