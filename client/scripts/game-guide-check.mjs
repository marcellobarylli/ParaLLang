// The game guide (the owner, 2026-12-06): Menu, then "Game guide", at phone size. The server's answer is faked here
// (the guide's tool loop is tested in server/test/guide.test.js); the check reads that the question goes out with the
// conversation and the answer comes back into the panel.
//
//   npm run build -w client
//   node client/scripts/game-guide-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/game-guide',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
});

await game.run(async ({ page, check, shot, tap }) => {
  const asked = [];
  await page.route('**/api/guide', async (route) => {
    asked.push(JSON.parse(route.request().postData() ?? '{}'));
    await new Promise((done) => setTimeout(done, 800));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ answer: 'Yes. Open Menu, then Settings, and turn off "Music". The Music slider under Volume sets how loud it is.', looked: [] }) });
  });
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Menu/ }));
  await tap(page.getByRole('navigation', { name: 'Game menu' }).getByRole('button', { name: /^Game guide/ }));
  const panel = page.getByRole('dialog', { name: 'Game guide' });
  await panel.waitFor({ timeout: 10000 });
  await shot('01-open');
  await tap(panel.getByRole('button', { name: 'Can I turn the music off?' }));
  await panel.getByText('Reading the code…').waitFor({ timeout: 5000 });
  await shot('02-reading');
  await panel.getByText(/turn off "Music"/).waitFor({ timeout: 10000 });
  await shot('03-answered');
  check(asked.length === 1 && asked[0].history?.[0]?.text === 'Can I turn the music off?', 'the question went to /api/guide as the conversation\'s first turn');
  const box = await panel.boundingBox();
  const view = page.viewportSize();
  check(box && box.y >= 0 && box.y + box.height <= view.height + 1, `the panel fits the screen (${Math.round(box?.y)} to ${Math.round((box?.y ?? 0) + (box?.height ?? 0))} of ${view.height})`);
});
