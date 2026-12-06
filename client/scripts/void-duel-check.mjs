// 2026-12-06 (the owner): a follower of the void is fought with the class's game, like any duel, but holds a black
// cloud for a sword and takes no harm: its hearts are black and never change. Its conversation is lore only and ends
// after one answer. The descent's follower is met twice, on the road and in the Hollow, and both are fought so.
//
// A learner is taken on the server (scripted grader) through the gate that ends A2, and the pull is watched there, so
// the descent's follower waits at the site. The built client (the Knight, the wait game on, the replies held back
// 6 s as a model's would be) then meets it above ground and below.
//
//   npm run build -w client
//   node client/scripts/void-duel-check.mjs [outDir]
import { api } from '../../server/test/helpers.js';
import { moveTo, road, setMode, talkHere } from '../../server/test/road-helpers.js';
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const jump = (runtime, learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (runtime, learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/void-duel',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: { breathing: true, strict: true },
  delays: { '/api/encounter/dialogue': 6000 },
  before: async (runtime, content) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    await road(runtime, learnerId);
    await setMode(runtime, learnerId, true);
    await talkHere(runtime, learnerId);
    const view = (await jump(runtime, learnerId, { unitId: content.curriculum.units[23].id, gate: true })).data;
    await moveTo(runtime, learnerId, view.road.rails);
    const turn = await talkHere(runtime, learnerId);
    if (!turn.roadResult?.worldEvent) throw new Error('the gate that ends A2 made no pull');
    const watched = (await seen(runtime, learnerId, turn.roadResult.worldEvent.number)).data;
    if (!watched.road.current?.descent) throw new Error(`no descent's follower: ${JSON.stringify(watched.road.current)}`);
    return learnerId;
  },
});

await game.run(async ({ page, check, shot, tap, say, sent }) => {
  await game.open();
  const journey = page.getByRole('button', { name: 'Journathan Returns' });
  await journey.waitFor({ timeout: 60000 });
  await tap(journey, { timeout: 60000 });
  const npcLines = () => page.locator('.dialogue-panel article.npc-message').count();
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });
  const view = () => page.evaluate(() => window.__parallangRoad);
  const encounter = () => page.evaluate(() => window.__parallang.store.getState().encounter);
  const first = await encounter();
  check(first.road.kind === 'void' && first.duel?.void === true, `the follower's conversation is a duel of the void (${first.character.name}, ${JSON.stringify(first.duel)})`);
  check((first.openObjectives ?? []).length === 0, 'it asks nothing of the curriculum: no objectives');
  const foeSide = page.locator('.duel-bar .duel-side.foe');
  check(await foeSide.evaluate((element) => element.classList.contains('void')), 'its hearts are the black ones');
  const heartColour = await foeSide.locator('.heart').first().evaluate((element) => getComputedStyle(element).color);
  check(heartColour === 'rgb(0, 0, 0)', `drawn black (${heartColour})`);
  await page.waitForTimeout(1500);
  await shot('01-follower');

  // One meeting, played as a duel: Word Slash at the follower and its cloud.
  async function fight(label, text) {
    const before = await npcLines();
    await say(text);
    await page.waitForFunction(() => window.__parallangRoad?.wordSlash?.state?.playing, null, { timeout: 20000 });
    const duel = await page.evaluate(() => window.__parallangRoad.duel);
    check(duel.opponent && duel.cloud, `${label}: Word Slash is played at the follower, who holds the black cloud (${JSON.stringify({ opponent: duel.opponent, cloud: duel.cloud })})`);
    check(await page.locator('.word-pop').count() === 0, `${label}: no Word Hockey`);
    await page.waitForTimeout(900);
    await shot(`${label}-game`);
    for (let n = 0; n < 12 && await page.evaluate(() => window.__parallangRoad.wordSlash.state.playing); n += 1) {
      await page.waitForFunction(() => !window.__parallangRoad.wordSlash.state.playing || window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 }).catch(() => {});
      const state = await page.evaluate(() => window.__parallangRoad.wordSlash.state);
      if (!state.playing) break;
      await tap(page.locator('.word-slash-option').nth(state.options.findIndex((option) => option.right))).catch(() => {});
      await page.waitForTimeout(400);
    }
    // The reply, Turn Results and the exchange: the block and the strike, against the cloud.
    let struck = false;
    for (let k = 0; k < 120; k += 1) {
      const exchange = await page.evaluate(() => window.__parallangRoad.duel.exchange);
      if (exchange?.struck) struck = true;
      if (struck && !exchange) break;
      await page.waitForTimeout(100);
    }
    check(struck, `${label}: the question's strike is played against the follower`);
    await page.waitForFunction((k) => document.querySelectorAll('.dialogue-panel article.npc-message').length > k, before, { timeout: 60000 });
    const after = await encounter();
    check(after.state === 'resolved', `${label}: one answer ends the meeting (${after.state})`);
    check(after.duel.hearts.foe.left === 3 && after.duel.hearts.player.left === 3, `${label}: nobody's hearts change (${JSON.stringify(after.duel.hearts)})`);
    const down = await page.evaluate(() => window.__parallangRoad.duel.down);
    check(down === null, `${label}: the follower does not fall`);
    await shot(`${label}-after`);
  }

  await fight('02-road', 'Chi sei? Da dove vieni?');
  check(sent.filter((entry) => /duel-(hit|wound)/.test(entry.path)).length === 0, 'the wait game sends no hit and no wound');

  // The descent: the follower leads the player below, and the conversation goes on in the Hollow.
  await page.waitForFunction(() => window.__parallangRoad?.below?.stage === 'hold', null, { timeout: 120000 });
  await page.waitForFunction(() => window.__parallang.store.getState().encounter?.road?.part === 'hollow' && window.__parallang.store.getState().encounter.state === 'ongoing', null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const below = await encounter();
  check(below.duel?.void === true, `in the Hollow it is a duel of the void too (${below.character.name})`);
  await shot('03-hollow');
  await fight('04-hollow', 'Dove siamo? Cosa vuoi?');
  check(sent.filter((entry) => /duel-(hit|wound)/.test(entry.path)).length === 0, 'nor below');
});
