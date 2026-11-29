// Round 229: on a new game the road's first conversation is written while the hub is read. Headless Chromium at phone
// size against the real server code (no model is called); the server's reply to the start is held back 4 s, as a
// model's would be. Checks that the start is sent before Talk is pressed, that the hub still reads "Talk to", and
// that Talk then opens the conversation at once, with no second start.
//
// Round 233: and again on a reopened game (the page loaded anew, the title holding the road already), before Talk.
//
//   npm run build -w client
//   node client/scripts/talk-ahead-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const START = '/api/encounter/start';
const game = await openGame({ out: process.argv[2] ?? 'docs/rounds/229/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 }, display: { strict: true }, delays: { [START]: 4000, '/api/road': 1500 } }); // round 233: the road read slowly, as the hosted server does
await game.run(async ({ page, check, shot, sent, arrived, tap }) => {
  await game.open();
  await page.locator('.title-level input[type=radio]').first().check({ timeout: 60000 }); // a new game asks the level first
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }));
  const talk = page.getByRole('button', { name: /^Talk to / });
  await talk.waitFor({ timeout: 60000 });
  await page.waitForTimeout(300);
  const starts = () => sent.filter((entry) => entry.path === START).length;
  check(starts() === 1, `the conversation is asked for as soon as the hub is up (${starts()} start sent, Talk not pressed)`);
  check(await talk.isEnabled(), 'the hub still offers "Talk to", pressable');
  await shot('01-hub-writing-ahead');
  await page.waitForFunction(() => window.__parallang.store.getState().roadReady !== null, null, { timeout: 15000 });
  check(arrived[START] === 1 && await page.getByLabel(/^Conversation with /).count() === 0, 'written, it waits behind the hub');
  const before = Date.now();
  await tap(talk);
  await page.getByRole('textbox', { name: 'Your response' }).waitFor({ timeout: 5000 });
  const took = Date.now() - before;
  check(took < 1500 && starts() === 1, `Talk opens it at once (${took} ms), with no second start`);
  await shot('02-talking');
  // Round 233: the app reopened. The conversation under way is left (the map's walk), so the hub has someone new
  // waiting; then the page is loaded anew and the road entered from the title, as a returning player does.
  await page.evaluate(() => window.__parallang.store.getState().leaveRoadConversation());
  await page.waitForTimeout(300);
  const frontier = await page.evaluate(() => window.__parallang.store.getState().road.frontier.map((site) => site.id));
  if (frontier.length) { await page.evaluate((id) => window.__parallang.store.getState().roadTravel(id), frontier[0]); await page.getByLabel(/^Conversation with /).waitFor({ timeout: 30000 }); }
  await page.reload();
  // As a returning player: the title has read the road (preloadRoad) before the way in is pressed.
  await page.waitForFunction(() => Boolean(window.__parallang?.store.getState().road?.current), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  const before2 = starts();
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }), { timeout: 60000 });
  const talk2 = page.getByRole('button', { name: /^(Talk to |Back to the conversation)/ });
  await talk2.waitFor({ timeout: 60000 });
  const label = await talk2.textContent();
  if (/^Back to/.test(label)) {
    check(true, 'reopened: the conversation under way is held, nothing to start');
  } else {
    await page.waitForFunction(() => window.__parallang.store.getState().roadReady !== null || window.__parallang.store.getState().roadAhead, null, { timeout: 10000 }).catch(() => {});
    check(starts() > before2, `reopened: the conversation is asked for before Talk is pressed (${starts() - before2} start sent)`);
    await shot('03-reopened-hub');
  }
});
