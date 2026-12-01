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

await game.run(async ({ page, tap, say, runtime, check }) => {
  await page.clock.install();
  await game.toRoad();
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

  // 2. Sunset, from the ground: a flock crosses the sky with a hunter after it (the hunters of round 248).
  if (wanted('boids')) {
    await page.evaluate((phase) => window.__parallangRoad.pinWeather({ phase, rain: 0, cloud: 0.25, wind: 0.2 }), SUNSET);
    await bare(page, true);
    await page.waitForTimeout(1500);
    // The camera is the trailer's: it stands where the player stands, at eye height, and looks up at a chase: a hunter
    // that is chasing and the flock nearest it (between them, nearer the flock), or, with no chase, the nearest
    // flock. It does not move, so the flocks keep to it (boids.js picks their goals round the camera).
    await page.evaluate(() => {
      const view = window.__parallangRoad;
      const original = view.director.update.bind(view.director);
      const middle = (birds) => [0, 1, 2].map((k) => birds.reduce((sum, bird) => sum + bird.p[k], 0) / birds.length);
      let eye = null;
      let look = null;
      view.trailerChase = () => {
        const flocks = view.boids.map(middle);
        const away = (p) => Math.hypot(p[0] - eye[0], p[2] - eye[2]);
        const hunter = view.hunters.filter((h) => h.mode === 'chase').sort((x, y) => away(x.p) - away(y.p))[0] ?? null;
        const near = (p) => flocks.slice().sort((x, y) => Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2]) - Math.hypot(y[0] - p[0], y[1] - p[1], y[2] - p[2]))[0];
        const flock = near(hunter ? hunter.p : eye);
        const gap = hunter ? Math.hypot(...[0, 1, 2].map((k) => hunter.p[k] - flock[k])) : Infinity;
        const at = hunter && gap < 30 ? [0, 1, 2].map((k) => flock[k] * 0.65 + hunter.p[k] * 0.35) : flock;
        return { at, hunter: Boolean(hunter), gap, away: away(at), up: Math.atan2(at[1] - eye[1], away(at)) };
      };
      view.director.update = (dt) => {
        const pose = original(dt);
        eye ??= [pose.position[0], view.terrain.heightAt(pose.position[0], pose.position[2]) + 1.7, pose.position[2]];
        const { at } = view.trailerChase();
        // A longer lens than the game's (60 degrees), so the birds and their hunter are large against the sky.
        if (view.camera.fov !== 36) { view.camera.fov = 36; view.camera.updateProjectionMatrix(); }
        const k = look ? 1 - Math.exp(-dt / 0.7) : 1;
        look = look ? look.map((value, i) => value + (at[i] - value) * k) : at;
        return { position: [...eye], target: [...look] };
      };
      view.__trailerUpdate = original;
    });
    // Unfilmed: the clock runs on until a hunter is chasing a flock close by, high over the camera.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
    let chase = null;
    for (let n = 0; n < 2400; n += 1) {
      await page.clock.runFor(250);
      chase = await page.evaluate(() => window.__parallangRoad.trailerChase());
      // A hunter on its way in (the owner: the shot starts just before it reaches the flock; assemble.sh cuts there).
      if (chase.hunter && chase.gap > 14 && chase.gap < 30 && chase.away < 26 && chase.away > 6 && chase.up > 0.75) break;
    }
    await page.clock.resume();
    console.log(`the chase: ${JSON.stringify(chase)}`);
    await record(page, 'boids', { seconds: 10, log: () => window.__parallangRoad.trailerChase().gap });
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
  await page.locator('.pull-event').getByRole('button', { name: 'Continue' }).evaluate((button) => button.click());

  // 5. The follower of the void comes up out of the hole and talks; its line is translated, in matching colours.
  const greeted = () => Boolean(document.querySelector('main[aria-label="Conversation with Hub"] article.npc-message'));
  // The line and its translation alone: the unit's word help and the note on hints are not part of the shot.
  await page.addStyleTag({ content: '.word-actions, .protected-note { visibility: hidden !important; }' });
  await record(page, 'follower', { until: greeted, most: 40 });
  await record(page, 'follower-talks', { seconds: 2.5 });
  const translate = page.getByRole('button', { name: 'Translate sentence' }).first();
  await translate.waitFor({ timeout: 30000 });
  await translate.evaluate((button) => button.click());
  await record(page, 'follower-translated', { seconds: 5 });
});
