// Round 235: after an answer the correction box is brought to the top of the panel, and the character's reply is
// read aloud only once the player has scrolled the text to its bottom. Plays Portia's conversation in headless
// Chromium at phone size against the real server code with a scripted model (no model is called). The browser's
// speech synthesis is replaced by a recorder (headless Chromium has no voices): this checks when the page asks for
// the line to be said, not the sound.
//
//   npm run build -w client
//   node client/scripts/voice-gate-check.mjs [outDir]
import { LightProvider } from '../../server/test/helpers.js';
import { openGame } from './lib/play.mjs';

const game = await openGame({
  out: process.argv[2] ?? 'docs/rounds/235/shots',
  display: { voices: true, narrator: false },
  provider: () => new LightProvider([
    { meant: 'Good morning! My name is Luigione.', target: 'Buongiorno! Mi chiamo Luigione.', clean: false, objectives_met: ['greet', 'introduce'] },
    { meant: 'And you, what is your name?', target: 'E tu, come ti chiami?', clean: true, objectives_met: ['ask_back'] },
  ]),
});
await game.page.addInitScript(() => {
  const voice = (name, lang) => ({ name, lang, localService: true, default: false, voiceURI: name });
  const voices = [voice('Samantha', 'en-US'), voice('Alice', 'it-IT')];
  window.__said = [];
  const synth = {
    speaking: false, pending: false, paused: false,
    getVoices: () => voices,
    speak: (utterance) => { if (utterance.volume !== 0) window.__said.push(utterance.text); setTimeout(() => utterance.onend?.({}), 30); }, // a silent one primes iOS
    cancel: () => {}, pause: () => {}, resume: () => {},
    addEventListener: () => {}, removeEventListener: () => {},
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  window.SpeechSynthesisUtterance = function Utterance(text) { this.text = text; this.volume = 1; };
});
await game.run(async ({ page, check, shot, say }) => {
  await game.toPortia();
  await page.waitForTimeout(800);
  const said = () => page.evaluate(() => window.__said.slice());
  const opening = await said();
  check(opening.length >= 1, `the opening line is read at once (${JSON.stringify(opening)})`);
  await say('Good morning! Me chiamo Luigione.');
  await page.getByRole('region', { name: 'What you meant' }).waitFor({ timeout: 90000 });
  await page.waitForFunction(() => document.querySelectorAll('.npc-message').length >= 2, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const panel = await page.evaluate(() => {
    const scroll = document.querySelector('.sheet-scroll');
    return { below: scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight, offset: document.querySelector('.after-answer').getBoundingClientRect().top - scroll.getBoundingClientRect().top };
  });
  const reply = await page.evaluate(() => [...document.querySelectorAll('.npc-message')].at(-1).querySelector('[lang]')?.textContent ?? '');
  const waiting = await said();
  check(panel.offset < 80, `the correction box is at the top of the panel (${panel.offset.toFixed(0)} px down)`);
  check(panel.below > 12, `the text goes on below the view (${panel.below.toFixed(0)} px)`);
  check(waiting.length === opening.length, `the reply is not read while the correction is at the top (${waiting.length - opening.length} new lines said)`);
  await shot('01-correction-at-top-silent');
  // The player scrolls part of the way: still nothing.
  await page.evaluate(() => {
    const scroll = document.querySelector('.sheet-scroll');
    scroll.dispatchEvent(new Event('wheel'));
    scroll.scrollTop += Math.max(0, (scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight) / 2 - 20);
  });
  await page.waitForTimeout(400);
  check((await said()).length === opening.length, 'half-way down, the reply is not read yet');
  // Then to the bottom.
  await page.evaluate(() => {
    const scroll = document.querySelector('.sheet-scroll');
    scroll.dispatchEvent(new Event('wheel'));
    scroll.scrollTop = scroll.scrollHeight;
  });
  await page.waitForTimeout(600);
  const after = await said();
  check(after.length > opening.length, `at the bottom, the reply is read (${JSON.stringify(after.slice(opening.length))}; the reply reads ${JSON.stringify(reply.slice(0, 60))})`);
  await shot('02-bottom-read');
});
