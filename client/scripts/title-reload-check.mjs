// The owner (2026-12-05): the title screen, opened again on a road the server keeps wider than 1x (or on another seed),
// must stay above the clouds. The title's view is made at 1x before the road is read; the road read behind it makes
// the view again, and the new view must take the title's camera too (before, it was sometimes left at its default
// pose, 30 m over the landscape's origin).
//
// On the reloads React's scheduler is slowed as iOS Safari's ordering has it (below), and the road's answer is held
// back (4 s by default), as a waking server's is, so the view at 1x is up before it comes. Before the fix every reload
// failed here with the camera 30 m up.
//
//   npm run build -w client
//   node client/scripts/title-reload-check.mjs [outDir] [times] [roadDelayMs]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const times = Number(process.argv[3] ?? 4);
const game = await openGame({ out: process.argv[2] ?? 'docs/rounds/175/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 }, delays: { '/api/road': Number(process.argv[4] ?? 4000) } });
const viewOf = (page) => page.evaluate(() => {
  const road = window.__parallangRoad;
  return road ? { mode: road.stats.mode, high: road.stats.high, y: road.camera.position.y, spacing: road.graph.spacing } : null;
});

await game.run(async ({ page, check, shot }) => {
  // As iOS Safari does it: React's next render comes after the cached scene module has resolved. React's scheduler
  // posts its work through a MessageChannel; here each message is held back 40 ms.
  // Only on the reloads (the way into the road at first is played as Chromium plays it).
  await page.addInitScript(() => {
    if (sessionStorage.getItem('slowScheduler') !== '1') return;
    const Real = window.MessageChannel;
    window.MessageChannel = function SlowChannel() {
      const channel = new Real();
      const post = channel.port2.postMessage.bind(channel.port2);
      channel.port2.postMessage = (message) => setTimeout(() => post(message), 40);
      return channel;
    };
  });
  await game.toRoad(); // the road is made, and moved to 2.5x on entering it
  await page.evaluate(() => sessionStorage.setItem('slowScheduler', '1'));
  for (let time = 1; time <= times; time += 1) {
    await page.reload();
    await page.getByRole('heading', { name: 'Journathan Returns' }).waitFor({ timeout: 20000 });
    // The road is read behind the title; the view is made again at its spacing.
    await page.waitForFunction(() => window.__parallangRoad?.graph?.spacing > 1, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    const view = await viewOf(page);
    check(view?.mode === 'title' && view.y > 500, `reload ${time}: the title's camera on the road's view (mode ${view?.mode}, ${view?.y.toFixed(0)} m up, spacing ${view?.spacing})`);
    if (time === 1) await shot('title-after-reload');
  }
});
