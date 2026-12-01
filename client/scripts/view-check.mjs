// Round 247: the default view at a site, in the real game at a phone's size, with "Tilt to look" off. At the hub and
// in a conversation the camera must hold the whole figure, the ground it stands on (where the hole opens) and sky
// over it, inside the part of the screen that no panel covers. Each is read off the camera and held against the
// free part of the screen; pictures of both.
//
//   npm run build -w client
//   node client/scripts/view-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { PHONE, openGame } from './lib/play.mjs';

const game = await openGame({ device: PHONE, out: process.argv[2] ?? 'docs/rounds/247/shots', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 } });

// Where the figure's feet, its head and a point of sky over it are on the screen, and the free part of the screen.
const read = (page) => page.evaluate(() => {
  const view = window.__parallangRoad;
  const node = view.graph.node(window.__parallang.store.getState().road.at);
  const { width, height } = view.size;
  const at = (lift) => { const p = view.camera.position.clone().set(node.x, node.y + lift, node.z).project(view.camera); return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height]; };
  const { frame, mode } = view.stats;
  const pitch = Math.atan2(view.director.pose.target[1] - view.director.pose.position[1], Math.hypot(view.director.pose.target[0] - view.director.pose.position[0], view.director.pose.target[2] - view.director.pose.position[2]));
  return { mode, feet: at(0), front: at(-0.3), head: at(2), sky: at(4), free: frame.free, distance: frame.distance, height, pitch };
});
function held(check, what, seen) {
  const [top, bottom] = [seen.free.centreY - seen.free.height / 2, seen.free.centreY + seen.free.height / 2];
  console.log(`  ${what}: the camera stands ${seen.distance.toFixed(1)} m back (${seen.mode}); the free part of the screen is ${top.toFixed(0)} to ${bottom.toFixed(0)} of ${seen.height}; feet at ${seen.feet[1].toFixed(0)}, head at ${seen.head[1].toFixed(0)}, 4 m up at ${seen.sky[1].toFixed(0)}`);
  check(seen.feet[1] < bottom && seen.feet[1] > top, `${what}: the ground at the figure's feet is in view`);
  check(seen.head[1] > top && seen.head[1] < seen.feet[1], `${what}: and its head, over them`);
  check(seen.sky[1] > top - 2, `${what}: and the air 4 m over the ground, where the sky and what flies in it are`);
  check((seen.feet[1] - seen.head[1]) / (bottom - top) > 0.2, `${what}: the figure is ${Math.round(((seen.feet[1] - seen.head[1]) / (bottom - top)) * 100)} % of the free view's height`);
  check(Math.abs(seen.pitch) < 0.14, `${what}: the camera looks nearly level (${(seen.pitch * 57.3).toFixed(1)} degrees), so the horizon is inside the view`);
}

await game.run(async ({ page, check, shot, tap }) => {
  await game.toRoad();
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.3, rain: 0, cloud: 0.2, wind: 0.2 }));
  await page.waitForFunction(() => ['hold', 'wander'].includes(window.__parallangRoad?.stats.mode) && window.__parallangRoad.world.chunkCount >= 81, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  held(check, 'at the hub', await read(page));
  await shot('01-the-hub');
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.getByRole('textbox', { name: 'Your response' }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(3000);
  held(check, 'in a conversation', await read(page));
  await shot('02-a-conversation');
  // The level behind the panel, as the breathing and Word Pop show it while a reply is awaited.
  await page.evaluate(() => { for (const element of document.querySelectorAll('.dock, .sheet')) element.style.opacity = '0.12'; });
  await page.waitForTimeout(400);
  await shot('03-a-conversation-the-level-behind-the-panel');
});
