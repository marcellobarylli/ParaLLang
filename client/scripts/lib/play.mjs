// Round 154: what the headless checks of rounds 154 on share. Opens the built client in headless Chromium
// (Playwright, software WebGL) against the real server code with a scripted provider: no model is called.
//
//   const game = await openGame({ provider: (content) => new SomeProvider(content), out: 'docs/rounds/NNN/shots' });
//   await game.page...; game.check(ok, 'what was checked'); await game.shot('01-name'); await game.done();
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { loadGameContent } from '../../../server/src/content-loader.js';
import { createRuntime } from '../../../server/test/helpers.js';

// Playwright is not a dependency of the repo: it is taken from wherever Node finds it (NODE_PATH, a global install).
const { chromium } = createRequire(import.meta.url)('playwright');

export const ROOT = resolve(import.meta.dirname, '..', '..', '..');
const DIST = process.env.PARALLANG_DIST ?? join(ROOT, 'client', 'dist'); // another build, for checks run beside others
const ORIGIN = 'https://parallang.test';
const BASE_PATH = '/ParaLLang/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
export const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

// Round 228: `delays` holds an API path's answer back for that many milliseconds, as a model's would be; `arrived`
// counts the answers each such path has had.
// 2026-12-10: `told` lists the cards shown once (intros.js) that count as read, so they do not cover the conversation:
// the rules of answering and of the duel, and the class games'. A check about them passes [].
export const TOLD = Object.freeze(['answer_rules', 'duel_rules', 'slash_wait', 'throw_wait']);
export async function openGame({ provider, out, language = 'it', display = {}, device = PHONE, serviceOptions = {}, appOptions = {}, settings = null, before = null, welcomed = true, delays = {}, launch = null, told = TOLD }) {
  const problems = [];
  const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) problems.push(text); };
  const content = loadGameContent({ language });
  // 2026-12-06: `appOptions` for the server (the public demo's), `settings` in place of the page's server settings.
  const runtime = await createRuntime({ language, content, provider: provider(content), serviceOptions, appOptions });
  // `before(runtime, content)` may play on the server first; a learner id it returns is the browser's learner.
  const learnerId = before ? await before(runtime, content) : null;
  const outDir = resolve(ROOT, out);
  await mkdir(outDir, { recursive: true });
  // 2026-12-06: CHROME=1 runs a check in the installed Chrome on the Mac's GPU, with no browser of Playwright's own.
  // The portfolio trailer: `launch` replaces the launch options (the trailer runs the installed Chrome on the Mac's GPU).
  const browser = await chromium.launch(launch ?? (process.env.CHROME ? { channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] } : null) ?? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ ...device, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  const sent = []; // every POST body, with its path
  const arrived = {};
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== ORIGIN) return route.fulfill({ status: 503, body: '' });
    if (url.pathname.startsWith('/api/')) {
      if (request.method() === 'POST') sent.push({ path: url.pathname, body: JSON.parse(request.postData() ?? '{}') });
      const answer = await fetch(`${runtime.baseUrl}${url.pathname}${url.search}`, { method: request.method(), headers: request.headers(), body: request.postData() ?? undefined });
      if (delays[url.pathname]) { await new Promise((done) => setTimeout(done, delays[url.pathname])); arrived[url.pathname] = (arrived[url.pathname] ?? 0) + 1; }
      return route.fulfill({ status: answer.status, contentType: answer.headers.get('content-type') ?? 'application/json', body: await answer.text() });
    }
    const file = url.pathname.slice(BASE_PATH.length) || 'index.html';
    try { return route.fulfill({ status: 200, contentType: TYPES[extname(file)] ?? 'application/octet-stream', body: await readFile(join(DIST, file)) }); } catch { return route.fulfill({ status: 404, body: '' }); }
  });
  // The server's address and token; no music and no voices unless the check asks for them. Round 215: nor the
  // breathing while a reply is awaited (round 214), whose first card would cover the conversation.
  // Round 180: the opening message counts as read, unless the check is about it (`welcomed: false`).
  await page.addInitScript(([settings, shown, learner, welcomed, cards]) => {
    localStorage.setItem('parallang.settings', settings);
    if (cards.length && !localStorage.getItem('parallang.introsTold')) localStorage.setItem('parallang.introsTold', JSON.stringify(cards));
    if (welcomed && !localStorage.getItem('parallang.welcomed')) localStorage.setItem('parallang.welcomed', '1');
    if (!localStorage.getItem('parallang.display')) localStorage.setItem('parallang.display', shown);
    if (learner && !localStorage.getItem('parallang.learnerId')) localStorage.setItem('parallang.learnerId', learner);
  }, [JSON.stringify(settings ?? { serverUrl: ORIGIN, token: runtime.token }), JSON.stringify({ music: false, voices: false, breathing: false, ...display }), learnerId, welcomed, told]);
  const tap = (locator, options) => (device.hasTouch ? locator.tap(options) : locator.click(options));
  const game = {
    page, runtime, content, sent, arrived, check, problems, tap,
    dialogues: () => sent.filter((entry) => entry.path === '/api/encounter/dialogue').map((entry) => entry.body),
    shot: (name) => page.screenshot({ path: join(outDir, `${name}.jpg`), type: 'jpeg', quality: 82 }),
    open: () => page.goto(`${ORIGIN}${BASE_PATH}`),
    // From the title to the first conversation of Ta Prohm (Portia).
    async toPortia() {
      await game.open();
      // Round 175: the title is the road's; the other places are in its menu.
      await tap(page.getByRole('button', { name: /^Menu/ }), { timeout: 60000 });
      await tap(page.getByRole('button', { name: /^Other places/ }));
      await tap(page.getByRole('button', { name: 'Enter Ta Prohm' }));
      await tap(page.getByRole('button', { name: 'Start', exact: true }));
      await page.getByLabel('Conversation with Portia').waitFor({ timeout: 60000 });
    },
    // From the title to the first site of the road.
    async toRoad() {
      await game.open();
      // Round 216: a new game's title asks the learner's level first, and the journey's button waits for the answer.
      // Round 246: answered here ("comfortable": every line in the language, as the checks before round 216 had it).
      const start = page.getByRole('button', { name: 'Journathan Returns' });
      await start.waitFor({ timeout: 60000 });
      await page.waitForSelector('.title-level:not([disabled]) input, .title-start:not([disabled])', { timeout: 60000 });
      if (await start.isDisabled()) await tap(page.locator('.title-level label').last());
      await tap(start, { timeout: 60000 }); // round 175
      await page.getByRole('button', { name: /^Talk to / }).waitFor({ timeout: 60000 });
    },
    // Brings a thing in the conversation's text into view as the player's own scrolling would (the sheet puts any
    // other scroll back, round 140).
    async reveal(locator) {
      await locator.evaluate((element) => {
        const scroll = element.closest('.sheet-scroll');
        scroll?.dispatchEvent(new Event('wheel'));
        if (scroll) scroll.scrollTop += element.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 48;
        scroll?.dispatchEvent(new Event('scroll'));
      });
      await page.waitForTimeout(150);
    },
    async say(text) {
      // 2026-12-12 (the owner): the box the player writes in shows only once the objective box has been in view.
      if (await page.locator('.input-bar.waiting').count()) await game.reveal(page.locator('section.objective-card'));
      await page.getByRole('textbox', { name: 'Your response' }).fill(text);
      await tap(page.getByRole('button', { name: 'Send' }));
    },
    // Runs the check's steps; whatever happens, the browser and the server are closed and the result is the exit code.
    async run(steps) {
      try { await steps(game); }
      catch (error) {
        problems.push(`the check stopped: ${error.message}`);
        console.error(error);
        await game.shot('x-stopped').catch(() => {});
      } finally {
        await browser.close();
        await runtime.close();
      }
      for (const problem of problems) console.error('problem:', problem);
      console.log(problems.length ? `${problems.length} problem(s)` : '0 problems');
      process.exit(problems.length ? 1 : 0);
    },
  };
  return game;
}
