// Round 213 (issue #23): the pull, found the way the owner tests it. A journey of some walks is made on the server;
// then, in a real browser: Settings, Developer mode, a jump to the gate that ends A1; the walk to the gate; its
// conversation; Continue. The world event must then play on the whole screen (the map, the web, the journey, the land
// sinking), and afterwards the land of the map and of the level must be the pulled one. Pictures along the way.
// Round 215: the last site of the journey is walked to and its conversation left unfinished, so it is not pulled; and
// the journey begins by the sea, so the pull drowns its first sites.
// Round 239: once the land has sunk the fairy ring comes up, and it stays on the map and in the level afterwards.
// Round 243: the stage's end is named by its stage (A1.2 to A2.1); after the event a black hole opens where the player
// stands, a follower of the void comes up out of it and talks; and a character who is left goes down through a hole.
//
//   npm run build -w client
//   node client/scripts/pull-check.mjs [outDir] [--desktop]
import { RoadProvider, fullAnswer, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { DESKTOP, PHONE, openGame } from './lib/play.mjs';

const desktop = process.argv.includes('--desktop');
// Round 218: `--breathe` plays with the breathing on (the default on a phone): it is played over the walk to the gate.
const breathe = process.argv.includes('--breathe');
const out = (process.argv[2]?.startsWith('--') ? null : process.argv[2]) ?? 'docs/rounds/215/shots';
const WALKS = 14;

const game = await openGame({
  device: desktop ? DESKTOP : PHONE, out, display: breathe ? { breathing: true } : {}, provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242, exchangeLimit: 3 },
  // A journey first: a conversation and a walk on, some times over.
  before: async (runtime) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    for (let n = 0; n < WALKS; n += 1) {
      let view = (await road(runtime, learnerId)).data;
      // A gate on the way is in an old place: the units are put back to the start instead, to keep to the road.
      if (!view.road.current) view = (await api(runtime, '/api/road/jump', { learnerId, method: 'POST', body: { unitId: view.curriculum.stages[0].units[0].id } })).data;
      await talkHere(runtime, learnerId);
      view = (await road(runtime, learnerId)).data;
      if (view.road.frontier.find((site) => site.id === view.road.rails)?.offer.dungeon) view = (await api(runtime, '/api/road/jump', { learnerId, method: 'POST', body: { unitId: view.curriculum.stages[0].units[0].id } })).data;
      await moveTo(runtime, learnerId, view.road.rails);
    }
    return learnerId;
  },
});

const pull = (page) => page.evaluate(() => { const hook = window.__parallangPull; return hook ? { phase: hook.phase, share: hook.share, made: hook.made, total: hook.total, mushrooms: hook.mushrooms ?? null } : null; });
const until = (page, phase, timeout = 120000) => page.waitForFunction((wanted) => window.__parallangPull?.phase === wanted, phase, { timeout });

await game.run(async ({ page, check, shot, tap, say, runtime }) => {
  await game.toRoad();
  // Round 243: a clear morning whatever the hour, so the hole and the follower are seen against the day.
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.15 }));
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const walked = (await runtime.service.getRoadWalk(learnerId)).walk.nodes.length;
  check(walked === WALKS + 1, `the journey is ${walked} sites long`);

  // Settings: developer mode, and the jump to the gate that ends A1.
  await tap(page.getByRole('button', { name: /^Menu/ }));
  await tap(page.getByRole('button', { name: /^Settings/ }));
  const developer = page.locator('details.settings-group', { hasText: 'Developer' });
  await tap(developer.locator('summary'));
  await tap(page.getByLabel('Developer mode'));
  const options = await page.getByLabel('Jump to').locator('option').allTextContents();
  check(options.length > 36 && options.some((text) => /the land is pulled/.test(text)), `the jump lists ${options.length} places, the gates that pull the land among them`);
  const gate = options.find((text) => /then A2\.1: the land is pulled/.test(text));
  check(options.filter((text) => /the land is pulled/.test(text)).length === 5, 'every end of a stage pulls the land: five of them');
  await page.getByLabel('Jump to').selectOption({ label: gate });
  await developer.scrollIntoViewIfNeeded();
  await shot('00-developer-jump');
  await tap(page.getByRole('button', { name: 'Jump', exact: true }));
  await page.getByText(/The gate is the next site/).waitFor({ timeout: 30000 });
  await tap(page.getByRole('button', { name: 'Close' }));

  // The walk to the gate (an old place), and its last conversation.
  const enter = page.getByRole('button', { name: /^Enter / });
  await enter.waitFor({ timeout: 30000 });
  await shot('01-before-the-gate');
  await tap(enter);
  if (breathe) {
    const begin = page.getByRole('button', { name: 'Begin' });
    await begin.waitFor({ timeout: 30000 }).then(() => tap(begin)).catch(() => {});
    await page.waitForTimeout(4000);
    await shot('01b-breathing-into-the-gate');
  }
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });
  await shot('01c-the-gate-conversation');
  // Round 242: a gate is passed only with every objective met, so the answer is the whole of it.
  await say(fullAnswer(runtime, learnerId));
  const onward = page.getByRole('button', { name: 'Continue' });
  await onward.waitFor({ state: 'attached', timeout: 60000 });
  const view = (await road(runtime, learnerId)).data;
  check(view.road.event?.kind === 'pull' && view.road.event.number === 1, 'the gate\'s last conversation pulled the land: the road owes the event');
  check(view.curriculum.position.cefr === 'A2', 'the learner is in A2');
  check(view.road.pulled.length === 0, 'the land shown is not pulled yet');
  await game.reveal(onward);
  await shot('02-gate-complete');

  // Continue: not the walk on, but the map, and nothing else on the screen.
  await tap(onward);
  await page.locator('.pull-event').waitFor({ timeout: 30000 });
  await until(page, 'fade');
  check(await page.locator('.pull-event button').count() === 0, 'nothing but the map is on the screen: no button, no bar');
  await until(page, 'still');
  await shot('03-the-map-alone');
  await until(page, 'web');
  const readings = [];
  for (let n = 0; n < 4; n += 1) { await page.waitForTimeout(1600); readings.push(await pull(page)); if (n === 0) await shot('04-the-web-begins'); if (n === 2) await shot('05-the-web-spreads'); }
  check(readings.every((reading, n) => n === 0 || reading.made >= readings[n - 1].made) && readings[0].made > 0 && readings[0].made < readings.at(-1).made && readings[0].made < readings[0].total,
    `the web is generated as it shows, outward: ${readings.map((reading) => reading.made).join(', ')} of ${readings[0].total} cells`);
  await until(page, 'rest');
  check((await pull(page)).made === readings[0].total, 'the web covers the map');
  check((await pull(page)).mushrooms?.up === 0, 'no mushroom is up before the land sinks');
  await shot('06-the-web-whole');
  await until(page, 'journey');
  await page.waitForTimeout(2200);
  await shot('07-the-journey-a-walk-at-a-time');
  await until(page, 'breath');
  check((await pull(page)).share === 0, 'the journey is whole and the land has not moved yet');
  await page.waitForTimeout(600);
  await shot('08-before-the-pull');
  await until(page, 'buckle');
  const shares = [];
  for (let n = 0; n < 5; n += 1) { await page.waitForTimeout(1200); shares.push((await pull(page)).share); if (n === 2) await shot('09-the-land-sinking'); }
  check(shares.every((share, n) => n === 0 || share >= shares[n - 1]) && shares[0] > 0 && shares[0] < 1, `the land sinks steadily: ${shares.map((share) => share.toFixed(2)).join(', ')}`);
  await until(page, 'ring');
  check((await pull(page)).share === 1, 'the land is all the way down before the ring comes up');
  await page.waitForTimeout(1300);
  await shot('10a-the-ring-comes-up');
  const rising = (await pull(page)).mushrooms;
  check(rising && rising.rising > 0 && rising.up > 0 && rising.up < rising.rising, `the fairy ring comes up one by one, right after the land has sunk: ${rising?.up} of ${rising?.rising} so far`);
  await page.waitForTimeout(1500);
  await shot('10b-the-ring-coming-up');
  await until(page, 'after');
  check((await pull(page)).mushrooms.up === rising.rising, 'the whole ring is up');
  check((await pull(page)).share === 1, 'the land is all the way down');
  await page.waitForTimeout(500);
  await shot('10-after-the-pull');
  const done = page.locator('.pull-event').getByRole('button', { name: 'Continue' });
  await done.waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot('11-the-way-on');
  await tap(done);
  await page.locator('.pull-event').waitFor({ state: 'detached', timeout: 30000 });

  // Afterwards: the event is seen, the land is the pulled one, and the way on walks.
  const after = (await road(runtime, learnerId)).data;
  check(after.road.event === null && after.road.pulled.length === 1, 'the event is seen; the road\'s land is the pulled one');
  const journey = (await runtime.service.getRoadWalk(learnerId)).walk.nodes;
  const unfinished = journey[WALKS]; // the last site walked to before the jump: its conversation was never finished
  check(after.road.pulled[0].sites.length === walked && !after.road.pulled[0].sites.includes(unfinished) && after.road.pulled[0].sites.includes(journey.at(-1)),
    `the pull took the ${after.road.pulled[0].sites.length} sites whose conversation was finished (the gate's among them), and not the one only walked to`);
  // Round 243: nothing on the screen but the level: a black hole where the player stands, watched for five seconds;
  // then a follower of the void rises out of it, and talks.
  check(after.road.current?.kind === 'void' && after.road.current.character.name === 'Hub' && after.road.here.dungeon === null, 'a follower of the void waits where the player stands, out on the road');
  const stats = () => page.evaluate(() => window.__parallangRoad?.stats ?? null);
  await page.waitForFunction(() => window.__parallangRoad?.stats?.rising?.seconds > 2.5, null, { timeout: 60000 });
  let now = await stats();
  check(now.hole > 0.95 && now.rising.shown === false && now.follower, `a black hole is open at the site and nobody is there yet (${now.rising.seconds.toFixed(1)} s in)`);
  const written = await page.evaluate(() => [...document.querySelectorAll('.hud, .dock')].filter((element) => getComputedStyle(element).opacity !== '0').map((element) => element.innerText.trim()).filter(Boolean).join(' | '));
  check(written === '', `nothing is written on the screen while it is watched (${JSON.stringify(written)})`);
  await shot('12a-the-hole');
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.seconds > 4.8, null, { timeout: 30000 });
  check((await stats()).rising?.shown === false, 'the hole is watched for five seconds');
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.up > 0.5, null, { timeout: 30000 });
  check((await stats()).rising?.shown === true, 'then the follower rises out of it');
  await shot('12b-the-follower-rising');
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.up >= 1, null, { timeout: 30000 });
  await shot('12c-the-follower-up');
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });
  check(await page.getByRole('region', { name: 'Someone from below' }).count() === 1, 'its conversation opens once it is up: "Someone from below"');
  await page.waitForTimeout(1200);
  await shot('12d-the-follower-talks');
  await say('Non lo so.');
  await say('Boh.');
  await say('Niente.');
  const leaveIt = page.getByRole('button', { name: /^(Continue|Enter )/ });
  await leaveIt.waitFor({ state: 'attached', timeout: 60000 });
  check((await road(runtime, learnerId)).data.road.log[0].kind === 'void', 'the follower\'s conversation is finished');
  await game.reveal(leaveIt);
  await shot('12-back-on-the-road');
  await tap(page.getByRole('button', { name: 'Map', exact: true }));
  await page.locator('.road-map canvas').waitFor({ timeout: 30000 });
  await tap(page.getByRole('button', { name: 'Show Journey so far' }));
  await page.locator('.map-journey').waitFor({ timeout: 30000 });
  await page.waitForTimeout(500);
  await shot('13-the-map-afterwards');
  const marks = await page.locator('.map-mushrooms g').count();
  check(marks > 0, `the fairy ring stays on the map: ${marks} mushrooms in the frame`);
  await tap(page.getByRole('button', { name: /^Back to/ }));
  // The walk on: the follower goes down through a black hole first (round 243), as every character left now does.
  await tap(page.getByRole('button', { name: /^(Continue|Enter )/ }));
  await page.waitForFunction(() => window.__parallangRoad?.terrain?.pullAt, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__parallangRoad.stats.sinking > 0.35, null, { timeout: 30000 });
  now = await stats();
  check(now.hole > 0.9, `the follower goes down through a black hole (${Math.round(now.sinking * 100)} % of the way)`);
  await page.evaluate(() => { for (const element of document.querySelectorAll('.dock')) element.style.visibility = 'hidden'; });
  await shot('13b-going-down-through-the-hole');
  await page.evaluate(() => { for (const element of document.querySelectorAll('.dock')) element.style.visibility = ''; });
  const sunk = await page.evaluate(() => {
    const { graph, terrain } = window.__parallangRoad;
    const node = graph.node(graph.start);
    return { dip: terrain.pullAt(node.x, node.z), y: node.y, ground: node.ground, drowned: node.drowned, plain: graph.base.node(graph.start).y, waterY: terrain.waterY };
  });
  check(Math.abs(sunk.dip + 26) < 0.01 && Math.abs(sunk.ground - (sunk.plain - 26)) < 0.01, `the level stands on the pulled land: the ground of the journey's first site is ${(-sunk.dip).toFixed(2)} m lower`);
  check(sunk.drowned && sunk.y <= sunk.waterY && sunk.y > sunk.waterY - 1, `that site was ${sunk.plain.toFixed(1)} m over the sea: it is under ${(sunk.y - sunk.ground).toFixed(1)} m of water now, and stands on its surface`);
  const triangles = await page.evaluate(() => window.__parallangRoad.stats?.mushrooms ?? 0);
  check(triangles > 0, `the fairy ring stands in the level: ${triangles} triangles of mushrooms`);
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(1500);
  await shot('14-the-level-on-pulled-land');
});
