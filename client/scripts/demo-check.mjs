// 2026-12-06 (the owner): the public demo once its spoken conversations are used up. An encounter is the player's
// class's game: first a screen of the lesson's new words (from the curriculum's own entries: part of speech, example),
// then Word Slash for the Knight, the 3D Word Pop for the Ninja, played at the character until five right answers move
// the player on. The class is chosen on the title, as in the full game. Word Hockey is not shown. Against the server in
// demo mode with no spoken conversations left (a scripted judge, RoadProvider).
//
//   npm run build -w client
//   node client/scripts/demo-check.mjs [outDir] [knight|ninja: both when left out, one after the other]
import { spawnSync } from 'node:child_process';
import { PlayerLedger } from '../../server/src/players.js';
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const OUT = process.argv[2] ?? 'docs/shots/demo';
const only = process.argv[3];
if (!only) {
  // A check's run ends its process: each class in its own.
  const failed = ['knight', 'ninja'].filter((heroClass) => spawnSync(process.execPath, [process.argv[1], OUT, heroClass], { stdio: 'inherit' }).status !== 0);
  process.exit(failed.length ? 1 : 0);
}

for (const heroClass of [only]) {
  const players = new PlayerLedger({ key: `demo-check-${heroClass}`, limits: { conversations: 0 } });
  const game = await openGame({
    out: `${OUT}/${heroClass}`,
    provider: (content) => new RoadProvider(content),
    serviceOptions: { seedSource: () => 4242, players },
    appOptions: { demo: true, players },
    settings: { serverUrl: 'https://parallang.test', token: '', demo: true },
  });
  await game.run(async ({ page, check, shot, tap, sent }) => {
    console.log(`== ${heroClass}`);
    await game.open();
    const start = page.getByRole('button', { name: 'Journathan Returns' });
    await start.waitFor({ timeout: 60000 });
    await page.waitForSelector('.title-level:not([disabled]) input, .title-start:not([disabled])', { timeout: 60000 });
    if (await start.isDisabled()) await tap(page.locator('.title-level label').last());
    const choice = page.locator(`input[name="hero-class"][value="${heroClass}"]`);
    await choice.waitFor({ state: 'attached', timeout: 30000 });
    await tap(page.locator('label', { has: choice }));
    check(await choice.isChecked(), `the demo's title offers the classes: ${heroClass} chosen`);
    await tap(start, { timeout: 60000 });
    await tap(page.getByRole('button', { name: /^Talk to / }), { timeout: 60000 });

    const words = page.getByRole('dialog', { name: 'New words' });
    await words.waitFor({ timeout: 60000 });
    const items = await words.locator('li').count();
    const examples = await words.locator('.new-word-example').count();
    check(items > 0, `a screen of the lesson's new words comes first (${items} words, ${examples} with an example)`);
    check(examples > 0, 'its words carry the curriculum\'s examples');
    console.log(`     first: ${(await words.locator('li').first().innerText()).replace(/\s+/g, ' ')}`);
    check(await page.locator('.word-pop').count() === 0, 'no Word Hockey');
    await shot('01-new-words');
    await tap(words.getByRole('button', { name: 'Play' }));

    const scene = heroClass === 'knight' ? 'wordSlash' : 'wordThrow';
    await page.waitForFunction((name) => window.__parallangRoad?.[name]?.state?.playing, scene, { timeout: 15000 });
    check(true, `${heroClass === 'knight' ? 'Word Slash' : 'Word Pop 3D'} is played at the character`);
    check(await page.evaluate(() => window.__parallangRoad.duel.weapon) === (heroClass === 'knight' ? 'sword' : 'shuriken'), 'with the class\'s weapon');
    check(await page.locator('.word-pop').count() === 0, 'and no Word Hockey');
    await page.waitForTimeout(1200);
    await shot('02-game');

    // Five right answers.
    for (let n = 0; n < 12; n += 1) {
      const done = await page.evaluate((name) => !window.__parallangRoad[name].state.playing, scene);
      if (done) break;
      if (heroClass === 'knight') {
        await page.waitForFunction(() => !window.__parallangRoad.wordSlash.state.playing || window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
        const state = await page.evaluate(() => window.__parallangRoad.wordSlash.state);
        if (!state.playing) break;
        await tap(page.locator('.word-slash-option').nth(state.options.findIndex((option) => option.right)));
      } else {
        const right = await page.evaluate(() => window.__parallangRoad.wordThrow.state.boards.findIndex((board) => board.right && board.state === 'rest'));
        if (right >= 0) await page.evaluate((index) => window.__parallangRoad.wordThrow.throwAt(index), right);
        await page.waitForTimeout(1700);
      }
    }
    await page.waitForFunction(() => /right answers\./.test(document.querySelector('.sheet .narrative')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
    const note = (await page.locator('.sheet .narrative').first().textContent().catch(() => '')) ?? '';
    check(/5 right answers\./.test(note), `five right answers move the player on ("${note.trim()}")`);
    const finished = sent.filter((entry) => entry.path === '/api/encounter/pop');
    check(finished.length === 1 && finished[0].body.popped === 5, `the encounter is finished once, as five popped (${finished.length})`);
    await page.waitForTimeout(800);
    await shot('03-done');
  });
}
