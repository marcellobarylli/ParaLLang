// Round 243: the abyss and the followers of the void, in a real browser. On the server a journey is made, the first
// two changes of stage are played and watched and their followers talked to, and the third (A2.1 to A2.2) is played
// but not watched. The browser then opens on that save and:
//
//   1. the way on leads to the pull's event: only the walks since the second stitching are traced in black; the land
//      of the journey's first sites, already down twice, goes down a third time (the stitchings add up); the sea is
//      dragged down with it in one curve and darkens with its depth, black at the abyss's; the web is dragged down
//      with the surface and fades into the dark; the fairy ring comes up as before
//   2. after the event nothing is on the screen but the level: a black hole opens where the player stands and is
//      watched for five seconds; then a follower of the void (a black mannequin with a mushroom's cap and a few white
//      points) rises out of it, and its conversation opens
//   3. the conversation is an ordinary one; when it is finished and the player walks on, the follower goes down
//      through a black hole, as every character of the road now does
//   4. the map shows the abyss black where the land was drawn 50 m under the sea; the level shows the same place as
//      a dry pit, the sea bending down to its edge, with translucent black fog in the lowest part
//   5. a reload while a follower waits plays its coming again; and after a fourth pull the fog lies a pull lower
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
    // The first two changes of stage: each gate, its pull watched, and its follower talked to; some road between.
    for (const [index, number, name] of [[5, 1, 'Hub'], [11, 2, 'Valley']]) {
      let view = (await jump(runtime, learnerId, { unitId: units[index].id, gate: true })).data;
      await moveTo(runtime, learnerId, view.road.rails);
      const turn = await talkHere(runtime, learnerId);
      if (turn.roadResult.worldEvent?.number !== number) throw new Error(`the change of stage ${number} did not pull the land`);
      view = (await seen(runtime, learnerId, number)).data;
      if (view.road.current?.character.name !== name) throw new Error(`no follower after pull ${number}`);
      await talkHere(runtime, learnerId);
      for (let n = 0; n < 2; n += 1) {
        view = (await jump(runtime, learnerId, { unitId: units[index + 1].id })).data;
        view = (await road(runtime, learnerId)).data;
        await moveTo(runtime, learnerId, view.road.rails);
        await talkHere(runtime, learnerId);
      }
    }
    // The third change of stage, played and not yet watched.
    const view = (await jump(runtime, learnerId, { unitId: units[17].id, gate: true })).data;
    await moveTo(runtime, learnerId, view.road.rails);
    const third = await talkHere(runtime, learnerId);
    if (third.roadResult.worldEvent?.number !== 3) throw new Error('the third change of stage did not pull the land');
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
  check(view.road.event?.number === 3 && view.road.pulled.length === 2, 'the save has two pulls watched and the third owed');

  // 1. The third pull: the abyss opens while the land sinks.
  const onward = page.getByRole('button', { name: 'Continue' });
  await onward.waitFor({ timeout: 60000 });
  await tap(onward);
  await page.locator('.pull-event').waitFor({ timeout: 30000 });
  await until(page, 'still');
  const before = await blackOf(page, '.pull-event canvas');
  check(before.black < 60, `before the third pull next to nothing on the map is black (${before.black} pixels): two pulls dragged the sea down and darkened it, and made no abyss to speak of`);
  await until(page, 'breath');
  const walked = (await runtime.service.getRoadWalk(learnerId)).walk.nodes.length - 1;
  const hops = await page.evaluate(() => window.__parallangPull.hops);
  check(hops > 0 && hops < walked / 2, `only the walks since the second stitching are traced in black: ${hops} of the journey's ${walked}`);
  await page.waitForTimeout(500);
  await shot('01-the-walk-since-the-last-stitching');
  await until(page, 'buckle');
  await page.waitForFunction(() => window.__parallangPull?.share > 0.7, null, { timeout: 60000 });
  await shot('02-the-abyss-opening');
  await until(page, 'after');
  const sunk = await blackOf(page, '.pull-event canvas');
  check(sunk.black > 100 && sunk.black < sunk.all * 0.5, `the abyss is black on the map once the land is down: ${sunk.black} of ${sunk.all} pixels`);
  check((await pull(page)).mushrooms.up === (await pull(page)).mushrooms.rising && (await pull(page)).mushrooms.rising > 0, 'the third fairy ring came up, as the others did');
  await page.waitForTimeout(600);
  await shot('04-after-the-third-pull');
  const done = page.locator('.pull-event').getByRole('button', { name: 'Continue' });
  await done.waitFor({ timeout: 30000 });
  await tap(done);
  await page.locator('.pull-event').waitFor({ state: 'detached', timeout: 30000 });
  const ended = Date.now();

  // 2. The follower's coming: the level alone, the hole, the rise.
  view = (await road(runtime, learnerId)).data;
  check(view.road.current?.kind === 'void' && view.road.current.character.name === 'Root' && view.road.here.dungeon === null, 'the pull is seen and the third follower of the void waits where the player stands, out on the road');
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
  check(await page.getByRole('region', { name: 'A follower of the void' }).count() === 1, 'the conversation is the follower\'s: "A follower of the void"');
  await page.waitForTimeout(1200);
  await shot('08-the-follower-talks');

  // 3. An ordinary conversation; then the follower goes down through a hole.
  await say('Non lo so.');
  await say('Boh.');
  await say('Niente.');
  const next = page.getByRole('button', { name: /^(Continue|Enter )/ });
  await next.waitFor({ state: 'attached', timeout: 60000 });
  view = (await road(runtime, learnerId)).data;
  check(view.road.current === null && view.road.log[0].kind === 'void' && view.road.event === null && view.road.pulled.length === 3, 'the follower\'s conversation is finished: it is in the journal, and it pulled nothing');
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
  check(mapped.black > 50, `the abyss is black on the road's map: ${mapped.black} of ${mapped.all} pixels`);
  await shot('10-the-map-with-the-abyss');
  await tap(page.getByRole('button', { name: /^Back to/ }));
  const landNow = () => page.evaluate(() => {
    const { graph, terrain } = window.__parallangRoad;
    const start = graph.node(graph.start);
    return { abyss: start.abyss, drowned: start.drowned, y: start.y, ground: start.ground, under: terrain.underAt(start.x, start.z), waterY: terrain.waterY, plain: graph.base.node(graph.start).y, fogTop: terrain.abyss.fogTop, depth: terrain.abyss.depth };
  });
  const land = await landNow();
  check(Math.abs(land.ground - (land.plain - 78)) < 0.01, `the stitchings add up: the journey's first site, ${land.plain.toFixed(1)} m over the sea, has gone down three times, 78 m`);
  check(land.abyss && !land.drowned && land.y === land.ground && land.under > land.depth, `it is ${land.under.toFixed(1)} m under the sea's level and the sea is gone from it: it stands on its dry ground`);
  check(land.fogTop !== null && land.fogTop < land.waterY - land.depth && land.fogTop > land.ground - 6, `the fog's top is at ${land.fogTop?.toFixed(1)} m, over the lowest ground`);
  // The camera is put at that site by hand, with nothing over the level: first where a player would stand, at the
  // bottom of the pit, then lifted 70 m and drawn back 80 m, to look down at it and at the sea bending into it.
  const bare = (on) => page.evaluate((hidden) => { for (const element of document.querySelectorAll('.dock, .hud')) element.style.visibility = hidden ? 'hidden' : ''; }, on);
  await bare(true);
  await page.evaluate(() => { const view = window.__parallangRoad; view.setTalking(false); view.show({ at: view.graph.start, mode: 'stand' }); });
  await page.waitForFunction(() => window.__parallangRoad.stats.mist > 0 && window.__parallangRoad.director.arrived, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  check((await stats(page)).mist > 20, `the level has the fog at the bottom of the pit: ${(await stats(page)).mist} translucent triangles`);
  await shot('11-the-level-at-the-bottom-of-the-pit');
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
  // The picture as the level draws it: the pit is not a black sheet any more.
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
  check(fromAbove.other > fromAbove.black * 3, `from above the pit is ground and fog, not a black sheet (${fromAbove.black} black samples of ${fromAbove.black + fromAbove.other})`);
  await shot('12-the-abyss-from-above');
  await bare(false);

  // 5. A fourth pull, seen: the fog lies a pull lower; and a reload while its follower waits plays the coming again.
  view = (await jump(runtime, learnerId, { unitId: game.content.curriculum.units[23].id, gate: true })).data;
  await moveTo(runtime, learnerId, view.road.rails);
  await talkHere(runtime, learnerId);
  view = (await seen(runtime, learnerId, 4)).data;
  check(view.road.current?.character.name === 'Vessel', 'a fourth pull, seen: the fourth follower waits');
  await page.reload();
  await daylight();
  await tap(page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }), { timeout: 60000 });
  await page.waitForFunction(() => window.__parallangRoad?.stats?.rising, null, { timeout: 90000 });
  check(await page.getByRole('button', { name: /^Talk to / }).count() === 0, 'after a reload the follower\'s coming is played again, without the site\'s card');
  const deeper = await landNow();
  check(Math.abs(deeper.ground - (land.ground - 26)) < 0.01 && Math.abs(deeper.fogTop - (land.fogTop - 26)) < 0.01, `after the fourth stitching the first site is a fourth pull lower (${deeper.under.toFixed(1)} m under the sea) and the fog has sunk with it (${deeper.fogTop.toFixed(1)} m)`);
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 120000 });
  check(await page.getByRole('region', { name: 'A follower of the void' }).count() === 1, 'and its conversation opens');
});
