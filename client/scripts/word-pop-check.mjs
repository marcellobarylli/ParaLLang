// Round 228: Word Pop, the default waiting game, in a real browser. Headless Chromium at phone size against the real
// server code with a scripted grader (no model is called). Two runs:
//   1. Ta Prohm's first conversation, the reply held back: Word Pop is played (not the meditation); a wrong answer
//      flicked at the word passes through it, the right one pops it, a flick off a side wall is a bank shot; the
//      reply ready does not end the game until the next pop; then the panel comes back with the reply. Settings'
//      "While you wait" reads Word Pop and offers four choices.
//   2. The road: Word Pop over the first conversation's wait, and nothing over the walk on (round 231: the meditation
//      only when it is the setting).
// The thumb is scripted touches (CDP), aimed with the game's own state.
//
//   npm run build -w client
//   node client/scripts/word-pop-check.mjs [outDir] encounter
//   node client/scripts/word-pop-check.mjs [outDir] road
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
const first = await openGame({ out: OUT, provider: (content) => new PassingProvider(content), display: { breathing: true, strict: true }, delays: { [DIALOGUE]: 70000 } }); // strict: the scripted grader answers no light turn
await first.run(async ({ page, check, shot, arrived, tap }) => {
  await first.toPortia();
  const alpha = await page.locator('.app-shell').evaluate((node) => getComputedStyle(node).getPropertyValue('--panel-alpha').trim());
  await first.say(ANSWER);
  await pop(page).waitFor({ timeout: 5000 });
  check(await breathing(page).count() === 0, 'the default is Word Pop, not the meditation');
  await sleep(800);
  const sheet = await page.locator('.sheet').evaluate((node) => ({ popping: node.classList.contains('popping'), panel: getComputedStyle(node, '::before').opacity, field: getComputedStyle(node.querySelector('.word-pop')).backgroundColor, text: getComputedStyle(node.querySelector('.sheet-scroll') ?? node.firstElementChild).opacity }));
  check(sheet.popping && sheet.panel === '1' && sheet.field === 'rgba(0, 0, 0, 0)', `the panel keeps the player's own see-through under the game (panel ${sheet.panel}, field ${sheet.field})`);
  check(sheet.text === '0', 'the text of the conversation fades under the game');
  let s = await until(page, (each) => each?.phase === 'play');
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
});
}

// 2. The road: Word Pop over the first conversation's wait; nothing over the walk on (round 231, the owner: the
// meditation is played between two conversations only when it is the setting).
if (RUN === 'road') {
  const road = await openGame({ out: OUT, provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 }, display: { breathing: true, strict: true }, delays: { [DIALOGUE]: 2500 } });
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
    await pop(page).waitFor({ timeout: 5000 });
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
    await shot('road-02-walk');
    await page.getByLabel(/^Conversation with /).waitFor({ timeout: 30000 });
    check(true, 'road: the next conversation opens when the camera is there');
    await shot('road-03-next-conversation');
  });
}

// 3. Round 234: the sounds and the word said. The voices and the effects on (the music off); the page's speech and
// Web Audio are recorded: a pop is heard, then the word is said in Italian.
if (RUN === 'sound') {
  const sound = await openGame({ out: OUT, provider: (content) => new PassingProvider(content), display: { breathing: true, strict: true, voices: true, music: false }, delays: { [DIALOGUE]: 40000 } });
  await sound.run(async ({ page, check, shot }) => {
    await page.addInitScript(() => {
      window.__said = [];
      window.__tones = 0;
      const speak = window.speechSynthesis?.speak?.bind(window.speechSynthesis);
      if (window.speechSynthesis) window.speechSynthesis.speak = (utterance) => { window.__said.push({ text: utterance.text, lang: utterance.lang, at: performance.now() }); try { speak?.(utterance); } catch { /* no voice here */ } };
      const Context = window.AudioContext;
      if (Context) {
        const make = Context.prototype.createOscillator;
        Context.prototype.createOscillator = function oscillator() { window.__tones += 1; return make.call(this); };
      }
    });
    await sound.toPortia();
    await sound.say(ANSWER);
    await pop(page).waitFor({ timeout: 5000 });
    await until(page, (each) => each?.phase === 'play');
    const tonesBefore = await page.evaluate(() => window.__tones);
    const word = (await state(page)).prompt;
    let popped = 0;
    for (let n = 0; n < 8 && popped === 0; n += 1) {
      await throwAt(page);
      const s = await until(page, (each) => each?.popped > 0 || each?.options.every((option) => !option.moving), 4000);
      popped = s.popped;
    }
    check(popped === 1, 'popped');
    await sleep(500);
    const said = await page.evaluate(() => window.__said);
    const tones = await page.evaluate(() => window.__tones);
    check(tones > tonesBefore, `the pop is heard (${tones - tonesBefore} tones made)`);
    const deck = await page.evaluate(() => document.querySelector('.word-pop')?.wordPopGame?.deck ?? []);
    const asked = deck.find((each) => each.id === word.id);
    check(said.some((each) => each.text === asked?.target && /^it/.test(each.lang)), `the word is said in Italian: ${JSON.stringify(said.map((each) => [each.text, each.lang]))} (the word: ${asked?.target})`);
    await shot('sound-01');
  });
}
