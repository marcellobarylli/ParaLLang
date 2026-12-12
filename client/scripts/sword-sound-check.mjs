// 2026-12-12 (the owner: "the ding sounds get a bit annoying"): blades meeting are recordings, six CC0 clashes in
// public/sfx/sword/. The built client in headless Chromium at phone size, with the music on: the recordings are fetched
// from the site and decoded when the ambience starts, and a parried blow plays one of them (a buffer of under a
// second, not a synthesized ring). The audio calls are recorded in the page.
//
//   npm run build -w client
//   node client/scripts/sword-sound-check.mjs [outDir]
import { RoadProvider } from '../../server/test/road-helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({ out: process.argv[2] ?? 'docs/shots/sword-sound', provider: (content) => new RoadProvider(content), serviceOptions: { seedSource: () => 4242 }, display: { music: true } });
await game.page.addInitScript(() => {
  const log = { decoded: [], started: [], oscillators: [] };
  window.__audioLog = log;
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (...args) {
    const promise = decode.apply(this, args);
    promise.then((buffer) => log.decoded.push(+buffer.duration.toFixed(3)), () => log.decoded.push('failed'));
    return promise;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    log.started.push({ at: performance.now(), duration: this.buffer ? +this.buffer.duration.toFixed(3) : null, loop: this.loop, rate: +this.playbackRate.value.toFixed(3) });
    return start.apply(this, args);
  };
  const oscillator = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    log.oscillators.push({ at: performance.now(), type: this.type, frequency: Math.round(this.frequency.value) });
    return oscillator.apply(this, args);
  };
});
const fetched = [];
game.page.on('response', (response) => { if (/sfx\/sword\//.test(response.url())) fetched.push(`${response.status()} ${response.url().split('/').slice(-1)[0]}`); });

await game.run(async ({ page, check, tap, say }) => {
  // With the music on, the title waits for a tap before it shows the journey (title music); then as toRoad.
  await game.open();
  const gate = page.getByRole('button', { name: 'Tap to begin' });
  await gate.waitFor({ timeout: 60000 }).then(() => tap(gate)).catch(() => {});
  const start = page.getByRole('button', { name: 'Journathan Returns' });
  await start.waitFor({ timeout: 60000 });
  await page.waitForSelector('.title-level:not([disabled]) input, .title-start:not([disabled])', { timeout: 60000 });
  if (await start.isDisabled()) await tap(page.locator('.title-level label').last());
  await tap(start, { timeout: 60000 });
  await page.getByRole('button', { name: /^Talk to / }).waitFor({ timeout: 60000 });
  await tap(page.getByRole('button', { name: /^Talk to / }));
  await page.locator('.dialogue-panel article.npc-message').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => window.__audioLog.decoded.length >= 6, null, { timeout: 20000 }).catch(() => {});
  const log = () => page.evaluate(() => window.__audioLog);
  console.log('fetched:', fetched.join(', '));
  console.log('decoded:', JSON.stringify((await log()).decoded));
  check(fetched.filter((line) => line.startsWith('200 ')).length === 6, 'the six recordings are fetched from the site');
  check((await log()).decoded.filter((d) => typeof d === 'number' && d > 0.3 && d < 1).length >= 6, 'and decoded, each under a second');
  const mark = await page.evaluate(() => performance.now());
  await say('I am fine, how are you');
  await page.locator('.turn-results').waitFor({ timeout: 60000 });
  await page.waitForFunction(() => window.__parallangRoad.duel.exchange, null, { timeout: 5000, polling: 16 });
  const exchange = await page.evaluate(() => window.__parallangRoad.duel.exchange);
  await page.waitForTimeout(3000);
  const after = await log();
  const clashes = after.started.filter((s) => s.at > mark && !s.loop && s.duration > 0.3 && s.duration < 1);
  // A synthesized ring is three or more sines started together (a thud is one sine, set by automation).
  const sines = after.oscillators.filter((o) => o.at > mark && o.type === 'sine');
  const rings = sines.filter((o) => sines.filter((other) => Math.abs(other.at - o.at) < 5).length >= 3);
  console.log('exchange:', JSON.stringify(exchange));
  console.log('recordings started:', JSON.stringify(clashes));
  console.log('sines started:', sines.length, '| in rings:', rings.length);
  check(exchange.deflected === true, 'the blow is parried');
  check(clashes.length >= 1 && clashes.every((c) => c.rate >= 0.92 && c.rate <= 1.08), 'the parry plays a recording, at a rate near its own');
  check(rings.length === 0, 'and no synthesized ring');
});
