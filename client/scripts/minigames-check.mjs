// 2026-12-06 (the owner): the menu's Minigames. The built client in headless Chromium at phone size, against the
// server with a scripted judge (RoadProvider). With nobody to be seen at the site (its character veiled, as a follower
// of the void is before it comes up), Word Slash is played at a figure made where the player stands, for as long as
// the player likes; Stop lets it go. Word Pop 3D is played at the site's character with the shuriken. The 2D games
// (Word Hockey, Invaders, Breathing) fill the screen. In a conversation, the 3D game is played at the character
// talked to. No game sends a hit or a wound to the server.
//
//   npm run build -w client
//   node client/scripts/minigames-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/shots/minigames',
  provider: (content) => new RoadProvider(content),
  serviceOptions: { seedSource: () => 4242 },
  display: { breathing: true },
});

await game.run(async ({ page, check, shot, tap, sent }) => {
  await game.toRoad();
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.45, rain: 0, cloud: 0.1, wind: 0.2 }));
  await page.waitForFunction(() => window.__parallangRoad?.canPractise, null, { timeout: 30000 });
  const road = (expression) => page.evaluate(expression);
  const pick = async (label) => {
    await tap(page.getByRole('button', { name: /^Menu/ }));
    await tap(page.getByRole('button', { name: /^Minigames/ }));
    await tap(page.getByRole('region', { name: 'Minigames' }).getByRole('button', { name: new RegExp(`^${label}`) }));
  };
  const stop = async () => {
    await tap(page.getByRole('button', { name: 'Stop' }));
    await page.waitForTimeout(400);
  };

  // Word Slash, at a figure made where the player stands.
  await page.evaluate(() => window.__parallangRoad.setVeiled(true));
  await page.waitForTimeout(300);
  await shot('00-nobody-at-the-site');
  check(await road(() => !window.__parallangRoad.duel.opponent), 'nobody to fight at the site before the game');
  await pick('Word Slash');
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.playing, null, { timeout: 10000 });
  check(await road(() => Boolean(window.__parallangRoad.sparring)), 'a figure is made at the site to fight');
  check(await road(() => window.__parallangRoad.duel.weapon === 'sword'), 'Word Slash is played with the sword');
  check(await page.locator('.app-shell.practising .dock').evaluate((el) => getComputedStyle(el).visibility === 'hidden'), 'the panels are hidden while it is played');
  await page.waitForTimeout(1500);
  await shot('01-word-slash-sparring');
  // Endless: a dozen right taps, and the game goes on.
  for (let n = 0; n < 12; n += 1) {
    await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
    const s = await road(() => window.__parallangRoad.wordSlash.state);
    await tap(page.locator('.word-slash-option').nth(s.options.findIndex((option) => option.right)));
  }
  const after = await road(() => window.__parallangRoad.wordSlash.state);
  check(after.playing && after.hits >= 10, `it goes on after a dozen taps (${after.hits} hits, playing ${after.playing})`);
  await shot('02-word-slash-goes-on');
  await stop();
  check(await road(() => !window.__parallangRoad.wordSlash.state.playing && !window.__parallangRoad.sparring && !window.__parallangRoad.duel.opponent), 'Stop ends it and the figure goes');
  check(await page.locator('.app-shell.practising').count() === 0, 'and the panels are back');
  await page.evaluate(() => window.__parallangRoad.setVeiled(false));
  await page.waitForTimeout(300);

  // Word Pop 3D, with the shuriken.
  await pick('Word Pop 3D');
  await page.waitForFunction(() => window.__parallangRoad.wordThrow.state.playing, null, { timeout: 10000 });
  check(await road(() => window.__parallangRoad.duel.weapon === 'shuriken'), 'Word Pop 3D is played with the shuriken');
  check(await road(() => !window.__parallangRoad.sparring && window.__parallangRoad.duel.opponent), 'at the character standing at the site, no figure made');
  await page.waitForTimeout(900);
  for (let n = 0; n < 3; n += 1) {
    const right = await road(() => window.__parallangRoad.wordThrow.state.boards.findIndex((board) => board.right));
    await page.evaluate((index) => window.__parallangRoad.wordThrow.throwAt(index), right);
    await page.waitForTimeout(1600);
  }
  const thrown = await road(() => window.__parallangRoad.wordThrow.state);
  check(thrown.playing && thrown.hits >= 2, `it goes on after the throws (${thrown.hits} hits)`);
  await shot('03-word-pop-3d');
  await stop();
  check(await road(() => !window.__parallangRoad.wordThrow.state.playing && window.__parallangRoad.duel.weapon === 'sword'), 'Stop ends it and the class\'s weapon is back');

  // The 2D games.
  for (const [label, group, name] of [['Word Hockey', 'Word Pop', '04-word-hockey'], ['Invaders', 'Waiting game', '05-invaders'], ['Breathing', 'Breathing', '06-breathing']]) {
    await pick(label);
    await page.getByRole('group', { name: group }).waitFor({ timeout: 8000 });
    await page.waitForTimeout(2500);
    await shot(name);
    check(await page.getByRole('group', { name: group }).count() === 1, `${label} fills the screen, and is still there after a while`);
    await stop();
    check(await page.getByRole('group', { name: group }).count() === 0, `Stop ends ${label}`);
  }

  // In a conversation: the character talked to.
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__parallangRoad?.duel?.opponent && window.__parallangRoad.duel.shown >= 1, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  await pick('Word Slash');
  await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.playing, null, { timeout: 10000 });
  check(await road(() => !window.__parallangRoad.sparring && window.__parallangRoad.duel.opponent), 'in a conversation the character talked to is fought, no figure made');
  await page.waitForTimeout(1200);
  await shot('07-word-slash-character');
  for (let n = 0; n < 4; n += 1) {
    await page.waitForFunction(() => window.__parallangRoad.wordSlash.state.phase === 'play', null, { timeout: 10000 });
    const s = await road(() => window.__parallangRoad.wordSlash.state);
    await tap(page.locator('.word-slash-option').nth(s.options.findIndex((option) => !option.right)));
  }
  await stop();
  const before = await page.evaluate(() => [...document.querySelectorAll('.duel-bar .duel-side')].map((side) => side.getAttribute('aria-label')).join(' | '));
  check(/You: 3 of 3/.test(before), `wrong taps in practice cost no heart (${before})`);
  const duelCalls = sent.filter((entry) => entry.path === '/api/encounter/duel-hit' || entry.path === '/api/encounter/duel-wound').length;
  check(duelCalls === 0, `no hit or wound is sent to the server (${duelCalls})`);
  check(await page.locator('.dialogue-panel').isVisible(), 'the conversation is back after Stop');
  await shot('08-back-to-the-conversation');
});
