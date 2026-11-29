// Round 229: on a new game the road's first conversation is written while the hub is read. Headless Chromium at phone
// size against the real server code (no model is called); the server's reply to the start is held back 4 s, as a
// model's would be. Checks that the start is sent before Talk is pressed, that the hub still reads "Talk to", and
// that Talk then opens the conversation at once, with no second start.
//
//   npm run build -w client
//   node client/scripts/talk-ahead-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const START = '/api/encounter/start';
const game = await openGame({ out: process.argv[2] ?? 'docs/rounds/229/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 }, display: { strict: true }, delays: { [START]: 4000 } });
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
});
