// Round 242: a gate played in a real browser, with light checking on (the game's default) to show the gate ignores it.
// The first three units are finished on the server, so the first gate (Ta Prohm) waits. Its first conversation: a
// mistake costs a heart and its objective stays open; said right, the conversation is complete, with a bonus for the
// hearts kept. Its second: four mistakes, the gate goes on with no hearts, and said right it is passed. The scripted grader
// fails the objectives named in `spoil`; no model is called.
//
//   npm run build -w client
//   node client/scripts/gate-strict-check.mjs [outDir] [--desktop]
import { RoadProvider, fullAnswer, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { DESKTOP, PHONE, openGame } from './lib/play.mjs';

const desktop = process.argv.includes('--desktop');
const out = (process.argv[2]?.startsWith('--') ? null : process.argv[2]) ?? 'docs/rounds/242/shots';
let grader = null;

const game = await openGame({
  device: desktop ? DESKTOP : PHONE, out, display: { light: true }, provider: (content) => (grader = new RoadProvider(content)), serviceOptions: { seedSource: () => 4242 },
  before: async (runtime) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    for (let unit = 0; unit < 3; unit += 1) {
      await talkHere(runtime, learnerId);
      const view = (await road(runtime, learnerId)).data;
      await moveTo(runtime, learnerId, view.road.rails);
    }
    return learnerId;
  },
});

await game.run(async ({ page, check, shot, tap, runtime, dialogues }) => {
  const learnerId = () => page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const objectives = async () => runtime.service.definition(runtime.service.encounters.get(await learnerId())).encounter.objectives.map((objective) => objective.id);
  const hearts = () => page.locator('.dialogue-panel > .objective-card .hearts').textContent();
  const lastTurn = () => page.locator('.after-answer').last();
  const answer = async () => {
    const before = await page.locator('.player-message').count();
    await game.say(fullAnswer(runtime, await learnerId()));
    await page.waitForFunction((count) => !document.querySelector('.thinking') && document.querySelectorAll('.player-message').length >= count, before + 1, { timeout: 60000 });
    await page.waitForTimeout(400);
  };
  const open = async () => {
    const talk = page.getByRole('button', { name: /^Talk to / });
    const line = page.locator('.dialogue-panel article.npc-message').first();
    await Promise.race([talk.waitFor({ timeout: 90000 }), line.waitFor({ timeout: 90000 })]);
    if (await talk.isVisible().catch(() => false)) await tap(talk);
    await line.waitFor({ timeout: 60000 });
  };

  await game.toRoad();
  await open();
  let text = await page.locator('body').innerText();
  check(/The gate, 1 of 3/.test(text), 'the first gate conversation is open');
  check(await page.locator('.gate-note').isVisible(), 'the gate says it is checked strictly, though light checking is on');
  check(!(await page.locator('.light-note').count()), 'no light-mode note in the gate');
  check(!(await page.locator('.exchange-count').count()), 'no "Reply 1 of 3" in the gate');
  check((await hearts()) === '♥♥♥', 'three hearts');
  await shot('01-gate-opens');

  // A mistake on every objective but the first.
  const ids = await objectives();
  grader.spoil = new Set(ids.slice(1));
  grader.correct = true;
  await answer();
  check(!dialogues().at(-1).light && dialogues().at(-1).beginner === true, 'the answer was sent for strict checking, not light');
  check((await hearts()) === '♥♥♡', 'a heart lost for the answer');
  check(await lastTurn().locator('.heart-lost').isVisible(), 'the correction says −1 ♥');
  check(/To get past, say it again in your reply\. 2 hearts left\./.test(await lastTurn().innerText()), 'and to say it again');
  check(!(await lastTurn().getByRole('button', { name: 'Put it in the reply box' }).count()), 'with no button that writes it for the player');
  check(await page.getByRole('textbox', { name: 'Your response' }).isVisible(), 'the conversation goes on');
  await game.reveal(lastTurn());
  await shot('02-a-mistake-costs-a-heart');

  // Said right: the gate's first conversation is complete.
  grader.spoil = new Set();
  grader.correct = false;
  await answer();
  const onward = page.getByRole('button', { name: /^(Continue|Enter |Walk on)/ });
  await onward.first().waitFor({ state: 'attached', timeout: 60000 });
  check(runtime.service.encounters.get(await learnerId()).state === 'resolved', 'said right, the conversation is complete');
  check(/2 of 3 hearts kept: \+20 XP bonus/.test(await lastTurn().innerText()), 'two hearts kept: a bonus');
  await game.reveal(page.locator('.heart-bonus'));
  await shot('03-said-right-and-passed');

  // The second conversation of the gate: four mistakes, then said right. Nothing resets with no hearts left.
  await tap(onward.first());
  await open();
  text = await page.locator('body').innerText();
  check(/The gate, 2 of 3/.test(text), 'the second gate conversation is open');
  grader.spoil = new Set(await objectives());
  grader.correct = true;
  for (let n = 1; n <= 4; n += 1) await answer();
  check((await hearts()) === '♡♡♡', 'no hearts left');
  check(await page.getByRole('textbox', { name: 'Your response' }).isVisible(), 'the gate goes on with no hearts left');
  check(/No hearts left to lose\. To get past, say it again in your reply\./.test(await lastTurn().innerText()), 'a mistake with none left says to put it right');
  await game.reveal(lastTurn());
  await shot('04-no-hearts-left-it-goes-on');
  grader.spoil = new Set();
  grader.correct = false;
  await answer();
  await page.getByRole('button', { name: /^(Continue|Enter |Walk on)/ }).first().waitFor({ state: 'attached', timeout: 60000 });
  check(/Passed with no hearts left: no bonus this time/.test(await lastTurn().innerText()), 'passed with no hearts: no bonus');
  check(runtime.service.encounters.get(await learnerId()).state === 'resolved', 'and the gate conversation is complete');
  await game.reveal(page.locator('.heart-bonus'));
  await shot('05-passed-with-no-hearts');
});
