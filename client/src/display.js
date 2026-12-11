// Round 117: display preferences of this browser. They are stored apart from the server URL and the access token
// (api/settings.js), because saving those reconnects and a change here must not.
//
// panelOpacity: how opaque the text panels over the 3D level are, 0 (only the text) to 1 (the level hidden).
// beginner (round 129): whether answers are graded in beginner mode (a mistake is corrected for a heart). On unless switched off.
// music (round 127): whether the ambient music plays. On unless switched off.
// voices (round 126): whether the characters read their new lines aloud. On unless switched off.
// narrator (round 196): whether the narrator reads the narration aloud too (with voices on). On unless switched off.
// narratorVoice (round 208): the hosted narrator's voice, one of NARRATOR_VOICES. Algenib unless picked (round 209; Charon before).
// tiltLook (round 125): whether the phone's orientation turns the camera's look at a site. Off unless switched on.
// light (round 153): whether answers go unchecked: the character works out what was meant and replies.
//   Round 198: on unless strict checking is chosen from this round on, which `strict` records: a display saved
//   before it held `light: false` for everyone, as the default of its day, and is read as light.
//   2026-12-05 (the owner): strict again by default, for every game, since strict checking is the duel's: light is
//   only a choice made from this day on, which `checking: 'light'` records (`strict` is no longer read).
// volume (round 163): the Audio sliders, { master, music, effects, voice }, each 0 to 1. Effects are the rain, the
//   thunder and the other sounds of the place; voice is the characters reading aloud. All at 1 unless moved.
// streamlined (round 173): on Journathan Returns, each unit is one conversation and finishing it completes the unit; the
//   server keeps it on the road (POST /api/road/mode). On unless switched off.
// follow (round 190): whether a character's new reply is brought to the top of the conversation panel. On unless
//   switched off (off, the panel stays where the player left it, round 140).
// glitch (round 205): whether the wind may tear the legacy dungeons' leaves into shards (levelView.js). Off unless switched on.
// Word Pop 3D (2026-12-05, the owner): the wait mode 'throw' (scene/wordThrow.js): the words are thrown at a placard on the
//   character's chest in a duel; where there is none, Word Pop is played.
// classicGames (2026-12-06): the minigames' old look (the placard on the chest, cream answer boxes), a developer switch.
// cloaks (2026-12-05): whether the road's characters are the cloaked stand-ins of round 144. Off unless switched on;
//   off, each is a mannequin dressed from the wardrobe (aesthetic wardrobe.js).
// dev (round 213): developer mode: Settings shows "Developer", with a jump to any unit of the curriculum. Off unless switched on.
// breathing (round 214): whether anything is played over the conversation panel while a reply is awaited ("While you
//   wait" in Settings is "Nothing" when it is false). On unless switched off. It replaces round 203's `waitGame`.
// waitMode (round 227): what is played while a reply is awaited, 'meditation' (the breathing, breath.js; the default)
//   or 'invaders' (the shooting game of round 203, waitGame.js). Read only while `breathing` is on.
//   Round 228: 'pop' (Word Pop, wordPop.js) is added and is the default. It is stored as `wait`: a `waitMode` of
//   'meditation' kept by round 227 was its default, not a choice, and reads as the new default; 'invaders' is kept.
//   2026-12-05 (the owner): 'slash' (Word Slash, scene/wordSlash.js) is the default, Word Pop where there is no duel. It
//   is stored as `waitPick`; a `wait` of 'pop' was the default of its day and reads as the new one.
// wordReveal (2026-12-01, the owner): whether a character's new line and its translation appear one word at a time,
//   in both languages together (wordReveal.js). On unless switched off.
// minimalist (the owner, 2026-12-05): no narration, only the characters' dialogue: the narrator's paragraphs are not
//   shown or read, and the characters' lines are read by the hosted voice that read the narration. On unless switched off.
// absurdist (the owner, 2026-12-05): the characters talk in the Pratchett manner, which often makes no literal sense.
//   Off unless switched on: off, they talk as real people do. Both go to the server as X-ParaLLang-Style (styleHeader).
// immersion (round 148): the share of a character's lines in the language being learned, 0.1 to 1. 1 unless moved.
import { browserStorage } from './api/settings.js';

export const NARRATOR_VOICES = Object.freeze([
  { id: 'Algenib', label: 'Algenib (gravelly)' },
  { id: 'Charon', label: 'Charon (the storyteller)' },
  { id: 'Gacrux', label: 'Gacrux (mature, female)' }, // 2026-12-05: Google lists Gacrux as female
  { id: 'Sulafat', label: 'Sulafat (warm, female)' },
  { id: 'Vindemiatrix', label: 'Vindemiatrix (gentle, female)' },
  { id: 'Aoede', label: 'Aoede (breezy, female)' },
]);
export const narratorVoiceOf = (value) => (NARRATOR_VOICES.some((each) => each.id === value) ? value : NARRATOR_VOICES[0].id);

export const WAIT_MODES = Object.freeze([
  { id: 'slash', label: 'Word Slash' }, // 2026-12-05 (the owner): in a duel, the default; Word Pop where there is none
  { id: 'pop', label: 'Word Pop' },
  { id: 'throw', label: 'Word Pop 3D' }, // 2026-12-05 (the owner): in a duel; Word Pop where there is none
  { id: 'meditation', label: 'Meditation' },
  { id: 'invaders', label: 'Space Invaders' },
]);
export const waitModeOf = (value) => (WAIT_MODES.some((each) => each.id === value) ? value : WAIT_MODES[0].id);
/**
 * The stored choice: `waitPick` (2026-12-05); else round 228's `wait` unless it was Word Pop, which every display saved
 * held as the default of its day and now reads as the new default; else round 227's `waitMode` when it was Space Invaders.
 */
const storedWaitMode = (stored) => waitModeOf(stored?.waitPick ?? (stored?.wait && stored.wait !== 'pop' ? stored.wait : null) ?? (stored?.waitMode === 'invaders' ? 'invaders' : null));

export const DISPLAY_KEY = 'parallang.display';
export const PANEL_OPACITY = Object.freeze({ min: 0, max: 1, step: 0.05, default: 0.45 });

/** A number on the slider's scale: clamped, rounded to the step; the default for anything that is not a number. */
export function clampPanelOpacity(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return PANEL_OPACITY.default;
  const stepped = Math.round(number / PANEL_OPACITY.step) * PANEL_OPACITY.step;
  return Math.round(Math.min(PANEL_OPACITY.max, Math.max(PANEL_OPACITY.min, stepped)) * 100) / 100;
}

// Round 177: `immersionAuto` (on by default, and for a display saved before it): the characters speak the stage's share
// of the language; the slider's share applies once it is moved.
export const IMMERSION = Object.freeze({ min: 0.1, max: 1, step: 0.1, default: 1 });

/** A share on the slider's scale: clamped, rounded to the step; the default (all of it) for anything that is not a number. */
export function clampImmersion(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return IMMERSION.default;
  const stepped = Math.round(number / IMMERSION.step) * IMMERSION.step;
  return Math.round(Math.min(IMMERSION.max, Math.max(IMMERSION.min, stepped)) * 100) / 100;
}

// Round 177: the share sent with a start or an answer: null (the stage's share, the server's own) while the share
// follows the learner's level.
export const immersionOf = (state) => (state?.display?.immersionAuto !== false ? null : clampImmersion(state?.display?.immersion));

// Round 216: the learner's own account of their level, asked on a new game's title. Three tiers after the CEFR's
// beginner bands (nothing yet; A1, a few phrases; A2 and up, basic sentences). Each sets the characters' share of the
// language: low but not zero, half, all of it (with the translation under each line, as at 100%).
// 2026-12-11 (the owner): two levels. Never spoken it: half of each line in the language; anything else: every line.
// A game that said "I can say a couple of things" ('some', half) counts as having spoken it (`levelOf`).
export const LEVELS = Object.freeze([
  { id: 'new', share: 0.5, label: "I've never spoken it", note: 'Half of each line in the language.' },
  { id: 'basic', share: 1, label: "I've spoken it before", note: 'Every line in the language, translation under it.' },
]);
export const levelOf = (id) => (id === 'some' ? 'basic' : LEVELS.some((entry) => entry.id === id) ? id : null);

// 2026-12-06 (the owner): the player's class, asked on a new game's title after the level and changed from the menu's
// Class. Each is a weapon in the duel and the game played while a reply is awaited there: the Knight (the game as it
// was) fights with the sword and plays Word Slash; the Ninja throws shurikens, dodges the character's blow, and plays
// Word Pop 3D with shuriken answers; the Monk (2026-12-11) breathes and fills hearts. A game begun before classes is a
// Knight's. The mini games are the class's: Settings'
// "While you wait" is gone, so `waitMode` and `breathing` below are no longer read by the game.
export const CLASSES = Object.freeze([
  Object.freeze({ id: 'knight', label: 'Knight', weapon: 'sword', game: 'slash', note: 'Speed-based sword fighting.' }), // 2026-12-11 (the owner)
  Object.freeze({ id: 'ninja', label: 'Ninja', weapon: 'shuriken', game: 'throw', note: 'Precision shuriken throwing.' }), // 2026-12-11 (the owner)
  // 2026-12-11 (the owner): the Monk fights nobody. Its meetings are in harmony: nobody loses a heart, and both sides'
  // fill with a turmeric glow (the server's `harmony`). It breathes while it waits (BreathGame), and a perfect breath
  // fills half a heart.
  Object.freeze({ id: 'monk', label: 'Monk', weapon: 'none', game: 'breath', harmony: true, note: 'Choose Peace.' }), // 2026-12-11 (the owner)
]);
export const DEFAULT_CLASS = 'knight';
export const classOf = (id) => (CLASSES.some((entry) => entry.id === id) ? id : null);
export const classEntry = (id) => CLASSES.find((entry) => entry.id === id) ?? CLASSES[0];

export const VOLUME = Object.freeze({ min: 0, max: 1, step: 0.05, default: 1 });
export const VOLUME_CHANNELS = Object.freeze(['master', 'music', 'effects', 'voice']);
// 2026-12-06 (the owner): the voice's volume is 70 unless moved. A saved voice at 100 from before (`voiceAt70` not yet
// saved: the slider was never moved from the old default) is set to 70 once.
export const VOLUME_DEFAULTS = Object.freeze({ master: 1, music: 1, effects: 1, voice: 0.7 });

/** A volume on the slider's scale: clamped, rounded to the step; `fallback` (full) for anything that is not a number. */
export function clampVolume(value, fallback = VOLUME.default) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return fallback;
  const stepped = Math.round(number / VOLUME.step) * VOLUME.step;
  return Math.round(Math.min(VOLUME.max, Math.max(VOLUME.min, stepped)) * 100) / 100;
}
/** All four volumes, each clamped. */
export const volumesOf = (volume) => Object.fromEntries(VOLUME_CHANNELS.map((channel) => [channel, clampVolume(volume?.[channel], VOLUME_DEFAULTS[channel])]));
const storedVolumes = (stored) => {
  const volume = volumesOf(stored?.volume);
  if (stored?.voiceAt70 !== true && volume.voice === 1) volume.voice = VOLUME_DEFAULTS.voice;
  return volume;
};

export function loadDisplay(storage = browserStorage()) {
  let stored = null;
  try { stored = JSON.parse(storage?.getItem?.(DISPLAY_KEY) ?? 'null'); } catch { stored = null; }
  return { panelOpacity: clampPanelOpacity(stored?.panelOpacity), tiltLook: stored?.tiltLook === true, voices: stored?.voices !== false, narrator: stored?.narrator !== false, narratorVoice: narratorVoiceOf(stored?.narratorVoice), music: stored?.music !== false, beginner: stored?.beginner !== false, immersion: clampImmersion(stored?.immersion), immersionAuto: stored?.immersionAuto !== false, level: levelOf(stored?.level), light: stored?.checking === 'light', checking: stored?.checking === 'light' ? 'light' : 'strict', streamlined: stored?.streamlined !== false, follow: stored?.follow !== false, wordReveal: stored?.wordReveal !== false, minimalist: stored?.minimalist !== false, absurdist: stored?.absurdist === true, breathing: stored?.breathing !== false, waitMode: storedWaitMode(stored), glitch: stored?.glitch === true, cloaks: stored?.cloaks === true, classicGames: stored?.classicGames === true, dev: stored?.dev === true, volume: storedVolumes(stored) };
}

export function saveDisplay(display, storage = browserStorage()) {
  const value = { panelOpacity: clampPanelOpacity(display?.panelOpacity), tiltLook: display?.tiltLook === true, voices: display?.voices !== false, narrator: display?.narrator !== false, narratorVoice: narratorVoiceOf(display?.narratorVoice), music: display?.music !== false, beginner: display?.beginner !== false, immersion: clampImmersion(display?.immersion), immersionAuto: display?.immersionAuto !== false, level: levelOf(display?.level), light: display?.light === true, checking: display?.light === true ? 'light' : 'strict', streamlined: display?.streamlined !== false, follow: display?.follow !== false, wordReveal: display?.wordReveal !== false, minimalist: display?.minimalist !== false, absurdist: display?.absurdist === true, breathing: display?.breathing !== false, waitMode: waitModeOf(display?.waitMode), glitch: display?.glitch === true, cloaks: display?.cloaks === true, classicGames: display?.classicGames === true, dev: display?.dev === true, volume: volumesOf(display?.volume) };
  try { storage?.setItem?.(DISPLAY_KEY, JSON.stringify({ ...value, waitPick: value.waitMode, voiceAt70: true })); } catch { /* private mode: kept for this page only */ }
  return value;
}

/** The owner (2026-12-05): the two switches as the server reads them (server/src/style.js). */
export const styleHeader = (display) => `${display?.minimalist !== false ? 'minimalist' : 'narrated'} ${display?.absurdist === true ? 'absurdist' : 'plain'}`;
