// Round 234: Word Pop's sounds on a fake Web Audio context: what is made, how long, and nothing without a bus.
import { expect, test } from 'vitest';
import { POP_SOUNDS, createPopSounds } from '../popSounds.js';

function fakeContext() {
  const made = [];
  const param = () => { const calls = []; return { calls, value: 0, setValueAtTime: (v, t) => calls.push(['set', v, t]), exponentialRampToValueAtTime: (v, t) => calls.push(['exp', v, t]), linearRampToValueAtTime: (v, t) => calls.push(['lin', v, t]), setTargetAtTime: (v, t, c) => calls.push(['target', v, t, c]) }; };
  const node = (kind, extra = {}) => { const n = { kind, connect: () => {}, ...extra }; made.push(n); return n; };
  const context = {
    currentTime: 10, sampleRate: 8000, made,
    createBuffer: (channels, length) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => node('noise', { start(at = context.currentTime) { this.at = at; }, stop(at) { this.until = at; } }),
    createBiquadFilter: () => node('filter', { Q: param(), frequency: param() }),
    createGain: () => node('gain', { gain: param() }),
    createOscillator: () => node('osc', { frequency: param(), start(at) { this.at = at; }, stop(at) { this.until = at; } }),
  };
  return context;
}

test('a pop is short (the word said after it is clear); a bank shot adds two chimes high above the voice', () => {
  const context = fakeContext();
  const sounds = createPopSounds(() => ({ context, effects: {} }));
  expect(sounds.popped()).toBe(true);
  const tones = context.made.filter((n) => n.kind === 'osc');
  expect(tones).toHaveLength(1);
  expect(tones[0].until - tones[0].at).toBeLessThan(0.15);
  expect(POP_SOUNDS.sayAfter).toBeGreaterThanOrEqual(POP_SOUNDS.popped.lasts * 1000);
  sounds.popped({ bank: true });
  const chimes = context.made.filter((n) => n.kind === 'osc').slice(1).filter((n) => n.frequency.calls[0][1] > 2000);
  expect(chimes).toHaveLength(2);
});

test('a rebound is a tock as loud as the box was fast, and nothing for a box barely moving; a throw whooshes', () => {
  const context = fakeContext();
  const sounds = createPopSounds(() => ({ context, effects: {} }));
  expect(sounds.rebound(20)).toBe(false);
  expect(sounds.rebound(1400)).toBe(true);
  const loud = context.made.find((n) => n.kind === 'gain').gain.calls.find((call) => call[0] === 'exp')[1];
  const quiet = createPopSounds(() => ({ context: fakeContext(), effects: {} }));
  expect(loud).toBeCloseTo(POP_SOUNDS.rebound.gain, 5);
  expect(quiet.rebound(200)).toBe(true);
  expect(sounds.thrown(1000)).toBe(true);
  expect(sounds.thrown(10)).toBe(false);
});

test('the slide hisses with the fastest box and stops; with no audio playing nothing is made and nothing breaks', () => {
  const context = fakeContext();
  const sounds = createPopSounds(() => ({ context, effects: {} }));
  sounds.slide(0);
  expect(context.made).toHaveLength(0); // silent: no hiss is begun
  sounds.slide(1);
  const hiss = context.made.find((n) => n.kind === 'noise');
  expect(hiss.at).toBeDefined();
  sounds.stop();
  expect(hiss.until).toBeGreaterThan(context.currentTime);
  const none = createPopSounds(() => null);
  expect(none.popped({ bank: true })).toBe(false);
  expect(() => { none.slide(1); none.rebound(900); none.thrown(900); none.stop(); }).not.toThrow();
});
