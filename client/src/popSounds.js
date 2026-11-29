// Round 234: Word Pop's sounds, made with the Web Audio API on the ambience's effects bus (ambience.js), so the
// Effects volume and the master volume in Settings apply, and nothing sounds until the player's first tap has started
// the audio. No files: each sound is made from an oscillator or a little noise.
//
//   slide(level)        0 to 1: the hiss of the fastest box sliding on the table (0: silent), eased frame to frame
//   thrown(speed)       a whoosh as a box is let go (pixels a second)
//   rebound(speed)      a wooden tock off a wall, as loud as the box was fast
//   popped({ bank })    a short bubble's pop (under a tenth of a second, so the word said after it is clear); a bank
//                       shot adds two quiet chimes high above the voice
//   stop()              the hiss stops
export const POP_SOUNDS = Object.freeze({
  slide: Object.freeze({ gain: 0.05, low: 700, high: 2600, ease: 0.06 }),
  thrown: Object.freeze({ gain: 0.07, lasts: 0.2, from: 500, to: 2600 }),
  rebound: Object.freeze({ gain: 0.11, from: 520, to: 360, lasts: 0.09, minSpeed: 60 }),
  popped: Object.freeze({ gain: 0.12, from: 760, to: 170, lasts: 0.085 }),
  chime: Object.freeze({ gain: 0.028, notes: [2093, 2637], gap: 0.05, lasts: 0.32 }),
  fullSpeed: 1400, // pixels a second: a box this fast is at full loudness
  sayAfter: 150, // milliseconds from the pop to the word said
});

const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));

/** Word Pop's sounds on `bus()`, which gives { context, effects } while the ambience plays, else null. */
export function createPopSounds(bus) {
  let noise = null; // { context, buffer }
  let hiss = null; // { context, source, filter, gain }
  const live = () => { try { return bus?.() ?? null; } catch { return null; } };
  const noiseFor = (context) => {
    if (noise?.context === context) return noise.buffer;
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noise = { context, buffer };
    return buffer;
  };
  const noiseBurst = ({ context, effects }, { type = 'bandpass', from, to = from, q = 0.9, gain, lasts, at = context.currentTime }) => {
    const source = context.createBufferSource();
    source.buffer = noiseFor(context);
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + lasts);
    const level = context.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + Math.min(0.02, lasts / 4));
    level.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
    source.connect(filter);
    filter.connect(level);
    level.connect(effects);
    source.start(at);
    source.stop(at + lasts + 0.05);
  };
  const tone = ({ context, effects }, { type = 'sine', from, to = from, gain, lasts, at = context.currentTime }) => {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + lasts);
    const level = context.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.006);
    level.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
    osc.connect(level);
    level.connect(effects);
    osc.start(at);
    osc.stop(at + lasts + 0.05);
  };
  const quietly = (fn) => { const here = live(); if (!here) return false; try { fn(here); return true; } catch { return false; } };
  const loud = (speed) => clamp01(Math.abs(Number(speed) || 0) / POP_SOUNDS.fullSpeed);

  return {
    slide(level) {
      const amount = clamp01(level);
      const here = live();
      if (!here) { if (hiss) this.stop(); return; }
      try {
        if (!hiss || hiss.context !== here.context) {
          if (amount === 0) return;
          const source = here.context.createBufferSource();
          source.buffer = noiseFor(here.context);
          source.loop = true;
          const filter = here.context.createBiquadFilter();
          filter.type = 'bandpass';
          filter.Q.value = 0.7;
          const gain = here.context.createGain();
          gain.gain.value = 0;
          source.connect(filter);
          filter.connect(gain);
          gain.connect(here.effects);
          source.start();
          hiss = { context: here.context, source, filter, gain };
        }
        const { slide } = POP_SOUNDS;
        hiss.gain.gain.setTargetAtTime(amount * amount * slide.gain, here.context.currentTime, slide.ease);
        hiss.filter.frequency.setTargetAtTime(slide.low + amount * (slide.high - slide.low), here.context.currentTime, slide.ease);
      } catch { /* no sound */ }
    },
    thrown(speed) {
      const level = loud(speed);
      if (level < 0.05) return false;
      const { thrown } = POP_SOUNDS;
      return quietly((here) => noiseBurst(here, { from: thrown.from, to: thrown.from + level * (thrown.to - thrown.from), gain: thrown.gain * (0.4 + 0.6 * level), lasts: thrown.lasts }));
    },
    rebound(speed) {
      const { rebound } = POP_SOUNDS;
      if (Math.abs(Number(speed) || 0) < rebound.minSpeed) return false;
      const level = loud(speed);
      return quietly((here) => {
        tone(here, { type: 'triangle', from: rebound.from, to: rebound.to, gain: rebound.gain * (0.3 + 0.7 * level), lasts: rebound.lasts });
        noiseBurst(here, { type: 'highpass', from: 2500, gain: rebound.gain * 0.5 * level, lasts: 0.02 });
      });
    },
    popped({ bank = false } = {}) {
      const { popped, chime } = POP_SOUNDS;
      return quietly((here) => {
        tone(here, { from: popped.from, to: popped.to, gain: popped.gain, lasts: popped.lasts });
        noiseBurst(here, { type: 'highpass', from: 1800, gain: popped.gain * 0.35, lasts: 0.025 });
        if (bank) chime.notes.forEach((note, n) => tone(here, { from: note, gain: chime.gain, lasts: chime.lasts, at: here.context.currentTime + 0.03 + n * chime.gap }));
      });
    },
    stop() {
      if (!hiss) return;
      try { hiss.gain.gain.setTargetAtTime(0, hiss.context.currentTime, 0.04); hiss.source.stop(hiss.context.currentTime + 0.3); } catch { /* gone */ }
      hiss = null;
    },
  };
}
