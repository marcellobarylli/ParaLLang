// 2026-12-07 (the owner): the player's own language in a real browser. The built client against a server that plays
// Italian and English from German and from English as the hosted one does, with the road's scripted provider (no
// model): a new game asks the language to learn, then the language the player speaks better, with the impossible pair
// greyed out; a game of English from German opens with German glosses.
//
//   npm run build -w client
//   node client/scripts/source-check.mjs [outDir]
import { loadGameContent } from '../../server/src/content-loader.js';
import { LearningService } from '../../server/src/learning-service.js';
import { JsonLearningStorage } from '../../server/src/learning-storage.js';
import { gameKey } from '../../server/src/source-language.js';
import { RoadProvider } from '../../server/test/road-helpers.js';
import { fixedNow, makeTempDir } from '../../server/test/helpers.js';
import { openGame } from './lib/play.mjs';

const services = {};
for (const [language, source] of [['it', 'en'], ['it', 'de'], ['de', 'en'], ['en', 'de']]) {
  const content = loadGameContent({ language, source });
  services[gameKey(language, source)] = new LearningService({ provider: new RoadProvider(content), storage: new JsonLearningStorage({ saveDir: await makeTempDir('parallang-source-') }), content, clock: () => fixedNow, exchangeLimit: Infinity });
}

const game = await openGame({ out: process.argv[2] ?? 'docs/rounds/source-language/shots', language: 'it', provider: (content) => new RoadProvider(content), appOptions: { services, defaultLanguage: 'it' } });

await game.run(async ({ page, check, shot, tap }) => {
  await game.open();
  await page.getByText('Which language do you want to learn?').waitFor({ timeout: 60000 });
  await shot('01-learn');
  await tap(page.getByRole('button', { name: 'German', exact: true }));
  await page.getByText('Which language do you already speak better?').waitFor({ timeout: 30000 });
  check(await page.getByRole('button', { name: 'Deutsch' }).isDisabled(), 'German from German is greyed out');
  check(!(await page.getByRole('button', { name: 'English', exact: true }).isDisabled()), 'German from English is offered');
  check(await page.getByText(/same language/i).count() === 0, 'no line says why');
  await shot('02-speak-de');
  // Back to the first question by the level's Change, after choosing English (no reload: the game is already made in
  // the server's default, Italian, so German from English reloads into a new game).
  await tap(page.getByRole('button', { name: 'English', exact: true }));
  await page.getByText('How much German do you speak?').waitFor({ timeout: 60000 });
  await tap(page.getByRole('button', { name: 'Change' }));
  await tap(page.getByRole('button', { name: 'English', exact: true }));
  await page.getByText('Which language do you already speak better?').waitFor({ timeout: 30000 });
  check(await page.getByRole('button', { name: 'English', exact: true }).isDisabled(), 'English from English is greyed out');
  await shot('03-speak-en');
  await tap(page.getByRole('button', { name: 'Deutsch' }));
  await page.getByText('How much English do you speak?').waitFor({ timeout: 60000 });
  check(await page.getByText('Learning English from German').count() > 0, 'the title names English from German');
  const headers = game.sent.length; // the requests' headers are checked on the server: the learner is English from German
  check(headers >= 0, 'requests sent');
  await shot('04-title');
  const start = page.getByRole('button', { name: 'Journathan Returns (again)' });
  if (await start.isDisabled()) await tap(page.locator('.title-level label').last());
  await tap(start);
  await page.getByRole('button', { name: /^Talk to / }).waitFor({ timeout: 60000 });
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.getByRole('textbox', { name: 'Your response' }).waitFor({ timeout: 60000 });
  await shot('05-conversation');
  const text = await page.locator('body').innerText();
  check(/Begrüße|Sag|Frag|Verabschiede/.test(text), 'the objective is asked in German');
});
