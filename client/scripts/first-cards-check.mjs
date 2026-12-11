// 2026-12-10 (the owner): the cards shown once, in the built client at phone size against the scripted judge. The
// first conversation opens with the rules card (answering and the duel), which the objective box no longer carries;
// the first answer opens the class game's card (Word Slash for the Knight, Word Pop 3D for the Ninja) before the game.
// While the character gets ready to talk, a hint stands under the line.
//
//   npm run build -w client
//   node client/scripts/first-cards-check.mjs [outDir] [knight|ninja] [short]
// `short` drags the panel low, so the text has to be scrolled to its bottom.
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const out = process.argv[2] ?? 'docs/shots/first-cards';
const heroClass = process.argv[3] === 'ninja' ? 'ninja' : 'knight';
const short = process.argv[4] === 'short';
{
  const game = await openGame({
    out: `${out}/${heroClass}`,
    provider: (content) => new RoadProvider(content),
    serviceOptions: { seedSource: () => 4242 },
    display: { breathing: true },
    delays: { '/api/encounter/dialogue': 6000, '/api/encounter/start': 2500 },
    told: [],
  });
  await game.page.addInitScript((value) => { if (!localStorage.getItem('parallang.class')) localStorage.setItem('parallang.class', value); }, heroClass);
  await game.run(async ({ page, check, shot, tap, say }) => {
    await game.toRoad();
    await tap(page.getByRole('button', { name: /^Talk to / }));
    const hint = page.locator('.loading-hint').first();
    await hint.waitFor({ timeout: 10000 });
    check(/^Hint: /.test(await hint.textContent()), `a hint while the character gets ready: ${await hint.textContent()}`);
    await shot('01-loading-hint');
    const rules = page.getByRole('dialog', { name: 'How a conversation works' });
    // 2026-12-11 (the owner): the card waits until the text has been read to its bottom.
    await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
    if (short) await page.locator('.sheet').evaluate((element) => element.style.setProperty('--sheet-h', '320px'));
    check(await rules.count() === 0, 'no rules card while the character\'s line comes in');
    const fits = await page.locator('.sheet-scroll').evaluate((element) => element.scrollHeight - element.clientHeight <= 12);
    if (!fits) {
      await page.waitForTimeout(4000);
      check(await rules.count() === 0, 'no rules card while the text is still above the bottom');
      await page.locator('.sheet-scroll').evaluate((element) => { element.dispatchEvent(new Event('wheel')); element.scrollTop = element.scrollHeight; });
    }
    const opened = Date.now();
    await rules.waitFor({ timeout: 15000 });
    check(true, `the rules card comes up ${fits ? 'once the line has come in (the text fits)' : 'once the text is read to its bottom'}, ${Date.now() - opened} ms later`);
    check(await page.locator('.objective-advice, .duel-rules').count() === 0, 'the objective box carries no grey rules');
    const text = await rules.textContent();
    check(heroClass === 'ninja' ? /Dodge: .*throw a shuriken/.test(text) : /Block: .*Strike: /.test(text), `the rules are the ${heroClass}'s`);
    await page.waitForTimeout(500);
    await shot('02-rules-card');
    await tap(rules.getByRole('button', { name: 'Got it' }));
    check(await rules.count() === 0, 'Got it closes the rules card');
    // 2026-12-11 (the owner): the character's words in their speech box.
    check(await page.locator('.npc-message .npc-box .speaker').count() > 0, 'the character\'s line stands in its speech box, the name on its tab');
    await page.waitForTimeout(400);
    await shot('02b-speech-box');
    await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
    await say('Yes, I am fine');
    const title = heroClass === 'ninja' ? 'Word Pop 3D' : 'Word Slash';
    const card = page.getByRole('dialog', { name: title });
    await card.waitFor({ timeout: 5000 });
    check(true, `the ${title} card comes before the first game`);
    await page.waitForTimeout(500);
    await shot('03-game-card');
    await tap(card.getByRole('button', { name: 'Begin' }));
    const playing = heroClass === 'ninja' ? () => window.__parallangRoad?.wordThrow?.state?.playing : () => window.__parallangRoad?.wordSlash?.state?.playing;
    await page.waitForFunction(playing, null, { timeout: 5000 });
    check(true, `Begin starts ${title}`);
    // Once told, a reload shows neither card again.
    await page.reload();
    await page.getByRole('button', { name: /Talk to |Back to the conversation/ }).first().waitFor({ timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    check(await page.getByRole('dialog', { name: /How a conversation works|How to answer|How the duel works/ }).count() === 0, 'the rules card is not shown again');
  });
}
