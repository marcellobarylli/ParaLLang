// 2026-12-11 (the owner): the Monk, played in the built client at phone size against the scripted judge. The rules
// card is the meeting's and is up as the conversation opens; the hearts start empty; the first answer opens the
// breathing's card, then the breathing, where a release at the turn of the breath is a perfect breath; once it is over
// the hearts fill (the answer's, the question's and the breath's half). With `finish`, a second answer with a question
// fills the last half and the meeting is complete.
//
//   npm run build -w client
//   node client/scripts/monk-check.mjs [outDir] [seed] [finish]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';
const out = process.argv[2] ?? 'docs/shots/monk';
const game = await openGame({ out, provider: (c) => new RoadProvider(c), serviceOptions: { seedSource: () => Number(process.argv[3] ?? 4242) },
  display: { breathing: true }, delays: { '/api/encounter/dialogue': 4000, '/api/encounter/start': 2500 }, told: [] });
await game.page.addInitScript(() => { if (!localStorage.getItem('parallang.class')) localStorage.setItem('parallang.class', 'monk'); });
await game.run(async ({ page, shot, tap, say, check, sent }) => {
  const hearts = () => page.evaluate(() => [...document.querySelectorAll('.harmony-bar .duel-side')].map((side) => side.getAttribute('aria-label')).join(' | '));
  const t0 = Date.now();
  const at = () => `${String(Date.now() - t0).padStart(6)} ms`;
  await game.toRoad();
  await tap(page.getByRole('button', { name: /^Talk to / }));
  const rules = page.getByRole('dialog', { name: /How/ });
  await rules.waitFor({ timeout: 60000 });
  console.log(at(), 'rules card:', await rules.getAttribute('aria-label'), '| sheet open:', await page.locator('.sheet').count());
  check(/The meeting/.test(await rules.textContent()) && !/The duel/.test(await rules.textContent()), 'the rules card is the meeting\'s');
  check(await page.locator('.duel-bar:not(.harmony-bar)').count() === 0, 'no sword duel\'s hearts');
  await page.waitForTimeout(600);
  await shot('01-rules');
  await tap(rules.getByRole('button', { name: 'Got it' }));
  await page.waitForTimeout(500);
  console.log(at(), 'hearts at the start:', await hearts());
  await shot('02-start');
  await say('Ciao! Mi chiamo Sam. Sto bene, e tu come stai?');
  const card = page.getByRole('dialog', { name: 'Breathing' });
  await card.waitFor({ timeout: 5000 });
  console.log(at(), 'breathing card up');
  await page.waitForTimeout(500);
  await shot('03-breath-card');
  await tap(card.getByRole('button', { name: 'Begin' }));
  const ring = page.locator('.breath');
  await ring.waitFor({ timeout: 5000 });
  console.log(at(), 'breathing; body sent:', JSON.stringify(sent.filter((e) => e.path === '/api/encounter/dialogue').map((e) => ({ duel: e.body.duel, harmony: e.body.harmony }))));
  // Hold from the start, let go as the breath turns (a perfect release), press again as it ends.
  await ring.focus();
  await page.keyboard.down('Space');
  await page.waitForFunction(() => document.querySelector('.breath')?.dataset.phase === 'out', null, { timeout: 15000 });
  await page.keyboard.up('Space');
  console.log(at(), 'let go at the turn');
  await page.waitForTimeout(1200);
  await shot('04-breathing');
  await page.waitForFunction(() => !document.querySelector('.breath'), null, { timeout: 90000 });
  console.log(at(), 'breathing over; hearts:', await hearts());
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(500); console.log(at(), 'hearts:', await hearts(), '| dialogs:', await page.locator('[role=dialog]').count()); if (i === 1) await shot('05-filled'); }
  await shot('06-after');
  if (process.argv[4] === 'finish') {
    await say('E tu, come ti chiami?');
    await page.locator('.breath').waitFor({ timeout: 8000 });
    console.log(at(), 'second breathing (no card):', await page.getByRole('dialog', { name: 'Breathing' }).count() === 0);
    await page.waitForFunction(() => !document.querySelector('.breath'), null, { timeout: 90000 });
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(600); console.log(at(), 'hearts:', await hearts(), '| dialogs:', await page.locator('[role=dialog]').count(), '| beaten note:', await page.locator('.beaten-note').count()); if (i === 2) await shot('07-complete'); }
    console.log('state:', await page.evaluate(() => document.querySelector('.victory-banner')?.textContent?.slice(0, 120) ?? 'no banner'));
  }
  const hitCalls = sent.filter((e) => e.path === '/api/encounter/duel-hit').map((e) => e.body.harmony);
  console.log('duel-hit calls (harmony):', JSON.stringify(hitCalls));
});
