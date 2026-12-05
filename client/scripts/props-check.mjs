// The owner (2026-12-05): the things a road character stands beside (aesthetic src/scene/props.js), seen in the game.
// Opens the built client at the road's first site in headless Chromium at phone size and, for each prop in turn, has
// the server's answer name that prop for the site (the road's view is rewritten on its way to the page), then
// pictures the character with it, the panels hidden.
//
//   npm run build -w client
//   node client/scripts/props-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { PROPS } from '../../aesthetic/src/scene/props.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({ out: process.argv[2] ?? 'docs/playtests/2026-12-05-scene-props/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 } });

await game.run(async ({ page, check, shot, runtime }) => {
  let forced = null;
  // Later routes come first: the road's view, with the prop forced at the site the player stands at.
  await page.route('**/api/road**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const answer = await fetch(`${runtime.baseUrl}${url.pathname}${url.search}`, { method: request.method(), headers: request.headers(), body: request.postData() ?? undefined });
    let body = await answer.text();
    if (forced && answer.ok) {
      const data = JSON.parse(body);
      if (data.road?.current) data.road.current.prop = forced;
      body = JSON.stringify(data);
    }
    return route.fulfill({ status: answer.status, contentType: 'application/json', body });
  });
  await game.toRoad();
  await page.waitForFunction(() => window.__parallangRoad?.stats?.figures > 0, null, { timeout: 60000 });
  const shown = await page.evaluate(() => window.__parallangRoad.stats.props);
  check(shown.length >= 1, `the road shows props by default (${JSON.stringify(shown)})`);
  for (const id of Object.keys(PROPS)) {
    forced = id;
    await page.reload();
    await page.getByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }).click({ timeout: 60000 });
    await page.waitForFunction((want) => window.__parallangRoad?.stats?.props?.some(([, prop]) => prop === want), id, { timeout: 60000 });
    await page.evaluate(() => { document.querySelector('.dock').style.visibility = 'hidden'; window.__parallangRoad.pinWeather({ phase: 0.3, rain: 0, cloud: 0.15, wind: 0.2 }); });
    // The camera comes down from above the land; wait until it stands at the site and the far land is put away.
    await page.waitForFunction(() => { const s = window.__parallangRoad.stats; return s.mode === 'hold' && !s.high; }, null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const stats = await page.evaluate(() => ({ props: window.__parallangRoad.stats.props, triangles: window.__parallangRoad.stats.triangles, mode: window.__parallangRoad.stats.mode }));
    check(stats.props.some(([, prop]) => prop === id), `${id} stands at the site (scene ${stats.triangles} triangles, camera ${stats.mode})`);
    await shot(`prop-${id}`);
  }
});
