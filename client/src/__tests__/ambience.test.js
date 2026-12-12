// @vitest-environment node
// Round 127: ambient music made with the Web Audio API. The chords are a table of this game's own; the music is
// slow, quiet, never repeats, and gives way to speech.
import { describe, expect, test } from 'vitest';
import { AMBIENCE, CHORDS, RANGE, SCALE, createAmbience, nextChord, noteFrequency } from '../ambience.js';

describe('the chords', () => {
  test('every voicing is four notes of D flat major, low to high, inside the range, with no leading note in the bass', () => {
    expect(CHORDS).toHaveLength(8);
    for (const chord of CHORDS) {
      expect(chord.notes, chord.name).toHaveLength(4);
      expect([...chord.notes].sort((a, b) => a - b)).toEqual(chord.notes);
      for (const note of chord.notes) {
        expect(SCALE, `${chord.name} ${note}`).toContain(note % 12);
        expect(note).toBeGreaterThanOrEqual(RANGE.low);
        expect(note).toBeLessThanOrEqual(RANGE.high);
      }
      expect(chord.notes[0] % 12).not.toBe(0); // C is the scale's leading note
    }
    expect(new Set(CHORDS.map((chord) => chord.notes.join())).size).toBe(8);
  });

  test('every chord has neighbours, none is its own, and a long walk visits them all without standing still', () => {
    CHORDS.forEach((chord, index) => {
      expect(chord.next.length).toBeGreaterThanOrEqual(2);
      expect(chord.next).not.toContain(index);
      for (const to of chord.next) expect(CHORDS[to]).toBeTruthy();
    });
    let seed = 7;
    const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const seen = new Set();
    let current = 0;
    for (let i = 0; i < 400; i++) {
      const next = nextChord(current, random);
      expect(next).not.toBe(current);
      seen.add(next);
      current = next;
    }
    expect(seen.size).toBe(8);
    expect(nextChord(0, () => 0)).toBe(CHORDS[0].next[0]);
    expect(nextChord(0, () => 0.9999)).toBe(CHORDS[0].next.at(-1));
    expect(nextChord(99)).toBe(0);
  });

  test('the notes are in tune', () => {
    expect(noteFrequency(69)).toBe(440);
    expect(noteFrequency(57)).toBeCloseTo(220, 9);
    expect(noteFrequency(61)).toBeCloseTo(277.18, 2); // D flat 4
  });

  test('nothing in the music is fast or loud', () => {
    expect(AMBIENCE.attack).toBeGreaterThanOrEqual(4);
    expect(AMBIENCE.release).toBeGreaterThanOrEqual(AMBIENCE.attack);
    expect(AMBIENCE.period).toBeGreaterThan(AMBIENCE.attack);
    expect(AMBIENCE.levels.full).toBeLessThanOrEqual(0.14);
    expect(AMBIENCE.levels.duck).toBeLessThan(AMBIENCE.levels.full / 2);
    expect(AMBIENCE.levels.mute).toBe(0);
  });
});

// A recorder in place of the Web Audio API, with a clock the test moves.
function fakeAudio({ hidden = false } = {}) {
  const scope = { contexts: [], timers: [], document: { hidden, listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; }, removeEventListener(name) { delete this.listeners[name]; } } };
  const param = (value = 0) => ({ value, events: [], setValueAtTime(v, t) { this.events.push(['set', v, t]); }, linearRampToValueAtTime(v, t) { this.events.push(['ramp', v, t]); }, setTargetAtTime(v, t, tau) { this.events.push(['target', v, t, tau]); }, cancelScheduledValues(t) { this.events.push(['cancel', t]); } });
  const node = (kind, extra = {}) => ({ kind, to: [], connect(target) { this.to.push(target); }, ...extra });
  scope.AudioContext = function AudioContext() {
    scope.contexts.push(this);
    Object.assign(this, {
      currentTime: 0, sampleRate: 1000, state: 'running', destination: node('destination'), made: [], closed: false, resumed: 0, suspended: 0,
      resume() { this.resumed += 1; }, suspend() { this.suspended += 1; }, close() { this.closed = true; },
      createGain() { const n = node('gain', { gain: param(1) }); this.made.push(n); return n; },
      createOscillator() { const n = node('oscillator', { type: 'sine', frequency: param(440), detune: param(0), started: null, stopped: null, start(t = 0) { this.started = t; }, stop(t) { this.stopped = t; } }); this.made.push(n); return n; },
      createBiquadFilter() { const n = node('filter', { type: '', frequency: param(350) }); this.made.push(n); return n; },
      createConvolver() { const n = node('convolver', { buffer: null }); this.made.push(n); return n; },
      createBuffer(channels, length, rate) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { channels, length, rate, getChannelData: (c) => data[c] }; },
    });
  };
  scope.setTimeout = (fn, ms) => { scope.timers.push({ fn, ms, cancelled: false }); return scope.timers.length - 1; };
  scope.clearTimeout = (id) => { if (scope.timers[id]) scope.timers[id].cancelled = true; };
  // Runs the newest timer that is still armed, `seconds` later on the audio clock.
  scope.fire = (seconds) => { const timer = scope.timers.findLast((t) => !t.cancelled && !t.fired); timer.fired = true; scope.contexts.at(-1).currentTime += seconds; timer.fn(); };
  return scope;
}
const voices = (context) => context.made.filter((n) => n.kind === 'oscillator' && n.type === 'triangle');
// Round 172: out (the master volume) → speakers; the music's level node → music volume → out; effects → out.
const out = (context) => context.made.find((n) => n.kind === 'gain' && n.to.includes(context.destination));
const buses = (context) => context.made.filter((n) => n.kind === 'gain' && n.to.includes(out(context)));
const master = (context) => context.made.find((n) => n.kind === 'gain' && n.to.includes(buses(context)[0]));
const effectsBus = (context) => buses(context)[1];

describe('the ambience', () => {
  test('nothing is made before the start; a start builds the chain, fades in quietly and plays the first chord', () => {
    const scope = fakeAudio();
    const ambience = createAmbience({ scope, random: () => 0 });
    expect(ambience.supported).toBe(true);
    expect(ambience.running).toBe(false);
    expect(scope.contexts).toHaveLength(0);
    expect(ambience.start()).toBe(true);
    expect(ambience.start()).toBe(false); // once
    expect(scope.contexts).toHaveLength(1);
    const context = scope.contexts[0];
    expect(context.resumed).toBe(1);
    expect(master(context).gain.events).toEqual([['set', 0, 0], ['ramp', AMBIENCE.levels.full, AMBIENCE.fadeIn]]);
    const filter = context.made.find((n) => n.kind === 'filter');
    expect([filter.type, filter.frequency.value]).toEqual(['lowpass', AMBIENCE.cutoff]);
    const reverb = context.made.find((n) => n.kind === 'convolver');
    expect(reverb.buffer.length).toBe(AMBIENCE.reverb * 1000);
    const tail = reverb.buffer.getChannelData(0);
    expect(Math.abs(tail[tail.length - 1])).toBeLessThan(1e-6); // the noise has died away
    // The first chord: each of its four notes on two oscillators a few cents apart, into the filter.
    expect(ambience.chord).toBe(0);
    const sounding = voices(context);
    expect(sounding).toHaveLength(8);
    expect([...new Set(sounding.map((o) => o.frequency.value))]).toEqual(CHORDS[0].notes.map(noteFrequency));
    expect([...new Set(sounding.map((o) => o.detune.value))].sort((a, b) => a - b)).toEqual([-AMBIENCE.detune, AMBIENCE.detune]);
    for (const oscillator of sounding) {
      const gain = oscillator.to[0];
      expect(gain.to).toEqual([filter]);
      expect(gain.gain.events).toEqual([['set', 0, 0], ['ramp', AMBIENCE.voice, AMBIENCE.attack], ['set', AMBIENCE.voice, AMBIENCE.period], ['ramp', 0, AMBIENCE.period + AMBIENCE.release]]);
      expect(oscillator.started).toBe(0);
      expect(oscillator.stopped).toBe(AMBIENCE.period + AMBIENCE.release + 0.5); // gone once its fade is over
    }
  });

  test('a new chord follows each period, a neighbour of the last, fading in while the last fades out', () => {
    const scope = fakeAudio();
    let pick = 0.99;
    const ambience = createAmbience({ scope, random: () => pick });
    ambience.start();
    const context = scope.contexts[0];
    expect(scope.timers.at(-1).ms).toBe(AMBIENCE.period * 1000);
    scope.fire(AMBIENCE.period);
    expect(ambience.chord).toBe(CHORDS[0].next.at(-1));
    const second = voices(context).slice(8);
    expect(second).toHaveLength(8);
    expect(second[0].started).toBe(AMBIENCE.period);
    expect(second[0].to[0].gain.events[1]).toEqual(['ramp', AMBIENCE.voice, AMBIENCE.period + AMBIENCE.attack]);
    pick = 0;
    scope.fire(AMBIENCE.period);
    expect(ambience.chord).toBe(CHORDS[CHORDS[0].next.at(-1)].next[0]);
    expect(voices(context)).toHaveLength(24);
  });

  test('speech lowers it and the microphone silences it, and it comes back slowly', () => {
    const scope = fakeAudio();
    const ambience = createAmbience({ scope });
    ambience.setLevel('duck'); // before the start: it starts ducked
    ambience.start();
    const gain = master(scope.contexts[0]).gain;
    expect(gain.events.at(-1)).toEqual(['ramp', AMBIENCE.levels.duck, AMBIENCE.fadeIn]);
    ambience.setLevel('mute');
    expect(gain.events.at(-1)).toEqual(['target', 0, 0, 0.15]);
    ambience.setLevel('mute');
    ambience.setLevel('louder');
    expect(gain.events.filter(([kind]) => kind === 'target')).toHaveLength(1);
    ambience.setLevel('full');
    expect(gain.events.at(-1)).toEqual(['target', AMBIENCE.levels.full, 0, 0.8]);
    expect(ambience.level).toBe('full');
  });

  test('a hidden page gets no chords and its clock is suspended; it resumes when shown', () => {
    const scope = fakeAudio();
    const ambience = createAmbience({ scope });
    ambience.start();
    const context = scope.contexts[0];
    scope.document.hidden = true;
    scope.document.listeners.visibilitychange();
    expect(context.suspended).toBe(1);
    scope.fire(AMBIENCE.period);
    expect(voices(context)).toHaveLength(8);
    scope.document.hidden = false;
    scope.document.listeners.visibilitychange();
    expect(context.resumed).toBe(2);
    scope.fire(AMBIENCE.period);
    expect(voices(context)).toHaveLength(16);
  });

  test('a stop fades out, schedules no more chords and closes; it can start again', () => {
    const scope = fakeAudio();
    const ambience = createAmbience({ scope });
    ambience.start();
    const context = scope.contexts[0];
    ambience.stop();
    ambience.stop();
    expect(ambience.running).toBe(false);
    expect(out(context).gain.events.at(-1)).toEqual(['target', 0, 0, AMBIENCE.fadeOut / 4]);
    expect(scope.timers[0].cancelled).toBe(true);
    expect(scope.document.listeners.visibilitychange).toBeUndefined();
    expect(context.closed).toBe(false);
    scope.fire(AMBIENCE.fadeOut);
    expect(context.closed).toBe(true);
    expect(voices(context)).toHaveLength(8);
    expect(ambience.start()).toBe(true);
    expect(scope.contexts).toHaveLength(2);
  });

  test('a browser without Web Audio is unsupported and does nothing; the prefixed name counts', () => {
    const none = createAmbience({ scope: {} });
    expect(none.supported).toBe(false);
    expect(none.start()).toBe(false);
    expect(() => { none.stop(); none.setLevel('duck'); }).not.toThrow();
    const scope = fakeAudio();
    scope.webkitAudioContext = scope.AudioContext;
    delete scope.AudioContext;
    expect(createAmbience({ scope }).start()).toBe(true);
    // A context whose resume is refused (no tap yet) is not an error.
    const refused = fakeAudio();
    const Inner = refused.AudioContext;
    refused.AudioContext = function Refusing() { Inner.call(this); this.resume = () => Promise.reject(new Error('NotAllowedError')); };
    expect(createAmbience({ scope: refused }).start()).toBe(true);
    const broken = createAmbience({ scope: { AudioContext: function Broken() { throw new Error('no device'); } } });
    expect(broken.start()).toBe(false);
    expect(broken.running).toBe(false);
  });
});

// Round 146: the rain of Journathan Returns under the music, and thunder.
describe('rain and thunder', () => {
  function withNoise() {
    const scope = fakeAudio();
    const Base = scope.AudioContext;
    scope.AudioContext = function AudioContext() {
      Base.call(this);
      this.createBufferSource = () => { const n = { kind: 'source', to: [], buffer: null, loop: false, started: null, stopped: null, connect(target) { this.to.push(target); }, start(t = 0) { this.started = t; }, stop(t) { this.stopped = t; } }; this.made.push(n); return n; };
    };
    return scope;
  }
  const rainGain = (context) => { const source = context.made.find((n) => n.kind === 'source' && n.loop); return source.to[0].to[0].to[0]; };

  test('rain is looping noise through two filters into the master, silent until it rains, as loud as it is heavy', () => {
    const scope = withNoise();
    const ambience = createAmbience({ scope, random: () => 0.5 });
    ambience.setRain(0.4); // before the start: remembered
    ambience.start();
    const context = scope.contexts[0];
    const source = context.made.find((n) => n.kind === 'source');
    expect([source.loop, source.started]).toEqual([true, 0]);
    expect(source.to[0].type).toBe('highpass');
    expect(source.to[0].to[0].type).toBe('lowpass');
    const gain = rainGain(context);
    expect(gain.to).toEqual([effectsBus(context)]); // on the effects bus, which ducks and mutes with the music
    expect(gain.gain.value).toBe(0);
    expect(gain.gain.events.at(-1)).toEqual(['target', 0.4 * AMBIENCE.rain.gain, 0, AMBIENCE.rain.ease]);
    ambience.setRain(1);
    expect(gain.gain.events.at(-1)).toEqual(['target', AMBIENCE.rain.gain, 0, AMBIENCE.rain.ease]);
    const events = gain.gain.events.length;
    ambience.setRain(1.004); // no change worth a ramp
    expect(gain.gain.events).toHaveLength(events);
    ambience.setRain(0);
    expect(gain.gain.events.at(-1)[1]).toBe(0);
    ambience.setRain('nonsense');
    expect(ambience.rain).toBe(0);
  });

  test('thunder is one low rumble that swells and dies away; without the music there is none', () => {
    const scope = withNoise();
    const ambience = createAmbience({ scope, random: () => 0.5 });
    expect(ambience.thunder()).toBe(false);
    ambience.start();
    const context = scope.contexts[0];
    context.currentTime = 12;
    expect(ambience.thunder()).toBe(true);
    const rumble = context.made.filter((n) => n.kind === 'source').at(-1);
    expect([rumble.loop, rumble.started]).toEqual([false, 12]);
    expect(rumble.stopped).toBeCloseTo(12 + AMBIENCE.thunder.lasts + 0.1);
    const [filter] = rumble.to;
    expect([filter.type, filter.frequency.value]).toEqual(['lowpass', AMBIENCE.thunder.cutoff]);
    expect(filter.to[0].gain.events).toEqual([['set', 0, 12], ['ramp', AMBIENCE.thunder.gain, 12 + AMBIENCE.thunder.swell], ['ramp', 0, 12 + AMBIENCE.thunder.lasts]]);
  });

  // 2026-12-05 (the owner): the duel's sounds, made on the spot on the effects bus.
  test('a clash is a few parts on the effects bus, from its delay on; without the ambience or for an unknown kind, none', () => {
    const scope = withNoise();
    const ambience = createAmbience({ scope, random: () => 0.5 });
    expect(ambience.clash('clang')).toBe(false);
    ambience.start();
    const context = scope.contexts[0];
    context.currentTime = 5;
    expect(ambience.clash('nothing')).toBe(false);
    const before = context.made.length;
    expect(ambience.clash('clang', 0.2)).toBe(true);
    const made = context.made.slice(before);
    const rings = made.filter((n) => n.kind === 'oscillator');
    expect(rings.map((n) => n.started)).toEqual(AMBIENCE.sword.clang[0].ring.map(() => 5.2));
    expect(rings[0].frequency.events[0]).toEqual(['set', AMBIENCE.sword.clang[0].pitch * AMBIENCE.clangPitches[5], 5.2]); // random 0.5: the sixth pitch
    const hiss = made.find((n) => n.kind === 'source');
    expect([hiss.started, hiss.to[0].type]).toEqual([5.2, 'bandpass']);
    // Every part ends in the effects bus, silent at its start and at its end.
    for (const part of [...rings, hiss]) {
      const envelope = part.to.at(-1).kind === 'gain' ? part.to.at(-1) : part.to.at(-1).to.at(-1);
      expect(envelope.to).toContain(effectsBus(context));
      expect(envelope.gain.events[0]).toEqual(['set', 0, 5.2]);
      expect(envelope.gain.events.at(-1)[1]).toBe(0);
    }
    for (const kind of ['whoosh', 'hit', 'critical', 'wound', 'fall']) expect(ambience.clash(kind)).toBe(true);
  });

  // 2026-12-06 (the owner): the clang of blades meeting, in ten pitches picked at random.
  test('a clang is one of ten pitches, picked at random; the other sounds keep theirs', () => {
    expect(AMBIENCE.clangPitches).toHaveLength(10);
    expect([Math.min(...AMBIENCE.clangPitches), Math.max(...AMBIENCE.clangPitches)]).toEqual([1.6, 2.4]); // an octave above 0.8 to 1.2
    expect(new Set(AMBIENCE.clangPitches).size).toBe(10);
    const pitches = [];
    for (let i = 0; i < 10; i++) {
      const scope = withNoise();
      const ambience = createAmbience({ scope, random: () => (i + 0.5) / 10 });
      ambience.start();
      const context = scope.contexts[0];
      const before = context.made.length;
      ambience.clash('clang');
      const made = context.made.slice(before);
      const ring = made.find((n) => n.kind === 'oscillator');
      pitches.push(ring.frequency.events[0][1]);
      const band = made.find((n) => n.kind === 'source').to[0];
      expect(band.frequency.events[0][1]).toBeCloseTo(AMBIENCE.sword.clang[1].band * AMBIENCE.clangPitches[i]);
      // 2026-12-12: with no recordings in, the clang is the synthesized one at its fallback gain.
      const envelope = made.find((n) => n.kind === 'oscillator').to[0];
      expect(envelope.gain.events[1][1]).toBeCloseTo(AMBIENCE.sword.clang[0].gain * AMBIENCE.clashes.fallback);
    }
    expect(pitches).toEqual(AMBIENCE.clangPitches.map((scale) => AMBIENCE.sword.clang[0].pitch * scale));
  });

  // 2026-12-12 (the owner: "the ding sounds get a bit annoying"): blades meeting are recordings, at least five, quieter.
  // A fetch that answers with the file's name and a decoder that turns it into a buffer named the same.
  function withRecordings({ fail = [] } = {}) {
    const scope = withNoise();
    scope.fetched = [];
    scope.fetch = async (url) => { scope.fetched.push(url); return fail.some((name) => url.endsWith(name)) ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => url }; };
    const Base = scope.AudioContext;
    scope.AudioContext = function AudioContext() {
      Base.call(this);
      this.decodeAudioData = (data, resolve) => { resolve({ name: data.split('/').at(-1) }); }; // the callbacks alone, as older Safari
      const source = this.createBufferSource;
      this.createBufferSource = () => Object.assign(source(), { playbackRate: { value: 1 } });
    };
    return scope;
  }
  const settle = () => new Promise((resolve) => { setTimeout(resolve, 0); });

  test('the clashes are at least five recordings, fetched from the site\'s base when the ambience starts', async () => {
    expect(AMBIENCE.clashes.files.length).toBeGreaterThanOrEqual(5);
    expect(new Set(AMBIENCE.clashes.files).size).toBe(AMBIENCE.clashes.files.length);
    const scope = withRecordings({ fail: ['clash-6.mp3'] });
    const ambience = createAmbience({ scope, base: '/ParaLLang/' });
    expect(ambience.clashesLoaded).toBe(0);
    ambience.start();
    await settle();
    expect(scope.fetched).toEqual(AMBIENCE.clashes.files.map((file) => `/ParaLLang/${file}`));
    expect(ambience.clashesLoaded).toBe(AMBIENCE.clashes.files.length - 1); // one that cannot be fetched is left out
  });

  test('a clang plays one recording picked at random, never the one before, at a rate a little either side of its own, quieter than the ring', async () => {
    const scope = withRecordings();
    const picks = []; // each clang: its pick, then its rate (the noise made at the start takes 0.5s)
    const ambience = createAmbience({ scope, random: () => (picks.length ? picks.shift() : 0.5) });
    ambience.start();
    await settle();
    picks.push(0.1, 0, 0.1, 1 - 1e-9, 0.5, 0.5);
    const context = scope.contexts[0];
    context.currentTime = 3;
    const play = () => {
      const before = context.made.length;
      expect(ambience.clash('clang', 0.2)).toBe(true);
      const made = context.made.slice(before);
      expect(made.filter((node) => node.kind === 'oscillator')).toHaveLength(0); // no synthesized ring
      const source = made.find((node) => node.kind === 'source');
      const gain = source.to[0];
      expect(gain.to).toEqual([effectsBus(context)]);
      expect(source.started).toBeCloseTo(3.2);
      return { name: source.buffer.name, rate: source.playbackRate.value, gain: gain.gain.value };
    };
    const first = play(); // 0.1: the first, at the lowest rate
    const second = play(); // 0.1 again: the first is not played twice running, so the next
    expect(second.name).not.toBe(first.name);
    expect(first.rate).toBeCloseTo(AMBIENCE.clashes.rates[0]);
    expect(second.rate).toBeCloseTo(AMBIENCE.clashes.rates[1]);
    const third = play(); // 0.5
    expect(third.rate).toBeCloseTo((AMBIENCE.clashes.rates[0] + AMBIENCE.clashes.rates[1]) / 2);
    expect(first.gain).toBe(AMBIENCE.clashes.gain);
    expect(AMBIENCE.clashes.gain * 1).toBeLessThan(1);
    expect(AMBIENCE.clashes.fallback).toBeLessThan(1); // the synthesized clang, before the recordings are in, is quieter too
    for (const kind of Object.keys(AMBIENCE.sword)) for (const part of AMBIENCE.sword[kind]) expect(part.ring && part.pitch > 300 && kind !== 'clang').toBeFalsy(); // no ding left but the stand-in
  });

  test('the critical and the fall ring with a recording too, and without one only their blow sounds', async () => {
    const recorded = withRecordings();
    const ambience = createAmbience({ scope: recorded, random: () => 0.5 });
    ambience.start();
    await settle();
    const context = recorded.contexts[0];
    for (const kind of ['critical', 'fall']) {
      const before = context.made.length;
      ambience.clash(kind);
      const sources = context.made.slice(before).filter((node) => node.kind === 'source' && node.buffer?.name);
      expect(sources, kind).toHaveLength(1);
      const part = AMBIENCE.sword[kind].find((p) => p.sample);
      expect(sources[0].to[0].gain.value).toBeCloseTo(AMBIENCE.clashes.gain * part.gain);
      expect(sources[0].started).toBeCloseTo(part.at);
    }
    const bare = withNoise();
    const quiet = createAmbience({ scope: bare, random: () => 0.5 });
    quiet.start();
    const before = bare.contexts[0].made.length;
    expect(quiet.clash('critical')).toBe(true);
    expect(bare.contexts[0].made.slice(before).filter((node) => node.kind === 'source' && !node.to[0]?.type)).toHaveLength(0);
  });

  // 2026-12-06 (the owner): Word Slash's race, heard: a wind that rises to the character's blow, with a step up where
  // a strike turns into a clash; a tap stops it at once.
  test('the wind-up rises to the blow with a step at the strike\'s window, and stops on a tap', () => {
    const scope = withNoise();
    const ambience = createAmbience({ scope, random: () => 0.5 });
    expect(ambience.windup({ slash: 1.5, hit: 2.5 })).toBe(false); // not started
    ambience.start();
    const context = scope.contexts[0];
    context.currentTime = 3;
    expect(ambience.windup({ slash: 1.5, hit: 2.5 })).toBe(true);
    const wind = context.made.filter((n) => n.kind === 'source').at(-1);
    expect([wind.loop, wind.started]).toEqual([true, 3]);
    const [filter] = wind.to;
    const gain = filter.to[0];
    const { gain: low, stepGain, peak } = AMBIENCE.wind;
    const at = (events, time) => events.find((event) => Math.abs(event[2] - time) < 1e-9)?.[1];
    expect(at(gain.gain.events, 4.5)).toBe(low);
    expect(at(gain.gain.events, 4.56)).toBe(stepGain);
    expect(at(gain.gain.events, 5.5)).toBe(peak);
    expect(stepGain).toBeGreaterThan(low * 1.5); // the step is heard
    expect(gain.to).toContain(effectsBus(context));
    context.currentTime = 4;
    expect(ambience.windup(null)).toBe(false);
    expect(wind.stopped).toBeCloseTo(4 + AMBIENCE.wind.fade + 0.02);
    expect(gain.gain.events.at(-1)).toEqual(['ramp', 0, 4 + AMBIENCE.wind.fade]);
  });

  test('the rain stays in the background: a downpour is far below the music', () => {
    expect(AMBIENCE.rain.gain).toBeLessThan(AMBIENCE.levels.full / 2);
    expect(AMBIENCE.thunder.gain).toBeLessThanOrEqual(AMBIENCE.levels.full);
  });

  test('the volumes: master, music and effects each on their own gain; nonsense is full', () => {
    const scope = withNoise();
    const ambience = createAmbience({ scope, random: () => 0.5 });
    ambience.setVolumes({ master: 0.5, music: 0.2, effects: 0.4 }); // before the start: remembered
    ambience.start();
    const context = scope.contexts[0];
    expect(out(context).gain.value).toBe(0.5);
    expect(buses(context)[0].gain.value).toBe(0.2);
    expect(effectsBus(context).gain.events.at(-1)).toEqual(['ramp', 0.4 * AMBIENCE.effectLevels.full, AMBIENCE.fadeIn]);
    ambience.setVolumes({ effects: 0.8 });
    expect(effectsBus(context).gain.events.at(-1)).toEqual(['target', 0.8, 0, 0.05]);
    ambience.setLevel('mute');
    expect(effectsBus(context).gain.events.at(-1)).toEqual(['target', 0, 0, 0.15]);
    ambience.setVolumes({ master: 'loud' });
    expect(ambience.volumes).toEqual({ master: 1, music: 0.2, effects: 0.8 });
  });

  test('a browser without a noise source plays the music and no rain', () => {
    const scope = fakeAudio();
    const ambience = createAmbience({ scope, random: () => 0 });
    expect(ambience.start()).toBe(true);
    ambience.setRain(1);
    expect(ambience.thunder()).toBe(false);
    expect(ambience.rain).toBe(1);
  });
});

// Round 184: iOS mutes Web Audio's default ("ambient") session with the silent switch, so the music asks for 'playback'.
describe('the audio session', () => {
  test('a start sets the session to playback, and resume() wakes a suspended context inside a later tap', () => {
    const scope = fakeAudio();
    scope.navigator = { audioSession: { type: 'auto' } };
    const ambience = createAmbience({ scope, random: () => 0 });
    expect(ambience.resume()).toBe(false); // nothing started yet
    ambience.start();
    expect(scope.navigator.audioSession.type).toBe('playback');
    const context = scope.contexts[0];
    const before = context.resumed;
    expect(ambience.resume()).toBe(false); // running already
    context.state = 'interrupted';
    scope.navigator.audioSession.type = 'auto';
    expect(ambience.resume()).toBe(true);
    expect(context.resumed).toBe(before + 1);
    expect(scope.navigator.audioSession.type).toBe('playback');
  });

  test('a browser without the Audio Session API starts as before', () => {
    const scope = fakeAudio();
    expect(createAmbience({ scope, random: () => 0 }).start()).toBe(true);
  });
});
