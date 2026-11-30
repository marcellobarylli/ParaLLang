// Round 243: the abyss and the followers of the void, in a real browser. On the server a journey is made, the first
// change of stage (A1.1 to A1.2) is played and watched, its follower talked to, and the second (A1.2 to A2.1) played
// but not watched. The browser then opens on that save and:
//
//   1. the way on leads to the pull's event: while the land sinks the deepest of it turns black (the abyss) and the
//      sea round it darkens and bends down into it; the fairy ring comes up as before
//   2. after the event nothing is on the screen but the level: a black hole opens where the player stands and is
//      watched for five seconds; then a follower of the void (a black mannequin with a mushroom's cap and a few white
//      points) rises out of it, and its conversation opens
//   3. the conversation is an ordinary one; when it is finished and the player walks on, the follower goes down
//      through a black hole, as every character of the road now does
//   4. the map and the level show the abyss: black where the land was drawn 25 m under the sea, the sea bending to it
//   5. a reload while a follower waits plays its coming again
//
//   npm run build -w client
//   node client/scripts/abyss-check.mjs [outDir]
import { RoadProvider, moveTo, road, talkHere } from '../../server/test/road-helpers.js';
import { api } from '../../server/test/helpers.js';
import { PHONE, openGame } from './lib/play.mjs';

const out = process.argv[2] ?? 'docs/rounds/243/shots';
const WALKS = 14;
const jump = (runtime, learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (runtime, learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });

const game = await openGame({
  device: PHONE, out, provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242, exchangeLimit: 3 },
  before: async (runtime, content) => {
    const units = content.curriculum.units;
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    for (let n = 0; n < WALKS; n += 1) {
      let view = (await road(runtime, learnerId)).data;
      if (!view.road.current) view = (await jump(runtime, learnerId, { unitId: units[0].id })).data;
      await talkHere(runtime, learnerId);
      view = (await road(runtime, learnerId)).data;
      if (view.road.frontier.find((site) => site.id === view.road.rails)?.offer.dungeon) view = (await jump(runtime, learnerId, { unitId: units[0].id })).data;
      await moveTo(runtime, learnerId, view.road.rails);
    }
    // The first change of stage: its gate, its pull watched, and its follower talked to.
    let view = (await jump(runtime, learnerId, { unitId: units[5].id, gate: true })).data;
    await moveTo(runtime, learnerId, view.road.rails);
    const first = await talkHere(runtime, learnerId);
    if (first.roadResult.worldEvent?.to !== 'A1.2') throw new Error('the first change of stage did not pull the land');
    view = (await seen(runtime, learnerId, 1)).data;
    if (view.road.current?.character.name !== 'Hub') throw new Error('no follower after the first pull');
    await talkHere(runtime, learnerId);
    // Some more of the road, and the second change of stage, played and not yet watched.
    for (let n = 0; n < 3; n += 1) {
      view = (await jump(runtime, learnerId, { unitId: units[6].id })).data;
      view = (await road(runtime, learnerId)).data;
      await moveTo(runtime, learnerId, view.road.rails);
      await talkHere(runtime, learnerId);
    }
    view = (await jump(runtime, learnerId, { unitId: units[11].id, gate: true })).data;
    await moveTo(runtime, learnerId, view.road.rails);
    const second = await talkHere(runtime, learnerId);
    if (second.roadResult.worldEvent?.number !== 2) throw new Error('the second change of stage did not pull the land');
    return learnerId;
  },
});

const pull = (page) => page.evaluate(() => { const hook = window.__parallangPull; return hook ? { phase: hook.phase, share: hook.share, mushrooms: hook.mushrooms ?? null } : null; });
const until = (page, phase, timeout = 180000) => page.waitForFunction((wanted) => window.__parallangPull?.phase === wanted, phase, { timeout });
const stats = (page) => page.evaluate(() => window.__parallangRoad?.stats ?? null);
// How many pixels of a canvas are black and nothing else, and how many it has.
const blackOf = (page, selector) => page.evaluate((query) => {
  const canvas = document.querySelector(query);
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  let black = 0;
  for (let n = 0; n < data.length; n += 4) if (data[n] === 0 && data[n + 1] === 0 && data[n + 2] === 0) black += 1;
  return { black, all: data.length / 4 };
}, selector);
// What is written on the screen where it can be seen.
const written = (page) => page.evaluate(() => [...document.querySelectorAll('.hud, .dock, .error-banner, .overlay')]
  .filter((element) => getComputedStyle(element).opacity !== '0' && element.getBoundingClientRect().height > 0).map((element) => element.innerText.trim()).filter(Boolean).join(' | '));

await game.run(async ({ page, check, shot, tap, say, runtime }) => {
  await game.open();
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }), { timeout: 60000 });
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  // A clear morning, whatever the hour the check is run at: the pictures are of the black against the day.
  const daylight = async () => { await page.waitForFunction(() => window.__parallangRoad?.pinWeather, null, { timeout: 60000 }); await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.15 })); };
  await daylight();
  let view = (await road(runtime, learnerId)).data;
  check(view.road.event?.number === 2 && view.road.pulled.length === 1, 'the save has one pull watched and the second owed');

  // 1. The second pull: the abyss opens while the land sinks.
  const onward = page.getByRole('button', { name: 'Continue' });
  await onward.waitFor({ timeout: 60000 });
  await tap(onward);
  await page.locator('.pull-event').waitFor({ timeout: 30000 });
  await until(page, 'still');
  const before = await blackOf(page, '.pull-event canvas');
  check(before.black === 0, 'before the second pull nothing on the map is black: one pull made no abyss here');
  await shot('01-before-the-second-pull');
  await until(page, 'buckle');
  const growth = [];
  for (let n = 0; n < 5; n += 1) {
    await page.waitForTimeout(1250);
    growth.push({ share: (await pull(page)).share, ...(await blackOf(page, '.pull-event canvas')) });
    if (n === 2) await shot('02-the-abyss-opening');
    if (n === 3) await shot('03-the-sea-running-in');
  }
  check(growth.every((reading, n) => n === 0 || reading.black >= growth[n - 1].black) && growth.at(-1).black > growth[0].black,
    `the abyss grows as the land sinks: ${growth.map((reading) => `${reading.black} px at ${reading.share.toFixed(2)}`).join(', ')}`);
  await until(page, 'after');
  const sunk = await blackOf(page, '.pull-event canvas');
  check(sunk.black > 150 && sunk.black < sunk.all * 0.5, `the abyss is on the map once the land is down: ${sunk.black} of ${sunk.all} pixels are black`);
  check((await pull(page)).mushrooms.up === (await pull(page)).mushrooms.rising && (await pull(page)).mushrooms.rising > 0, 'the second fairy ring came up, as the first did');
  await page.waitForTimeout(600);
  await shot('04-after-the-second-pull');
  const done = page.locator('.pull-event').getByRole('button', { name: 'Continue' });
  await done.waitFor({ timeout: 30000 });
  await tap(done);
  await page.locator('.pull-event').waitFor({ state: 'detached', timeout: 30000 });
  const ended = Date.now();

  // 2. The follower's coming: the level alone, the hole, the rise.
  view = (await road(runtime, learnerId)).data;
  check(view.road.current?.kind === 'void' && view.road.current.character.name === 'Valley' && view.road.here.dungeon === null, 'the pull is seen and a follower of the void waits where the player stands, out on the road');
  await page.waitForFunction(() => window.__parallangRoad?.stats?.rising, null, { timeout: 60000 });
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.seconds > 2.4, null, { timeout: 30000 });
  let now = await stats(page);
  check(now.follower && now.hole > 0.95 && now.rising.shown === false, `the hole is open and nobody is there yet (${now.rising.seconds.toFixed(1)} s in)`);
  check((await written(page)) === '', `nothing is written on the screen while the hole is watched (${JSON.stringify(await written(page))})`);
  check(await page.locator('.dialogue-panel').count() === 0 && await page.getByRole('button', { name: /^Talk to / }).count() === 0, 'no card and no conversation yet');
  await shot('05-the-hole');
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.seconds > 4.7, null, { timeout: 30000 });
  check((await stats(page)).rising?.shown === false, 'the hole is watched for five seconds before anything comes');
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.up > 0.45, null, { timeout: 30000 });
  now = await stats(page);
  check(now.rising.shown && now.rising.up < 1 && now.rising.seconds > 5, `the follower is rising out of the hole (${Math.round(now.rising.up * 100)} % up, ${now.rising.seconds.toFixed(1)} s in)`);
  await shot('06-the-follower-rising');
  await page.waitForFunction(() => window.__parallangRoad.stats.rising?.up >= 1, null, { timeout: 30000 });
  await shot('07-the-follower-up');
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });
  const waited = (Date.now() - ended) / 1000;
  check(waited > 8.5, `the conversation opened ${waited.toFixed(1)} s after the event: after the hole and the rise`);
  now = await stats(page);
  check(now.rising === null && now.hole === null && !now.veiled && now.follower, 'the hole has closed and the follower stands there');
  check(await page.getByRole('region', { name: 'Another from below' }).count() === 1, 'the conversation is the follower\'s: "Another from below"');
  await page.waitForTimeout(1200);
  await shot('08-the-follower-talks');

  // 3. An ordinary conversation; then the follower goes down through a hole.
  await say('Non lo so.');
  await say('Boh.');
  await say('Niente.');
  const next = page.getByRole('button', { name: /^(Continue|Enter )/ });
  await next.waitFor({ state: 'attached', timeout: 60000 });
  view = (await road(runtime, learnerId)).data;
  check(view.road.current === null && view.road.log[0].kind === 'void' && view.road.event === null && view.road.pulled.length === 2, 'the follower\'s conversation is finished: it is in the journal, and it pulled nothing');
  check(await page.getByText(/said cleanly/).count() === 0, 'nothing is counted up after it');
  await game.reveal(next);
  await tap(next);
  await page.waitForFunction(() => window.__parallangRoad?.stats?.sinking > 0.3, null, { timeout: 30000 });
  now = await stats(page);
  check(now.hole > 0.9 && now.sinking < 1, `the follower goes down through a black hole (${Math.round(now.sinking * 100)} % of the way)`);
  await shot('09-going-down-through-the-hole');
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });

  // 4. The map and the level.
  await tap(page.getByRole('button', { name: 'Map', exact: true }));
  await page.locator('.road-map canvas').waitFor({ timeout: 30000 });
  await tap(page.getByRole('button', { name: 'Show Journey so far' }));
  await page.locator('.map-journey').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
  const mapped = await blackOf(page, '.road-map canvas');
  check(mapped.black > 100, `the abyss is on the road's map: ${mapped.black} of ${mapped.all} pixels are black`);
  await shot('10-the-map-with-the-abyss');
  await tap(page.getByRole('button', { name: /^Back to/ }));
  const land = await page.evaluate(() => {
    const { graph, terrain } = window.__parallangRoad;
    const start = graph.node(graph.start);
    return { abyss: start.abyss, drowned: start.drowned, y: start.y, under: terrain.underAt(start.x, start.z), waterY: terrain.waterY, plain: graph.base.node(graph.start).y };
  });
  check(land.abyss && !land.drowned && Math.abs(land.y - (land.plain - 52)) < 0.01 && land.under > 25, `the journey's first site, ${land.plain.toFixed(1)} m over the sea, was drawn down twice: it is ${land.under.toFixed(1)} m under it, in the abyss`);
  // The camera is put at that site by hand, with nothing over the level: first where a player would stand, inside the
  // abyss (black all round: its own walls hide the land and most of the sky), then lifted 70 m and drawn back 80 m,
  // to look down at the abyss and at the sea bending into it.
  const bare = (on) => page.evaluate((hidden) => { for (const element of document.querySelectorAll('.dock, .hud')) element.style.visibility = hidden ? 'hidden' : ''; }, on);
  await bare(true);
  await page.evaluate(() => { const view = window.__parallangRoad; view.setTalking(false); view.show({ at: view.graph.start, mode: 'stand' }); });
  await page.waitForFunction(() => window.__parallangRoad.stats.abyss > 0 && window.__parallangRoad.director.arrived, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  check((await stats(page)).abyss > 20, `the level has the abyss: ${(await stats(page)).abyss} black triangles`);
  await shot('11-the-level-in-the-abyss');
  await page.evaluate(() => {
    const view = window.__parallangRoad;
    const update = view.director.update.bind(view.director);
    view.director.update = (dt) => {
      const pose = update(dt);
      const away = [pose.position[0] - pose.target[0], pose.position[2] - pose.target[2]];
      const length = Math.hypot(...away) || 1;
      return { position: [pose.position[0] + (away[0] / length) * 80, pose.position[1] + 70, pose.position[2] + (away[1] / length) * 80], target: pose.target };
    };
  });
  await page.waitForTimeout(3500);
  // The picture as the level draws it: black, the sea's colours and the land's.
  const fromAbove = await page.evaluate(() => {
    const canvas = document.querySelector('.level-canvas');
    const copy = Object.assign(document.createElement('canvas'), { width: 60, height: 130 });
    const context = copy.getContext('2d');
    window.__parallangRoad.step(0);
    context.drawImage(canvas, 0, 0, copy.width, copy.height);
    const { data } = context.getImageData(0, 0, copy.width, copy.height);
    let [black, other] = [0, 0];
    for (let n = 0; n < data.length; n += 4) { if (data[n] + data[n + 1] + data[n + 2] < 60) black += 1; else other += 1; }
    return { black, other };
  });
  check(fromAbove.black > 500 && fromAbove.other > 500, `from above, the abyss is black beside the sea and the land (${fromAbove.black} black samples, ${fromAbove.other} others)`);
  await shot('12-the-abyss-from-above');
  await bare(false);

  // 5. A reload while a follower waits: its coming is played again. (Another learner's page: the first pull just seen.)
  view = (await jump(runtime, learnerId, { unitId: game.content.curriculum.units[17].id, gate: true })).data;
  await moveTo(runtime, learnerId, view.road.rails);
  await talkHere(runtime, learnerId);
  view = (await seen(runtime, learnerId, 3)).data;
  check(view.road.current?.character.name === 'Root', 'a third pull, seen: the third follower waits');
  await page.reload();
  await daylight();
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }), { timeout: 60000 });
  await page.waitForFunction(() => window.__parallangRoad?.stats?.rising, null, { timeout: 90000 });
  check(await page.getByRole('button', { name: /^Talk to / }).count() === 0, 'after a reload the follower\'s coming is played again, without the site\'s card');
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });
  check(await page.getByRole('region', { name: 'A follower of the void' }).count() === 1, 'and its conversation opens');
  await page.waitForTimeout(1000);
  await shot('13-the-third-follower');
});
