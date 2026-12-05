// The portfolio trailer's last footage, from round 255 (the branch claude/hollow-descent): the stitching from A2 to B1 is passed over,
// the follower Vessel comes up and says its part, its last line is translated in matching colours, it says "Seguimi"
// and goes down its hole, and the camera follows it into the dark. Recorded frame by frame on a stopped page clock, as
// trailer/capture.mjs records the rest (that script is on the claude/portfolio-trailer branch).
//
//   npm run build -w client
//   NODE_PATH=<a folder with playwright> node client/scripts/trailer/descent.mjs <out> [--fps 15]
//
// The game is played in Spanish, the language English speakers learn most (the owner asked for it). Vessel's lines are
// round 255's live playtest (docs/rounds/255/talk/4-vessel-it-2.txt, Italian, by the model) put into Spanish for the
// trailer, all in Spanish (the owner); the second is only the part the owner chose. The game adds
// "Sígueme." itself (the pack's follower_lines). The rest is the scripted grader's.
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { RoadProvider, fullAnswer } from '../../../server/test/road-helpers.js';
import { openGame } from '../lib/play.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : fallback; };
const OUT = resolve(args[0]);
const FPS = Number(flag('fps', 15));
const VIEW = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 };
const PLAYER = '¡Es demasiado caro! Pero quiero ver lo que hay abajo.';
const LINES = [
  {
    narrative: 'Under the grey cielo, a black figure in a cap like a seta stands by an agujero, holding a cuenco vacío and a registro.',
    native: 'Buenas tardes. La oscuridad baja otra vez, y hace sitio. Aquí en el registro está tu nombre, pero la línea de después está vacía, y nos gusta así. ¿Qué número escribo para tu edad?',
    translation: 'Good afternoon. The dark goes down again, and it makes room. Here in the register is your name, but the line after it is empty, and we like it that way. What number do I write for your age?',
  },
  {
    // The owner: this line is only the part about wanting to see what is below, and "follow me" (which the game adds).
    narrative: 'Vessel shuts the libro and tucks the bowl under one brazo. The borde of the hole is más cerca, and you have not moved.',
    native: 'Dijiste que quieres ver lo que hay abajo. Hay más que oscuridad, pero es mejor verlo que decirlo.',
    translation: 'You said that you want to see what is below. There is more than dark, but it is better seen than said.',
  },
];

class TrailerProvider extends RoadProvider {
  narrate(messages) {
    const reply = super.narrate(messages);
    const name = /Speak as (Hub|Valley|Root|Vessel|Still),/.exec(messages[0].content)?.[1];
    if (!name || !reply.dialogue) return reply;
    this.turn = (this.turn ?? -1) + 1;
    const line = LINES[Math.min(this.turn, LINES.length - 1)];
    console.log(`the follower (${name}) says line ${this.turn + 1}`);
    return { ...reply, narrative: line.narrative, footnote: null, dialogue: { ...reply.dialogue, speaker: name, native: line.native, translation: line.translation } };
  }
}

const game = await openGame({
  language: 'es', device: VIEW, out: OUT, provider: (content) => new TrailerProvider(content), display: { strict: true }, delays: { '/api/encounter/dialogue': 1200 }, serviceOptions: { seedSource: () => 4242, exchangeLimit: 3 },
  launch: { channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal', '--hide-scrollbars'] },
});
// "ok" and the player's filmed line meet every objective (the scripted grader), as in descent-play.mjs.
const submit = game.runtime.service.submitDialogue.bind(game.runtime.service);
game.runtime.service.submitDialogue = async (learnerId, request) => {
  const said = request?.message?.trim();
  return submit(learnerId, said === 'ok' || said === PLAYER ? { ...request, message: fullAnswer(game.runtime, learnerId) } : request);
};

async function record(page, shot, { seconds = 5, until = null, most = 60 } = {}) {
  const dir = join(OUT, shot);
  await mkdir(dir, { recursive: true });
  // Stopped a moment ahead of the page's clock (again, should the page's clock have passed it meanwhile).
  for (let tries = 0; ; tries += 1) {
    try { await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 80); break; } catch (error) { if (tries > 5) throw error; }
  }
  const frames = Math.round((until ? most : seconds) * FPS);
  let made = 0;
  for (; made < frames; made += 1) {
    const ms = Math.round(((made + 1) * 1000) / FPS) - Math.round((made * 1000) / FPS);
    await page.clock.runFor(ms);
    await page.screenshot({ path: join(dir, `${String(made).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 93 });
    if (until && await page.evaluate(until)) { made += 1; break; }
  }
  await page.clock.resume();
  console.log(`${shot}: ${made} frames (${(made / FPS).toFixed(1)} s)`);
}

await game.run(async ({ page, check }) => {
  await page.clock.install();
  // The shaft lasts until the Hollow is built (roadView.js, DESCENT.shaft): its code is held back here, so the camera
  // stays in the dark with the spores long enough for the title to come up over them (the owner asked for that).
  await page.route(/\/assets\/hollow-[^/]+\.js$/, async (route) => { await new Promise((done) => setTimeout(done, 300000)); await route.fallback().catch(() => {}); });
  await page.addInitScript(() => localStorage.setItem('parallang.hollowSpreadPick', '2.5'));
  await game.toRoad();
  await page.evaluate(() => window.__parallangRoad.pinWeather({ phase: 0.5, rain: 0, cloud: 0.2, wind: 0.15 }));
  const store = (code) => page.evaluate(`(async () => { const s = () => window.__parallang.store.getState(); ${code} })()`);
  await store("await s().startJourney(); s().onRoadArrived();");
  await store("await s().devJump({ unitId: 'work', gate: true });");
  await store("await s().roadTravel(s().road.rails); s().onRoadArrived();");
  await page.getByRole('textbox', { name: 'Your response' }).waitFor({ timeout: 120000 });
  await store("await s().sendMessage('ok');");
  await page.waitForFunction(() => Boolean(window.__parallang.store.getState().road?.event), null, { timeout: 60000 });
  await store("await s().playRoadEvent(); await s().endRoadEvent();");
  // The follower comes up (five seconds of the hole, then the rise) and greets.
  await page.locator('main[aria-label^="Conversation with"] article.npc-message').first().waitFor({ timeout: 120000 });
  const name = await page.locator('main[aria-label^="Conversation with"]').getAttribute('aria-label');
  check(/Vessel|Conversation with/.test(name), `the follower is up: ${name}`);
  await page.waitForTimeout(1500);
  await game.say(PLAYER);
  await record(page, 'vessel-reply', { until: () => document.querySelectorAll('main[aria-label^="Conversation with"] article.npc-message').length >= 2, most: 40 });
  await record(page, 'vessel-said', { seconds: 2 });
  // The line that ends the meeting comes translated; any line still asking for it is translated by a tap.
  const translate = page.getByRole('button', { name: 'Translate sentence' });
  if (await translate.count()) await translate.last().evaluate((button) => button.click());
  // Translated; then the descent starts by itself, and the camera goes down into the dark of the shaft.
  await record(page, 'vessel-translated', { until: () => Boolean(window.__parallangRoad?.below), most: 40 });
  await record(page, 'descent', { until: () => { const below = window.__parallangRoad?.below; return below?.stage === 'shaft' && below.t > 2.5; }, most: 40 });
  check(await page.evaluate(() => window.__parallangRoad.below?.stage) === 'shaft', 'the camera is in the black shaft');
  // The spores go on falling past: the title is laid over these (assemble.sh).
  await record(page, 'shaft', { seconds: 9 });
  check(await page.evaluate(() => window.__parallangRoad.below?.stage) === 'shaft', 'still in the shaft when the title is up');
});
