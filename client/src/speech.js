// Round 126: the dungeon speaks and listens, with the browser's own speech synthesis and recognition. Nothing here
// calls a server: the model gives and takes text as before, and speech is added at the two ends of the text.
//
// Speaking. A character sheet may carry `voice: { kind, pitch, rate }` (the server passes it on with the encounter).
// The kind picks a system voice of the target language and gives a pitch and a rate; the sheet's own pitch and rate
// go over the kind's. A device with one voice of the language gives every character that voice, told apart by
// pitch and rate.
//
// Round 196: a sheet's voice may instead carry `pick` (0 to 1): a point in the space of every system voice of the
// language, taken in name order, so the road's drawn characters each land somewhere of their own in (voice, pitch,
// rate). And the narrator has a voice of its own: an English storyteller (NARRATOR), slower and lower, which reads the
// narration while the target-language words in it are said in the language's plain voice.
//
// Listening. `SpeechRecognition` (`webkitSpeechRecognition` in Safari) in the target language writes what it hears
// into the reply box. The player sends it.

import { audioSessionType, setAudioSession } from './audioSession.js';

// Pitch and rate on SpeechSynthesisUtterance's scales (pitch 0 to 2, rate 1 is normal). `names` are voices to prefer,
// best first: Apple's and Google's Italian, Spanish, French (round 181) and German (round 240) voices by gender, and Apple's novelty voices
// for `funny`.
import { createNarratorClips } from './api/narrate.js';

export const VOICE_KINDS = Object.freeze({
  female: { pitch: 1.1, rate: 0.95, names: ['Alice', 'Federica', 'Emma', 'Paola', 'Mónica', 'Monica', 'Paulina', 'Marisol', 'Flo', 'Sandy', 'Shelley', 'Elsa', 'Isabella', 'Elvira', 'Helena', 'Laura', 'Sabina', 'Amélie', 'Amelie', 'Audrey', 'Aurélie', 'Aurelie', 'Marie', 'Chantal', 'Anna', 'Petra', 'Sandra', 'Katja', 'Marlene', 'Vicki', 'female', 'donna', 'mujer', 'femme', 'Frau'] },
  male: { pitch: 0.8, rate: 0.95, names: ['Luca', 'Cosimo', 'Diego', 'Jorge', 'Juan', 'Carlos', 'Eddy', 'Reed', 'Rocko', 'Diego', 'Pablo', 'Alvaro', 'Álvaro', 'Raul', 'Raúl', 'Thomas', 'Nicolas', 'Jacques', 'Markus', 'Yannick', 'Martin', 'Viktor', 'Hans', 'Stefan', 'male', 'uomo', 'hombre', 'homme', 'Mann'] },
  creature: { pitch: 1.6, rate: 1.05, names: ['Shelley', 'Sandy', 'Flo', 'Eddy'] },
  funny: { pitch: 0.5, rate: 0.8, names: ['Grandpa', 'Grandma', 'Rocko', 'Reed'] },
});
const PLAIN = Object.freeze({ kind: null, pitch: 1, rate: 1, names: [] });
// Round 196: the narrator. British voices first (Apple's Daniel and Arthur, Google's and Microsoft's UK men), then
// any English voice; a little slower and lower than a character, as someone reading a story aloud.
export const NARRATOR = Object.freeze({ tag: 'en-GB', kind: null, pitch: 0.9, rate: 0.88, names: Object.freeze(['Daniel', 'Arthur', 'Oliver', 'Malcolm', 'Google UK English Male', 'Ryan', 'George', 'Gordon', 'Lee', 'Aaron', 'Fred']) });
// 2026-12-07 (the owner): a game played from German has its narration in German, read by a German storyteller.
export const NARRATORS = Object.freeze({
  en: NARRATOR,
  de: Object.freeze({ tag: 'de-DE', kind: null, pitch: 0.9, rate: 0.88, names: Object.freeze(['Markus', 'Yannick', 'Hans', 'Stefan', 'Martin', 'Viktor', 'Google Deutsch']) }),
});
let narratorProfile = NARRATOR;
/** The narrator of the game's own language (`en`, `de`); English for any other. */
export function setNarratorLanguage(code) { narratorProfile = NARRATORS[code] ?? NARRATOR; }
const clamp = (value, lo, hi, fallback) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback);

// Round 222 (the owner): the fast talking did not suit the game's calm. A character speaks at the normal rate or
// slower, whatever its sheet, its kind or a saved road character says.
export const MAX_RATE = 1;

/** The kind, pitch, rate and preferred voice names for a character sheet's `voice` (or for none). */
export function voiceProfile(voice) {
  const kind = Object.hasOwn(VOICE_KINDS, voice?.kind) ? voice.kind : null;
  const base = kind ? VOICE_KINDS[kind] : PLAIN;
  const pick = typeof voice?.pick === 'number' && Number.isFinite(voice.pick) ? Math.min(0.999999, Math.max(0, voice.pick)) : null;
  return { kind, pitch: clamp(voice?.pitch, 0, 2, base.pitch), rate: Math.min(MAX_RATE, clamp(voice?.rate, 0.5, 2, base.rate)), names: base.names, ...(pick === null ? {} : { pick }) };
}

const primary = (tag) => String(tag ?? '').split(/[-_]/)[0].toLowerCase();
const ofLanguage = (voices, tag) => {
  const wanted = primary(tag);
  if (!wanted) return [];
  const all = (voices ?? []).filter((voice) => primary(voice.lang) === wanted);
  // The pack's own region first (it-IT before it-CH, es-ES before es-MX, fr-FR before fr-CA, de-DE before de-AT).
  const exact = all.filter((voice) => String(voice.lang).replace('_', '-').toLowerCase() === String(tag).toLowerCase());
  return [...exact, ...all.filter((voice) => !exact.includes(voice))];
};
const named = (voice, name) => new RegExp(`(^|[^\\p{L}])${name}([^\\p{L}]|$)`, 'iu').test(voice.name ?? '');
const better = (voice) => /enhanced|premium|natural|neural/i.test(voice.name ?? '');

/** The system voice for a profile in the language `tag`, or null when the device has none of that language. */
export function pickVoice(voices, tag, profile = PLAIN) {
  const candidates = ofLanguage(voices, tag);
  if (!candidates.length) return null;
  // Round 196: a point in the voice space: every voice of the language in name order, the same on every visit.
  if (typeof profile.pick === 'number') {
    const ordered = [...candidates].sort((a, b) => `${a.name}|${a.lang}`.localeCompare(`${b.name}|${b.lang}`));
    return ordered[Math.min(ordered.length - 1, Math.floor(profile.pick * ordered.length))];
  }
  for (const name of profile.names ?? []) {
    const matches = candidates.filter((voice) => named(voice, name));
    if (matches.length) return matches.find(better) ?? matches[0];
  }
  // No voice of the kind: one that is not another kind's by name, so a `male` character does not get "Alice" when
  // there is an unnamed voice beside her.
  const others = Object.entries(VOICE_KINDS).filter(([kind]) => kind !== profile.kind && (kind === 'female' || kind === 'male')).flatMap(([, value]) => value.names);
  const neutral = candidates.filter((voice) => !others.some((name) => named(voice, name)));
  const pool = profile.kind && neutral.length ? neutral : candidates;
  return pool.find(better) ?? pool[0];
}

/** A line as it is read: no emphasis marks, one space between words. */
export const spokenText = (text) => String(text ?? '').replace(/[*_~`#]+/g, '').replace(/\s+/g, ' ').trim();

/**
 * Reads lines aloud with `scope.speechSynthesis`.
 *
 *   supported                       the browser can speak
 *   available(tag)                  it has a voice of that language
 *   speak({ text, tag, voice })     stops the line before and reads this one; `voice` is the character sheet's
 *   say(parts, { after })           round 196: reads parts one after another ({ text, tag, voice } or
 *                                   { text, narrator: true }); stops what is being read first, unless `after` and a
 *                                   passage is being narrated, which is then finished first
 *   narrate(parts)                  round 196: says a narrator's passage (stops what is being read)
 *   stop()
 *   prime()                         call inside a tap: iOS Safari lets a page speak on its own only after that
 *   hosted                          round 202: set to `async (text) => Blob | null` to have the narration (parts marked
 *                                   `told`) read as a sound clip from the server; null from it, a clip that does not
 *                                   come in time or cannot be played, and the device's voice reads that narration
 */
export const CLIP_WAIT_MS = 12000; // how long a narration waits for its clip before the device's voice reads it
// The shortest WAV there is (one silent sample): played inside a tap, it lets the page play clips on its own later (iOS).
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
export function createSpeaker(scope = typeof window !== 'undefined' ? window : {}) {
  const synthesis = scope.speechSynthesis ?? null;
  const Utterance = scope.SpeechSynthesisUtterance;
  const supported = Boolean(synthesis && typeof Utterance === 'function');
  let primed = false;
  const voices = () => (supported ? synthesis.getVoices?.() ?? [] : []);
  let volume = 1;
  let passage = null; // round 196: the last utterance of the passage being narrated (round 202: or its run of clips)
  // Round 202: the hosted narrator. `run` numbers what is being read, so a clip that arrives after a stop is dropped.
  let hosted = null;
  let run = 0;
  let tail = Promise.resolve();
  let player = null;
  let clipPlaying = false;
  const playerOf = () => { if (!player && typeof scope.Audio === 'function') { try { player = new scope.Audio(); } catch { player = null; } } return player; };
  const cancel = () => { passage = null; run += 1; tail = Promise.resolve(); clipPlaying = false; try { player?.pause?.(); } catch { /* not playing */ } synthesis.cancel?.(); };
  // One utterance: a character's line in its voice, or (narrator) a run of the narration in the narrator's.
  const utter = ({ text, tag, voice, narrator = false } = {}) => {
    const line = spokenText(text);
    if (!line || !/[\p{L}\p{N}]/u.test(line)) return null;
    const profile = narrator ? narratorProfile : voiceProfile(voice);
    const lang = narrator ? narratorProfile.tag : tag;
    const chosen = pickVoice(voices(), lang, profile);
    const utterance = new Utterance(line);
    // With no voice of the language the browser still gets the tag and may find one itself.
    utterance.lang = chosen?.lang ?? lang ?? '';
    if (chosen) utterance.voice = chosen;
    utterance.pitch = profile.pitch;
    utterance.rate = profile.rate;
    utterance.volume = volume;
    return utterance;
  };
  // Device utterances, one after another; resolves when the last has ended (or at once when there is none).
  const speakAll = (utterances) => new Promise((resolve) => {
    if (!utterances.length) { resolve(); return; }
    const last = utterances.at(-1);
    last.onend = resolve;
    last.onerror = resolve;
    for (const utterance of utterances) synthesis.speak(utterance);
  });
  // One narration as a clip. False when there is none to play, and the device's voice then reads it.
  const playClip = async (text, mine, style = null, who = null) => {
    let timer = null;
    const waited = new Promise((resolve) => { timer = setTimeout(() => resolve(null), CLIP_WAIT_MS); });
    let blob = null;
    try { blob = await Promise.race([Promise.resolve(style ? hosted(text, { style, ...(who ?? {}) }) : hosted(text)).catch(() => null), waited]); } finally { clearTimeout(timer); }
    if (run !== mine) return true; // stopped meanwhile: nothing more to read
    const audio = blob ? playerOf() : null;
    const makeUrl = scope.URL?.createObjectURL;
    if (!audio || typeof makeUrl !== 'function') return false;
    const url = makeUrl.call(scope.URL, blob);
    try {
      const ended = new Promise((resolve) => { audio.onended = () => resolve(true); audio.onerror = () => resolve(false); audio.onpause = () => { if (run !== mine) resolve(true); }; });
      audio.src = url;
      audio.volume = volume;
      clipPlaying = true;
      await audio.play();
      return await ended;
    } catch { return false; } finally {
      if (run === mine) clipPlaying = false;
      try { scope.URL?.revokeObjectURL?.(url); } catch { /* nothing to free */ }
    }
  };
  // Round 202: a reading with told parts: each run of them is one clip, the rest are the device's utterances, in order.
  const sayHosted = (parts, after, isPassage) => {
    const steps = [];
    const all = [];
    for (const part of parts ?? []) {
      const utterance = utter(part);
      if (!utterance) continue;
      all.push(utterance);
      const last = steps.at(-1);
      // The owner (2026-12-05): a told part with a `style` ('dialogue', a character's line in minimalist mode) is a clip
      // of its own, read with that style's notes.
      if (part.told && last?.told && (last.style ?? null) === (part.style ?? null) && !part.style) { last.text += part.text; last.utterances.push(utterance); }
      else steps.push({ told: part.told === true, style: part.style ?? null, who: part.style ? { gender: part.gender ?? null, character: part.character ?? null } : null, text: part.text, utterances: [utterance] });
    }
    if (!steps.length) return [];
    if (!(after && passage)) cancel();
    const mine = run;
    const token = isPassage ? {} : null;
    if (token) passage = token;
    primed = true;
    tail = tail.then(async () => {
      for (const step of steps) {
        if (run !== mine) return;
        const played = step.told && spokenText(step.text).length > 0 ? await playClip(spokenText(step.text), mine, step.style, step.who) : false;
        if (run !== mine) return;
        if (!played) await speakAll(step.utterances);
      }
    }).catch(() => {}).then(() => { if (token && passage === token) passage = null; });
    return all;
  };
  const api = {
    supported,
    /** Round 172: the loudness of each new line, 0 to 1 (the Voice volume times the Master volume). */
    get volume() { return volume; },
    set volume(value) { volume = typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1; },
    /** True while the browser is reading a line aloud (round 127: the music drops under it). */
    get speaking() { return supported && (synthesis.speaking === true || clipPlaying); },
    get hosted() { return hosted; },
    set hosted(value) { hosted = typeof value === 'function' ? value : null; },
    available: (tag) => ofLanguage(voices(), tag).length > 0,
    speak({ text, tag, voice } = {}) {
      return api.say([{ text, tag, voice }])[0] ?? null;
    },
    say(parts, { after = false } = {}) {
      // A line that waits for a passage read as a clip joins the same queue, or it would talk over the clip.
      if (supported && hosted && ((parts ?? []).some((part) => part?.told) || (after && passage && !('text' in passage)))) return sayHosted(parts, after, false);
      const utterances = supported ? (parts ?? []).map(utter).filter(Boolean) : [];
      if (!utterances.length) return [];
      if (!(after && passage)) cancel();
      for (const utterance of utterances) synthesis.speak(utterance);
      primed = true;
      return utterances;
    },
    narrate(parts) {
      if (supported && hosted && (parts ?? []).some((part) => part?.told)) return sayHosted(parts, false, true);
      const utterances = api.say(parts);
      const last = utterances.at(-1);
      if (last) {
        passage = last;
        const done = () => { if (passage === last) passage = null; };
        last.onend = done;
        last.onerror = done;
      }
      return utterances;
    },
    /** Round 196: true while a narrator's passage is still being read. */
    get narrating() { return passage !== null; },
    stop() { if (supported) cancel(); },
    prime() {
      if (!supported || primed) return;
      primed = true;
      const utterance = new Utterance(' ');
      utterance.volume = 0;
      synthesis.speak(utterance);
      if (hosted && playerOf()) { try { player.src = SILENCE; player.play?.()?.catch?.(() => {}); } catch { /* clips fall back to the device's voice */ } }
    },
  };
  return api;
}

// What to tell the player when recognition ends without words, by SpeechRecognition's error codes.
export const LISTEN_PROBLEMS = Object.freeze({
  'not-allowed': 'The microphone is not allowed here. The keyboard\'s own microphone key still works.',
  'service-not-allowed': 'This browser will not listen here (a page opened from the home screen may not). Open the page in Safari, or use the keyboard\'s microphone key.',
  'audio-capture': 'No microphone was found.',
  network: 'The speech service could not be reached.',
  'language-not-supported': 'This browser cannot listen in this language.',
  failed: 'Listening could not start. The keyboard\'s own microphone key still works.',
});

/**
 * Writes what the microphone hears as text, with `scope.SpeechRecognition`.
 *
 *   supported
 *   start({ tag, onText(text, final), onEnd(problem) })   `problem` is a key of LISTEN_PROBLEMS, or null
 *   stop()                                                ends listening; what was heard is kept
 *   listening
 */
export function createListener(scope = typeof window !== 'undefined' ? window : {}) {
  const Recognition = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  const supported = typeof Recognition === 'function';
  let current = null;
  const api = {
    supported,
    get listening() { return current !== null; },
    start({ tag, onText = () => {}, onEnd = () => {} } = {}) {
      if (!supported) { onEnd('failed'); return false; }
      api.stop();
      let recognition;
      try { recognition = new Recognition(); } catch { onEnd('failed'); return false; }
      // Round 184: the microphone needs a 'play-and-record' audio session; the type before it comes back after.
      const before = audioSessionType(scope);
      if (before !== null) setAudioSession('play-and-record', scope);
      const session = { recognition, problem: null, ended: false };
      const end = () => {
        if (session.ended) return;
        session.ended = true;
        if (before !== null) setAudioSession(before, scope);
        if (current === session) current = null;
        onEnd(session.problem);
      };
      recognition.lang = tag ?? '';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const results = [...(event.results ?? [])];
        const text = results.map((result) => result[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' ').trim();
        if (text) onText(text, results.length > 0 && results.every((result) => result.isFinal));
      };
      // 'no-speech' and 'aborted' are a silence and a stop, not problems.
      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') return;
        session.problem = Object.hasOwn(LISTEN_PROBLEMS, event.error) ? event.error : 'failed';
      };
      recognition.onend = end;
      current = session;
      try { recognition.start(); } catch { session.problem = 'failed'; end(); return false; }
      return true;
    },
    stop() {
      const session = current;
      if (!session) return;
      try { session.recognition.stop(); } catch { /* already stopped */ }
    },
  };
  return api;
}

/** The speaker and the listener of this browser, made once. */
let shared = null;
export function browserSpeech() {
  if (!shared) {
    shared = { speaker: createSpeaker(), listener: createListener() };
    shared.speaker.hosted = createNarratorClips(); // round 202
  }
  return shared;
}
