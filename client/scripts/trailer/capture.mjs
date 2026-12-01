// The portfolio trailer's footage, played in the installed Chrome (headless, on the Mac's GPU) against the real server
// code with a scripted grader. Each shot is recorded frame by frame on a stopped page clock (Playwright's clock: the
// page's requestAnimationFrame, timers and Date advance only by the frame's own step), so the frames are even
// whatever a frame costs to draw. Frames go to <out>/<shot>/NNNN.png; trailer/assemble.sh makes the GIF.
//
//   npm run build -w client
//   NODE_PATH=<a folder with playwright> node client/scripts/trailer/capture.mjs <out> [--fps 15] [--only boids,angkor,...]
//
// The game is played in Spanish, the language English speakers learn most (the owner asked for it). The follower's
// line is round 243's live playtest (docs/rounds/243/talk/1-hub.json, Italian, by the model) put into Spanish for the
// trailer, all in Spanish (the owner) and cut to the owner's wording; the rest of the conversations are the scripted provider's
// stand-ins and are not filmed.
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { RoadProvider, fullAnswer, moveTo, road, talkHere } from '../../../server/test/road-helpers.js';
import { api } from '../../../server/test/helpers.js';
import { openGame } from '../lib/play.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : fallback; };
const OUT = resolve(args[0]);
const FPS = Number(flag('fps', 15));
const ONLY = flag('only', null)?.split(',') ?? null;
const SUNSET = Number(flag('sunset', 0.535));
const GOLDEN = Number(flag('golden', 0.5));
const VIEW = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }; // twice over, so a crop of the conversation stays sharp
const WALKS = 4;

const LANGUAGE = flag('language', 'es');
const HUB = {
  who: 'Hub',
  narrative: 'The mañana is clear, and the cielo has nothing to add. The tierra here sits lower than the map says.',
  text: 'Buenos días, soy Hub. Tu nombre no está en mi lista. ¿Cómo te llamas?', // the owner: the line all in Spanish
  translation: 'Good morning, I am Hub. Your name is not on my list. What is your name?', // the owner's wording
};

// The scripted provider, but the follower of the void speaks the lines the model gave it in round 243.
class TrailerProvider extends RoadProvider {
  narrate(messages) {
    const reply = super.narrate(messages);
    const name = /Speak as ([^,]+),/.exec(messages[0].content)?.[1];
    if (name !== HUB.who || !reply.dialogue) return reply;
    return { ...reply, narrative: HUB.narrative, footnote: null, dialogue: { ...reply.dialogue, speaker: name, native: HUB.text, translation: HUB.translation, words: [] } };
  }
}

const game = await openGame({
  language: LANGUAGE, device: VIEW, out: OUT, provider: (content) => new TrailerProvider(content), serviceOptions: { seedSource: () => 4242, exchangeLimit: 2 },
  launch: { channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal', '--hide-scrollbars'] },
  before: async (runtime) => {
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    for (let n = 0; n < WALKS; n += 1) {
      let view = (await road(runtime, learnerId)).data;
      if (!view.road.current) view = (await api(runtime, '/api/road/jump', { learnerId, method: 'POST', body: { unitId: view.curriculum.stages[0].units[0].id } })).data;
      await talkHere(runtime, learnerId);
      view = (await road(runtime, learnerId)).data;
      if (view.road.frontier.find((site) => site.id === view.road.rails)?.offer.dungeon) view = (await api(runtime, '/api/road/jump', { learnerId, method: 'POST', body: { unitId: view.curriculum.stages[0].units[0].id } })).data;
      await moveTo(runtime, learnerId, view.road.rails);
    }
    const { data: view } = await road(runtime, learnerId);
    const a1 = view.curriculum.stages.findLast((stage) => stage.cefr === 'A1');
    await api(runtime, '/api/road/jump', { learnerId, method: 'POST', body: { unitId: a1.units.at(-1).id } });
    return learnerId;
  },
});

const wanted = (shot) => !ONLY || ONLY.includes(shot);

// Records `seconds` of the page (or until `until()` in the page is true) at FPS, on the stopped clock.
// `log`, evaluated in the page after each frame, is kept beside the frames as log.json.
async function record(page, shot, { seconds = 5, until = null, most = 60, step = null, log = null } = {}) {
  const logged = [];
  const dir = join(OUT, shot);
  await mkdir(dir, { recursive: true });
  // Stopped a moment ahead of the page's clock (again, should the page's clock have passed it meanwhile).
  for (let tries = 0; ; tries += 1) {
    try { await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 80); break; } catch (error) { if (tries > 5) throw error; }
  }
  const frames = Math.round((until ? most : seconds) * FPS);
  let made = 0;
  for (; made < frames; made += 1) {
    // Whole milliseconds, kept on the frame grid.
    const ms = Math.round(((made + 1) * 1000) / FPS) - Math.round((made * 1000) / FPS);
    if (step) await step(made / FPS, page);
    await page.clock.runFor(ms);
    if (wanted(shot)) await page.screenshot({ path: join(dir, `${String(made).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 93 });
    if (log) logged.push(await page.evaluate(log));
    if (until && await page.evaluate(until)) break;
  }
  await page.clock.resume();
  if (log) await writeFile(join(dir, 'log.json'), JSON.stringify(logged));
  console.log(`${shot}: ${made} frames (${(made / FPS).toFixed(1)} s)`);
  return made;
}

// Only the 3D picture on the screen (a class on <html>; the style is put in once).
const bare = (page, on) => page.evaluate((on) => {
  if (!document.getElementById('trailer-bare')) {
    const style = Object.assign(document.createElement('style'), { id: 'trailer-bare' });
    style.textContent = 'html.trailer-bare body * { visibility: hidden !important; } html.trailer-bare canvas { visibility: visible !important; }';
    document.head.append(style);
  }
  document.documentElement.classList.toggle('trailer-bare', on);
}, on);

// `--random N`: the page's Math.random is a seeded generator (mulberry32), so a run's flocks are the same each time
// (the boids' seed is drawn from it, roadView.js); `--probe` prints the flocks' sizes on the road and stops.
const RANDOM = flag('random', null);
const PROBE = args.includes('--probe');

await game.run(async ({ page, tap, say, runtime, check }) => {
  if (RANDOM !== null) {
    await page.addInitScript((seed) => {
      let a = seed >>> 0;
      Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }, Number(RANDOM));
  }
  await page.clock.install();
  await game.toRoad();
  if (PROBE) {
    await page.waitForFunction(() => window.__parallangRoad?.boids?.length > 0, null, { timeout: 60000 });
    console.log(`flocks: ${JSON.stringify(await page.evaluate(() => window.__parallangRoad.boids.map((birds) => birds.length)))}`);
    return;
  }
  const learnerId = await page.evaluate(() => localStorage.getItem('parallang.learnerId'));
  const continueOn = () => page.getByRole('button', { name: /^(Continue|Enter )/ }).first();

  // 1. Sunset over the land (the owner: the first boid shot's camera, without the boids): over the treetops, gliding
  // after a flock that is not shown, so the camera moves as a bird would and the landscape opens out ahead.
  if (wanted('landscape')) {
    await page.evaluate((phase) => window.__parallangRoad.pinWeather({ phase, rain: 0, cloud: 0.25, wind: 0.2 }), SUNSET);
    await bare(page, true);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const view = window.__parallangRoad;
      const original = view.director.update.bind(view.director);
      const SPEED = 14; // the flocks are placed again round a camera that jumps (boids.js)
      const middle = (birds) => [0, 1, 2].map((k) => birds.reduce((sum, bird) => sum + bird.p[k], 0) / birds.length);
      let flock = null;
      let eye = null;
      let heading = null;
      view.world.scene.getObjectByName('boids').visible = false;
      view.director.update = (dt) => {
        const pose = original(dt);
        const flocks = view.boids;
        eye ??= [...pose.position];
        if (flock === null) {
          const away = (n) => { const m = middle(flocks[n]); return Math.hypot(m[0] - eye[0], m[2] - eye[2]); };
          flock = flocks.map((each, n) => n).filter((n) => flocks[n].length >= 5).sort((x, y) => away(x) - away(y))[0] ?? 0;
        }
        const birds = flocks[flock];
        const mid = middle(birds);
        const vel = [0, 1, 2].map((k) => birds.reduce((sum, bird) => sum + bird.v[k], 0) / birds.length);
        const flat = Math.hypot(vel[0], vel[2]);
        if (!heading) heading = flat > 0.1 ? [vel[0] / flat, vel[2] / flat] : [0, 1];
        else if (flat > 0.5) {
          const k = 1 - Math.exp(-dt / 1.5);
          const next = [heading[0] + (vel[0] / flat - heading[0]) * k, heading[1] + (vel[2] / flat - heading[1]) * k];
          const n = Math.hypot(...next) || 1;
          heading = [next[0] / n, next[1] / n];
        }
        const side = [-heading[1], heading[0]];
        const want = [mid[0] - heading[0] * 10 + side[0] * 3, mid[1] + 1.5, mid[2] - heading[1] * 10 + side[1] * 3];
        want[1] = Math.max(want[1], view.terrain.heightAt(want[0], want[2]) + 11); // over the treetops
        const k = 1 - Math.exp(-dt / 0.6);
        const step = want.map((value, i) => (value - eye[i]) * k);
        const length = Math.hypot(...step);
        const most = SPEED * dt;
        eye = eye.map((value, i) => value + step[i] * (length > most ? most / length : 1));
        const aim = [mid[0] + heading[0] * 6, Math.max(mid[1] - 1.2, eye[1] - 3.5), mid[2] + heading[1] * 6];
        return { position: [...eye], target: aim };
      };
      view.__trailerUpdate = original;
    });
    // Unfilmed: the camera reaches its flock.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
    for (let n = 0; n < 60; n += 1) await page.clock.runFor(100);
    await page.clock.resume();
    await record(page, 'landscape', { seconds: 6 });
    await page.evaluate(() => { const view = window.__parallangRoad; view.director.update = view.__trailerUpdate; view.world.scene.getObjectByName('boids').visible = true; });
    await bare(page, false);
    if (ONLY?.every((shot) => shot === 'landscape')) return;
  }

  // 2. Sunset, from the ground: a flock of 25 crosses the sky, a hunter (a red tetrahedron, round 248) closing in on it.
  // The owner: the flock seen across the sky, not from right under it, and followed smoothly.
  if (wanted('boids')) {
    await page.evaluate((phase) => window.__parallangRoad.pinWeather({ phase, rain: 0, cloud: 0.25, wind: 0.2 }), SUNSET);
    await bare(page, true);
    await page.waitForTimeout(1500);
    // The camera stands where the player stands, at eye height, and turns smoothly to keep one flock (`trailerFlock`)
    // in view. Off camera, `trailerAway` takes it far off for a frame: every flock is then left behind and hatched
    // again (boids.js), so their sizes are drawn again, until one is 25.
    await page.evaluate(() => {
      const view = window.__parallangRoad;
      const original = view.director.update.bind(view.director);
      const middle = (birds) => [0, 1, 2].map((k) => birds.reduce((sum, bird) => sum + bird.p[k], 0) / birds.length);
      let eye = null;
      let look = null;
      view.trailerAway = false;
      view.trailerFlock = null;
      view.trailerChase = () => {
        const f = view.trailerFlock;
        const birds = f === null ? null : view.boids[f];
        if (!birds || birds.length !== 25) return { flock: null };
        const at = middle(birds);
        const away = Math.hypot(at[0] - eye[0], at[2] - eye[2]);
        const hunter = view.hunters.filter((h) => h.mode === 'chase').map((h) => Math.hypot(...[0, 1, 2].map((k) => h.p[k] - at[k]))).sort((x, y) => x - y)[0] ?? Infinity;
        const v = [0, 2].map((k) => birds.reduce((sum, bird) => sum + bird.v[k], 0) / birds.length);
        const across = Math.abs((v[0] * (at[2] - eye[2]) - v[1] * (at[0] - eye[0])) / ((Math.hypot(...v) || 1) * (away || 1))); // 1: flying across the view
        const screen = view.camera.position.clone().set(...at).project(view.camera); // where it is in the frame, -1 to 1
        return { flock: f, at, away, up: Math.atan2(at[1] - eye[1], away), gap: hunter, across, screen: [screen.x, screen.y], hidden: view.trailerHidden(at) };
      };
      // The trees round a point (the terrain's own list, chunks of 48 m), each as a trunk and crown: x, z, top, reach.
      const treesNear = (x, z, within) => {
        const out = [];
        const [cx, cz] = [Math.floor(x / 48), Math.floor(z / 48)];
        for (let i = -2; i <= 2; i += 1) for (let j = -2; j <= 2; j += 1) {
          for (const t of view.terrain.treesIn?.(cx + i, cz + j) ?? []) if (Math.hypot(t.x - x, t.z - z) < within) out.push({ x: t.x, z: t.z, top: t.y + t.height, reach: Math.max(1.5, t.height * 0.45) });
        }
        return out;
      };
      // Whether a tree stands between the eye and a point in the sky.
      view.trailerHidden = (at) => treesNear(eye[0], eye[2], 80).some((t) => {
        const [dx, dz] = [at[0] - eye[0], at[2] - eye[2]];
        const length = Math.hypot(dx, dz) || 1;
        const along = ((t.x - eye[0]) * dx + (t.z - eye[2]) * dz) / (length * length);
        if (along <= 0 || along >= 1) return false;
        const side = Math.hypot(eye[0] + dx * along - t.x, eye[2] + dz * along - t.z);
        return side < t.reach && eye[1] + (at[1] - eye[1]) * along < t.top;
      });
      // Where the camera stands: near the player's place, as far from any tree as it can be (and not in the water).
      const clearing = (x0, z0) => {
        let best = null;
        for (let r = 0; r <= 20; r += 4) for (let a = 0; a < (r ? 12 : 1); a += 1) {
          const [x, z] = [x0 + Math.cos((a / 12) * Math.PI * 2) * r, z0 + Math.sin((a / 12) * Math.PI * 2) * r];
          if (view.terrain.heightAt(x, z) < (view.terrain.waterY ?? -Infinity)) continue;
          const room = Math.min(40, ...treesNear(x, z, 40).map((t) => Math.hypot(t.x - x, t.z - z) - t.reach));
          if (!best || room > best.room) best = { x, z, room };
        }
        return best;
      };
      view.director.update = (dt) => {
        const pose = original(dt);
        if (!eye) {
          const spot = clearing(pose.position[0], pose.position[2]) ?? { x: pose.position[0], z: pose.position[2] };
          eye = [spot.x, view.terrain.heightAt(spot.x, spot.z) + 1.7, spot.z];
        }
        if (view.trailerAway) return { position: [eye[0] + 400, eye[1] + 50, eye[2]], target: [eye[0] + 400, eye[1] + 50, eye[2] + 10] };
        if (view.trailerFlock === null || view.boids[view.trailerFlock]?.length !== 25) view.trailerFlock = view.boids.findIndex((birds) => birds.length === 25);
        if (view.trailerFlock < 0) view.trailerFlock = null;
        const birds = view.trailerFlock === null ? null : view.boids[view.trailerFlock];
        const at = birds ? middle(birds) : [eye[0], eye[1] + 10, eye[2] + 30];
        const k = look ? 1 - Math.exp(-dt / 1.4) : 1; // a slow pan, the way a person would turn to follow them
        look = look ? look.map((value, i) => value + (at[i] - value) * k) : at;
        if (view.camera.fov !== 42) { view.camera.fov = 42; view.camera.updateProjectionMatrix(); }
        return { position: [...eye], target: [...look] };
      };
      view.__trailerUpdate = original;
    });
    // Unfilmed: flocks hatched again until one is 25; then the clock runs on until a hunter is closing in on it while it
    // crosses the sky some way off, low enough to be seen across it.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
    let chase = null;
    for (let n = 0; n < 6000; n += 1) {
      const has = await page.evaluate(() => window.__parallangRoad.boids.some((birds) => birds.length === 25));
      if (!has) {
        await page.evaluate(() => { window.__parallangRoad.trailerAway = true; });
        await page.clock.runFor(100);
        await page.evaluate(() => { window.__parallangRoad.trailerAway = false; });
        await page.clock.runFor(100);
        continue;
      }
      await page.clock.runFor(250);
      chase = await page.evaluate(() => window.__parallangRoad.trailerChase());
      if (chase.flock !== null && !chase.hidden && chase.away > 20 && chase.away < 60 && chase.up > 0.25 && chase.up < 0.7 && chase.across > 0.4 && chase.gap > 12 && chase.gap < 35) break;
    }
    await page.clock.resume();
    console.log(`the chase: ${JSON.stringify(chase)}`);
    await record(page, 'boids', { seconds: 10, log: () => window.__parallangRoad.trailerChase() });
    await page.evaluate(() => { const view = window.__parallangRoad; view.director.update = view.__trailerUpdate; view.camera.fov = 60; view.camera.updateProjectionMatrix(); });
    await bare(page, false);
    if (ONLY?.every((shot) => shot === 'boids')) return;
  }

  // Golden hour from here on (the weather is the page's, shared by the road and the level).
  await page.evaluate((phase) => window.__parallangRoad.pinWeather({ phase, rain: 0, cloud: 0.2, wind: 0.15 }), GOLDEN);

  // 3. The last unit of A1, then Angkor Wat: the walk in to the first of the gate's five conversations.
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 60000 });
  for (const text of ['Non lo so.', 'Boh.']) await say(text);
  let onward = continueOn();
  await onward.waitFor({ state: 'attached', timeout: 60000 });
  check(/Enter Angkor Wat/.test(await onward.textContent()), 'the way on is into Angkor Wat');
  const textbox = page.getByRole('textbox', { name: 'Your response' });
  for (let part = 1; part <= 5; part += 1) {
    await onward.evaluate((button) => button.click());
    await textbox.waitFor({ timeout: 120000 });
    if (part === 1 && wanted('angkor')) {
      // A slow arc round what the camera holds at the Lion Terrace (the moat and the west front), rising a little.
      await bare(page, true);
      // The site's marker (its crystal, ring and shaft of light) is not in the shot (the owner: "just remove it").
      await page.evaluate(() => window.__parallangLevel.world.scene.traverse((object) => {
        if (object.isMesh && object.geometry?.type === 'CylinderGeometry' && object.geometry.parameters.height === 7) for (const part of object.parent.children) part.visible = false; // the group's own flag is the level's
      }));
      await page.evaluate(() => {
        const view = window.__parallangLevel;
        const original = view.director.update.bind(view.director);
        const held = original(0);
        const [p, t] = [held.position, held.target];
        const radius = Math.hypot(p[0] - t[0], p[2] - t[2]) * 1.35;
        const angle = Math.atan2(p[0] - t[0], p[2] - t[2]);
        let clock = 0;
        view.director.update = (dt) => {
          original(dt);
          clock += dt;
          const u = Math.min(1, clock / 8);
          const e = u * u * (3 - 2 * u);
          const a = angle - 0.1 + 0.75 * e;
          return { position: [t[0] + Math.sin(a) * radius, p[1] + 4 + 4 * e, t[2] + Math.cos(a) * radius], target: [t[0], t[1] + 3 + 1.5 * e, t[2]] };
        };
        view.__trailerUpdate = original;
      });
      await record(page, 'angkor', { seconds: 8 });
      if (ONLY?.every((shot) => shot === 'angkor')) return;
      await page.evaluate(() => { const view = window.__parallangLevel; view.director.update = view.__trailerUpdate; });
      await bare(page, false);
    }
    await say(fullAnswer(runtime, learnerId));
    onward = continueOn();
    await onward.waitFor({ state: 'attached', timeout: 60000 });
  }

  // 4. The stitching on the map, at 1.3 times its pace (the owner).
  await onward.evaluate((button) => button.click());
  await page.locator('.pull-event').waitFor({ timeout: 30000 });
  await page.evaluate(() => { window.__parallangPull.speed = 1.3; });
  await record(page, 'stitch', { until: () => window.__parallangPull?.phase === 'after', most: 60 });
  await record(page, 'stitch-after', { seconds: 1.5 });
  // The owner (2026-12-01): both languages are written at the same time. At full immersion the translation comes with
  // the line (learning-service.js, round 148), so Hub's line and its translation appear word by word together.
  await page.evaluate(() => window.__parallang.store.getState().setImmersion(1));
  await page.locator('.pull-event').getByRole('button', { name: 'Continue' }).evaluate((button) => button.click());

  // 5. The follower of the void comes up out of the hole and talks; its line and its translation appear together, in
  // matching colours.
  const greeted = () => Boolean(document.querySelector('main[aria-label="Conversation with Hub"] article.npc-message'));
  // The line and its translation alone: the unit's word help and the note on hints are not part of the shot.
  await page.addStyleTag({ content: '.word-actions, .protected-note { visibility: hidden !important; }' });
  await record(page, 'follower', { until: greeted, most: 40 });
  await record(page, 'follower-talks', { seconds: 7 });
});
