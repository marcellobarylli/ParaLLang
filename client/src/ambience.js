// Round 127: quiet ambient music behind the dungeon, made in the browser with the Web Audio API. There is no audio
// file: slow, beatless chords fade into each other, each chosen as the music goes, so it never repeats. The chords
// are this game's own (a table in D flat major). The music keeps out of the way of speech: `setLevel('duck')` while
// a character's line is read aloud, `setLevel('mute')` while the microphone listens.
// Round 184: the page's audio session is set to 'playback' (audioSession.js), so the iPhone's silent switch does not
// mute the music, and `resume()` wakes a context iOS suspended or interrupted.

import { setAudioSession } from './audioSession.js';

// A4 = 440 Hz is MIDI note 69.
export const noteFrequency = (midi) => 440 * 2 ** ((midi - 69) / 12);
// The notes of D flat major, as pitch classes (C = 0).
export const SCALE = Object.freeze([1, 3, 5, 6, 8, 10, 0]);
export const RANGE = Object.freeze({ low: 44, high: 75 }); // A flat 2 to E flat 5
// Eight voicings of four notes (MIDI numbers, low to high) and the chords each may move to.
export const CHORDS = Object.freeze([
  { name: 'D♭ add9', notes: [49, 56, 63, 65], next: [1, 2, 6, 7] },
  { name: 'G♭ maj7', notes: [54, 61, 65, 70], next: [0, 3, 4, 6] },
  { name: 'B♭m7', notes: [46, 56, 61, 65], next: [0, 1, 4, 5] },
  { name: 'A♭ sus', notes: [44, 56, 61, 63], next: [0, 2, 7] },
  { name: 'E♭m9', notes: [51, 58, 65, 66], next: [1, 3, 5] },
  { name: 'Fm7', notes: [53, 60, 63, 68], next: [1, 2, 6] },
  { name: 'G♭ add9', notes: [54, 61, 68, 70], next: [0, 3, 7] },
  { name: 'D♭ maj7', notes: [49, 60, 65, 68], next: [1, 2, 6] },
]);

/** The chord after `current`: one of its neighbours, by `random` (a number in [0, 1)). */
export function nextChord(current, random = Math.random) {
  const choices = CHORDS[current]?.next ?? [0];
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}

// Seconds, and gains on Web Audio's scale (1 is full).
export const AMBIENCE = Object.freeze({
  period: 14, // a new chord this often
  attack: 6, // a chord's fade in
  release: 9, // and its fade out, under the next chord
  voice: 0.16, // a note's gain at its loudest
  detune: 4, // cents either side, the two oscillators of a note
  cutoff: 900, // Hz, the low-pass filter
  sway: 180, // Hz, how far a slow oscillator moves it
  swayRate: 0.03, // Hz
  reverb: 4, // seconds of decaying noise
  fadeIn: 4, // the start
  fadeOut: 1.5, // the stop
  levels: Object.freeze({ full: 0.14, duck: 0.045, mute: 0 }),
  // Round 146: the weather of Journathan Returns. Rain is filtered noise under the chords, as loud as it is heavy;
  // thunder is a low rumble that swells and dies away.
  // Round 172: both are sound effects on a bus of their own (the Effects volume), and far quieter: a downpour peaks
  // at 0.035, under a fifth of what it was (1.4 × the music's 0.14), so the rain stays in the background.
  rain: Object.freeze({ gain: 0.035, low: 700, high: 5200, ease: 1.5 }),
  thunder: Object.freeze({ gain: 0.09, cutoff: 140, swell: 0.35, lasts: 3.2 }),
  // 2026-12-05 (the owner): the duel's sounds (`clash`), on the effects bus. Each is a few parts made on the spot: a
  // `ring` is a struck blade (sine partials at the given ratios of `pitch`, the higher dying sooner), a `thud` a body
  // blow (a sine falling from `from` to `to` Hz), a `hiss` a band of noise (centred on `band` Hz, sweeping to `sweep`).
  // `at` delays a part, `lasts` is how long it sounds, `gain` its peak.
  // 2026-12-06 (the owner): Word Slash's race, heard: a wind that rises while the character winds up (`windup`), a
  // band of noise swept from `band` up to `sweep` and swelling to `gain` by the strike's window's end, then a step up
  // (`step`) and on to `peak` (band `top`) as the clash's window runs out.
  wind: Object.freeze({ band: 320, sweep: 900, gain: 0.07, step: 1500, stepGain: 0.14, top: 2800, peak: 0.26, q: 2.2, fade: 0.08 }),
  // 2026-12-06 (the owner): the clang of blades meeting comes in ten pitches, one picked at random each time: the
  // ring's `pitch` and the hiss's `band` and `sweep` are scaled by it. Later the same day: the whole range an octave up.
  clangPitches: Object.freeze([0.8, 0.84, 0.88, 0.92, 0.96, 1, 1.04, 1.09, 1.14, 1.2].map((scale) => scale * 2)),
  // 2026-12-12 (the owner: "the ding sounds get a bit annoying"): blades meeting are recordings now, six CC0 clashes
  // (public/sfx/sword/, credited in its CREDITS.md), fetched when the ambience starts. A clang plays one picked at
  // random, never the one before, at a rate between `rates` (a little lower or higher), at `gain`: quieter than the
  // synthesized ring was. The critical's ring and the fall's clinks are recordings too (a `sample` part: its `gain` is
  // a share of `clashes.gain`, `rate` its own rate). Until the recordings are in, or where they cannot be fetched, the
  // synthesized clang (`sword.clang`) stands in at `fallback` times its gain, and the other sample parts are silent.
  clashes: Object.freeze({
    files: Object.freeze(['clash-1.mp3', 'clash-2.mp3', 'clash-3.mp3', 'clash-4.mp3', 'clash-5.mp3', 'clash-6.mp3'].map((file) => `sfx/sword/${file}`)),
    gain: 0.55, rates: Object.freeze([0.92, 1.08]), fallback: 0.6,
  }),
  sword: Object.freeze({
    whoosh: [{ hiss: true, band: 700, sweep: 2600, gain: 0.32, rise: 0.09, lasts: 0.26, q: 1.4 }],
    clang: [
      { ring: [1, 2.76, 5.4, 8.93], pitch: 540, gain: 0.2, lasts: 1.1 },
      { hiss: true, band: 4200, sweep: 3000, gain: 0.3, rise: 0.004, lasts: 0.06, q: 0.8 },
    ],
    hit: [
      { thud: true, from: 160, to: 55, gain: 0.5, lasts: 0.22 },
      { hiss: true, band: 1800, sweep: 900, gain: 0.32, rise: 0.005, lasts: 0.12, q: 1.1 },
    ],
    critical: [
      { thud: true, from: 180, to: 50, gain: 0.6, lasts: 0.3 },
      { hiss: true, band: 2200, sweep: 900, gain: 0.36, rise: 0.005, lasts: 0.16, q: 1.1 },
      { sample: true, gain: 0.8, at: 0.03 },
    ],
    wound: [
      { thud: true, from: 110, to: 38, gain: 0.6, lasts: 0.35 },
      { hiss: true, band: 900, sweep: 400, gain: 0.3, rise: 0.006, lasts: 0.2, q: 0.9 },
    ],
    // 2026-12-06 (the owner): a blade meeting a follower of the void's black cloud: a bassy boom, a low ring and a
    // dull rush of air, with no bright clang.
    voidClash: [
      { thud: true, from: 95, to: 30, gain: 0.7, lasts: 0.55 },
      { ring: [1, 1.5, 2.02], pitch: 82, gain: 0.22, lasts: 1.3, at: 0.01 },
      { hiss: true, band: 260, sweep: 120, gain: 0.22, rise: 0.02, lasts: 0.3, q: 0.7 },
    ],
    fall: [
      { thud: true, from: 85, to: 32, gain: 0.55, lasts: 0.4 },
      { sample: true, gain: 0.3, rate: 0.8, at: 0.18 },
    ],
  }),
  // The effects bus by level: it drops a little under a spoken line and is silent while the microphone listens.
  effectLevels: Object.freeze({ full: 1, duck: 0.6, mute: 0 }),
});

/** A volume from the Settings sliders: 0 to 1, and 1 for anything that is not a number. */
const volumeOf = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1);

/**
 * The ambience of this browser.
 *
 *   supported            the browser has the Web Audio API
 *   running
 *   start()              call inside a tap (browsers let a page make sound only after one)
 *   resume()             call inside a tap: wakes a context that is suspended or interrupted (iOS)
 *   stop()
 *   setLevel(name)       'full', 'duck' (a line is spoken) or 'mute' (the microphone listens)
 *   setRain(amount)      0 (dry) to 1 (a downpour): the sound of rain under the music (round 146)
 *   thunder()            one rumble
 *   windup({ slash, hit }) 2026-12-06: Word Slash's rising wind, from now to `hit` s (a step up at `slash`); null stops it
 *   clash(kind, delay)   one of the duel's sounds (AMBIENCE.sword: whoosh, clang, voidClash, hit, critical, wound, fall), `delay` s on
 *   setVolumes({ master, music, effects }, { ease })   0 to 1 each (round 172). The chain is
 *                        chords → level → music → out ← effects ← rain, thunder; out (the master volume) → speakers.
 */
export function createAmbience({ scope = typeof window !== 'undefined' ? window : {}, random = Math.random, base = import.meta.env?.BASE_URL ?? '/' } = {}) {
  const Context = scope.AudioContext ?? scope.webkitAudioContext;
  const supported = typeof Context === 'function';
  const later = (fn, ms) => (scope.setTimeout ?? setTimeout)(fn, ms);
  const cancel = (id) => (scope.clearTimeout ?? clearTimeout)(id);
  // resume, suspend and close answer with promises that may reject (a context not yet allowed to run): that is not an error here.
  const quietly = (context, method) => { try { Promise.resolve(context[method]?.()).catch(() => {}); } catch { /* the same */ } };
  let live = null; // { context, master, input, timer, chord }
  let level = 'full';
  let rain = 0;
  let volumes = { master: 1, music: 1, effects: 1 };

  // Two seconds of noise, played round and round: the rain's and the thunder's raw material.
  function noise(context) {
    const length = Math.floor(context.sampleRate * 2);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
    return buffer;
  }
  // 2026-12-05: one part of a duel's sound (AMBIENCE.sword), from `at` on the audio clock, into `effects`.
  function envelope(context, gain, at, peak, rise, lasts) {
    const node = context.createGain();
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(peak, at + rise);
    node.gain.linearRampToValueAtTime(peak * 0.25, at + rise + (lasts - rise) * 0.35);
    node.gain.linearRampToValueAtTime(0, at + lasts);
    node.connect(gain);
    return node;
  }
  /** A part of a clang at `scale` times its pitch and `loud` times its gain. */
  function clangAt(part, scale, loud = 1) {
    if (scale === 1 && loud === 1) return part;
    if (part.ring) return { ...part, pitch: part.pitch * scale, gain: part.gain * loud };
    if (part.hiss) return { ...part, band: part.band * scale, sweep: part.sweep * scale, gain: part.gain * loud };
    return { ...part, gain: part.gain * loud };
  }
  // 2026-12-12: the recorded clashes, fetched and decoded into `session.clashes` as each arrives. A failure is silent:
  // the synthesized clang stands in.
  function decode(context, data) {
    return new Promise((resolve, reject) => {
      const promise = context.decodeAudioData(data, resolve, reject); // older Safari answers only by the callbacks
      promise?.then?.(resolve, reject);
    });
  }
  function loadClashes(session) {
    session.clashes = [];
    session.lastClash = null;
    const fetcher = scope.fetch;
    if (typeof fetcher !== 'function' || typeof session.context.decodeAudioData !== 'function') return;
    for (const file of AMBIENCE.clashes.files) {
      Promise.resolve()
        .then(() => fetcher.call(scope, `${base}${file}`))
        .then((response) => { if (!response?.ok) throw new Error(`${file}: ${response?.status}`); return response.arrayBuffer(); })
        .then((data) => decode(session.context, data))
        .then((buffer) => { if (buffer) session.clashes.push(buffer); })
        .catch(() => {});
    }
  }
  /** A recorded clash, one picked at random and never the one before. */
  function pickClash() {
    const { clashes } = live;
    let index = Math.min(clashes.length - 1, Math.floor(random() * clashes.length));
    if (clashes.length > 1 && clashes[index] === live.lastClash) index = (index + 1) % clashes.length;
    live.lastClash = clashes[index];
    return clashes[index];
  }
  function swordPart(context, effects, part, at) {
    if (part.sample) {
      if (!live.clashes?.length || !context.createBufferSource) return;
      const source = context.createBufferSource();
      source.buffer = pickClash();
      const [low, high] = AMBIENCE.clashes.rates;
      const rate = (part.rate ?? 1) * (low + random() * (high - low));
      if (source.playbackRate) source.playbackRate.value = rate;
      const gain = context.createGain();
      gain.gain.value = AMBIENCE.clashes.gain * part.gain;
      source.connect(gain);
      gain.connect(effects);
      source.start(at);
      return;
    }
    if (part.hiss) {
      if (!context.createBufferSource || !context.createBiquadFilter) return;
      live.noise ??= live.rain?.buffer ?? noise(context);
      const source = context.createBufferSource();
      source.buffer = live.noise;
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(part.band, at);
      band.frequency.linearRampToValueAtTime(part.sweep, at + part.lasts);
      if (band.Q) band.Q.value = part.q;
      source.connect(band);
      band.connect(envelope(context, effects, at, part.gain, part.rise, part.lasts));
      source.start(at, random() * 1.5);
      source.stop(at + part.lasts + 0.05);
      return;
    }
    if (part.thud) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(part.from, at);
      oscillator.frequency.linearRampToValueAtTime(part.to, at + part.lasts);
      oscillator.connect(envelope(context, effects, at, part.gain, 0.008, part.lasts));
      oscillator.start(at);
      oscillator.stop(at + part.lasts + 0.05);
      return;
    }
    part.ring.forEach((ratio, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(part.pitch * ratio, at);
      const lasts = part.lasts / (1 + index * 0.7);
      oscillator.connect(envelope(context, effects, at, part.gain / (1 + index * 0.6), 0.003, lasts));
      oscillator.start(at);
      oscillator.stop(at + lasts + 0.05);
    });
  }
  // The rain's chain, from a looping noise source to the master gain. Null where the browser lacks a part of it.
  function rainChain(context, effects) {
    if (!context.createBufferSource || !context.createBiquadFilter) return null;
    try {
      const source = context.createBufferSource();
      source.buffer = noise(context);
      source.loop = true;
      const high = context.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = AMBIENCE.rain.low;
      const low = context.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = AMBIENCE.rain.high;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(high);
      high.connect(low);
      low.connect(gain);
      gain.connect(effects);
      source.start?.();
      return { gain, buffer: source.buffer };
    } catch { return null; }
  }

  function impulse(context) {
    const length = Math.floor(context.sampleRate * AMBIENCE.reverb);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (random() * 2 - 1) * (1 - i / length) ** 3;
    }
    return buffer;
  }

  function playChord(session, index) {
    const { context, input } = session;
    const at = context.currentTime;
    const end = at + AMBIENCE.period + AMBIENCE.release;
    for (const midi of CHORDS[index].notes) {
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(AMBIENCE.voice, at + AMBIENCE.attack);
      gain.gain.setValueAtTime(AMBIENCE.voice, at + AMBIENCE.period);
      gain.gain.linearRampToValueAtTime(0, end);
      gain.connect(input);
      for (const cents of [-AMBIENCE.detune, AMBIENCE.detune]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'triangle';
        oscillator.frequency.value = noteFrequency(midi);
        oscillator.detune.value = cents;
        oscillator.connect(gain);
        oscillator.start(at);
        oscillator.stop(end + 0.5);
      }
    }
  }

  function tick(session) {
    if (live !== session) return;
    // A hidden page's audio clock stands still: no chord is scheduled into it.
    if (!scope.document?.hidden) {
      session.chord = session.chord === null ? 0 : nextChord(session.chord, random);
      playChord(session, session.chord);
    }
    session.timer = later(() => tick(session), AMBIENCE.period * 1000);
  }

  const onVisibility = () => {
    if (!live) return;
    quietly(live.context, scope.document?.hidden ? 'suspend' : 'resume');
  };

  const api = {
    supported,
    get running() { return live !== null; },
    get level() { return level; },
    get chord() { return live?.chord ?? null; },
    start() {
      if (!supported || live) return false;
      setAudioSession('playback', scope);
      let context;
      try { context = new Context(); } catch { return false; }
      quietly(context, 'resume');
      const out = context.createGain();
      out.gain.value = volumes.master;
      out.connect(context.destination);
      const music = context.createGain();
      music.gain.value = volumes.music;
      music.connect(out);
      const effects = context.createGain();
      effects.gain.setValueAtTime(0, context.currentTime);
      effects.gain.linearRampToValueAtTime(AMBIENCE.effectLevels[level] * volumes.effects, context.currentTime + AMBIENCE.fadeIn);
      effects.connect(out);
      const master = context.createGain();
      master.gain.setValueAtTime(0, context.currentTime);
      master.gain.linearRampToValueAtTime(AMBIENCE.levels[level], context.currentTime + AMBIENCE.fadeIn);
      master.connect(music);
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = AMBIENCE.cutoff;
      const sway = context.createOscillator();
      sway.frequency.value = AMBIENCE.swayRate;
      const swayDepth = context.createGain();
      swayDepth.gain.value = AMBIENCE.sway;
      sway.connect(swayDepth);
      swayDepth.connect(filter.frequency);
      sway.start();
      const dry = context.createGain();
      dry.gain.value = 0.6;
      const wet = context.createGain();
      wet.gain.value = 0.5;
      const reverb = context.createConvolver();
      reverb.buffer = impulse(context);
      filter.connect(dry);
      filter.connect(reverb);
      reverb.connect(wet);
      dry.connect(master);
      wet.connect(master);
      live = { context, master, out, music, effects, input: filter, timer: null, chord: null, rain: rainChain(context, effects) };
      loadClashes(live);
      live.rain?.gain.gain.setTargetAtTime?.(rain * AMBIENCE.rain.gain, context.currentTime, AMBIENCE.rain.ease);
      scope.document?.addEventListener?.('visibilitychange', onVisibility);
      tick(live);
      return true;
    },
    resume() {
      if (!live || scope.document?.hidden) return false;
      if (live.context.state === 'running') return false;
      setAudioSession('playback', scope);
      quietly(live.context, 'resume');
      return true;
    },
    stop() {
      const session = live;
      if (!session) return;
      live = null;
      cancel(session.timer);
      scope.document?.removeEventListener?.('visibilitychange', onVisibility);
      const { context, out } = session;
      out.gain.cancelScheduledValues?.(context.currentTime);
      out.gain.setTargetAtTime(0, context.currentTime, AMBIENCE.fadeOut / 4);
      later(() => quietly(context, 'close'), AMBIENCE.fadeOut * 1000 + 100);
    },
    get rain() { return rain; },
    get clashesLoaded() { return live?.clashes?.length ?? 0; }, // 2026-12-12: the recorded clashes decoded so far
    setRain(amount) {
      const next = Math.min(1, Math.max(0, Number(amount) || 0));
      if (Math.abs(next - rain) < 0.01) return;
      rain = next;
      live?.rain?.gain.gain.setTargetAtTime?.(rain * AMBIENCE.rain.gain, live.context.currentTime, AMBIENCE.rain.ease);
    },
    thunder() {
      if (!live?.rain) return false;
      const { context, effects } = live;
      try {
        const source = context.createBufferSource();
        source.buffer = live.rain.buffer;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = AMBIENCE.thunder.cutoff;
        const gain = context.createGain();
        const at = context.currentTime;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(AMBIENCE.thunder.gain, at + AMBIENCE.thunder.swell);
        gain.gain.linearRampToValueAtTime(0, at + AMBIENCE.thunder.lasts);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(effects);
        source.start(at);
        source.stop(at + AMBIENCE.thunder.lasts + 0.1);
        return true;
      } catch { return false; }
    },
    windup(windows = null) {
      if (!live) return false;
      const { context, effects } = live;
      const { band, sweep, gain: low, step, stepGain, top, peak, q, fade } = AMBIENCE.wind;
      if (live.wind) {
        const { source, gain } = live.wind;
        live.wind = null;
        try {
          const now = context.currentTime;
          gain.gain.cancelScheduledValues?.(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.linearRampToValueAtTime(0, now + fade);
          source.stop(now + fade + 0.02);
        } catch { /* gone already */ }
      }
      if (!windows || !context.createBufferSource || !context.createBiquadFilter) return false;
      try {
        const now = context.currentTime;
        const [slash, hit] = [Math.max(0.1, Number(windows.slash) || 1), Math.max(0.2, Number(windows.hit) || 2)];
        live.noise ??= live.rain?.buffer ?? noise(context);
        const source = context.createBufferSource();
        source.buffer = live.noise;
        source.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = 'bandpass';
        if (filter.Q) filter.Q.value = q;
        filter.frequency.setValueAtTime(band, now);
        filter.frequency.linearRampToValueAtTime(sweep, now + slash);
        filter.frequency.linearRampToValueAtTime(step, now + slash + 0.06);
        filter.frequency.linearRampToValueAtTime(top, now + hit);
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(low, now + slash);
        gain.gain.linearRampToValueAtTime(stepGain, now + slash + 0.06);
        gain.gain.linearRampToValueAtTime(peak, now + hit);
        gain.gain.linearRampToValueAtTime(0, now + hit + fade);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(effects);
        source.start(now, random() * 1.5);
        source.stop(now + hit + fade + 0.05);
        live.wind = { source, gain };
        return true;
      } catch { return false; }
    },
    clash(kind, delay = 0) {
      const parts = AMBIENCE.sword[kind];
      if (!live || !parts) return false;
      const { context, effects } = live;
      try {
        const start = context.currentTime + Math.max(0, Number(delay) || 0);
        // 2026-12-12: a clang is a recording once one is in.
        if (kind === 'clang' && live.clashes?.length) { swordPart(context, effects, { sample: true, gain: 1 }, start); return true; }
        const pitches = AMBIENCE.clangPitches;
        const scale = kind === 'clang' ? pitches[Math.min(pitches.length - 1, Math.floor(random() * pitches.length))] : 1;
        const loud = kind === 'clang' ? AMBIENCE.clashes.fallback : 1;
        for (const part of parts) swordPart(context, effects, clangAt(part, scale, loud), start + (part.at ?? 0));
        return true;
      } catch { return false; }
    },
    setLevel(name) {
      if (!Object.hasOwn(AMBIENCE.levels, name) || name === level) return;
      level = name;
      if (!live) return;
      const { context, master, effects } = live;
      const ease = name === 'full' ? 0.8 : 0.15;
      master.gain.cancelScheduledValues?.(context.currentTime);
      master.gain.setTargetAtTime(AMBIENCE.levels[name], context.currentTime, ease);
      effects.gain.cancelScheduledValues?.(context.currentTime);
      effects.gain.setTargetAtTime(AMBIENCE.effectLevels[name] * volumes.effects, context.currentTime, ease);
    },
    get volumes() { return { ...volumes }; },
    // `ease` (seconds, a time constant) for the music bus: the title music hands over to the chords slowly.
    setVolumes(next = {}, { ease = 0.05 } = {}) {
      volumes = { master: volumeOf(next.master ?? volumes.master), music: volumeOf(next.music ?? volumes.music), effects: volumeOf(next.effects ?? volumes.effects) };
      if (!live) return;
      const { context } = live;
      live.out.gain.setTargetAtTime(volumes.master, context.currentTime, 0.05);
      live.music.gain.cancelScheduledValues?.(context.currentTime);
      live.music.gain.setTargetAtTime(volumes.music, context.currentTime, ease);
      live.effects.gain.cancelScheduledValues?.(context.currentTime);
      live.effects.gain.setTargetAtTime(AMBIENCE.effectLevels[level] * volumes.effects, context.currentTime, 0.05);
    },
  };
  return api;
}

/** The ambience of this browser, made once. */
let shared = null;
export function browserAmbience() {
  shared ??= createAmbience();
  return shared;
}
