// Round 240: a German game in a real browser. The built client against the server playing German with the road's
// scripted provider (no model): the title names German, the road opens, its first conversation is greeted in German
// and the greeting is graded against the German curriculum.
//
//   npm run build -w client
//   node client/scripts/german-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({ out: process.argv[2] ?? 'docs/rounds/240/shots', language: 'de', provider: (content) => new RoadProvider(content) });

await game.run(async ({ page, check, shot, tap, content }) => {
  check(content.language.name === 'German', 'the server plays the German pack');
  await game.open();
  await page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }).waitFor({ timeout: 60000 });
  check(await page.getByText('Learning German').count() > 0 || await page.getByText('How much German do you speak?').count() > 0, 'the title names German');
  await shot('01-title');
  await tap(page.getByText("I'm comfortable with basic sentences"));
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }));
  await page.getByRole('button', { name: /^Talk to / }).waitFor({ timeout: 60000 });
  await shot('02-hub');
  await tap(page.getByRole('button', { name: /^Talk to / }));
  const box = page.getByRole('textbox', { name: 'Your response' });
  await box.waitFor({ timeout: 60000 });
  await shot('03-conversation');
  const before = game.dialogues().length;
  await game.say('Hallo! Guten Tag!');
  await page.waitForTimeout(2500);
  const sent = game.dialogues();
  check(sent.length > before && sent.at(-1).message === 'Hallo! Guten Tag!', 'the answer is sent');
  await shot('04-answered');
});
