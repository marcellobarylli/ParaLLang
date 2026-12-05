// Round 196: the narrator reads aloud. The narration is English with a few words of the language being learned in
// it; the narrator's storyteller voice reads the English (speech.js NARRATOR) and the language's plain voice says the
// words, so they are heard as they should sound. Two kinds of narration are read:
//
//   a passage    the narrator's written passage while the camera walks (Narration.jsx): its `truth` segments are in
//                the language (`lang`), the rest is English. Read once, when it is first shown.
//   a narrative  the italic line before a character's reply (NarrativeText.jsx): `narrativeWords` are the words in
//                the language. Read before the reply, in the same queue.
//
// Both follow "Character voices" and "Narrator reads aloud" in Settings.
// Round 202: every part of a narration is marked `told`. Where the server has a hosted voice the speaker reads the
// told parts of a narration as one clip in that voice, the words of the language included; without one it reads
// them part by part with the device's voices, as before.
import { useEffect } from 'react';
import { narrativePieces } from './components/NarrativeText.jsx';
import { browserSpeech } from './speech.js';

// Neighbouring parts in the same voice become one, so the narrator reads a sentence in one breath.
const joined = (parts) => {
  const out = [];
  for (const part of parts) {
    const last = out.at(-1);
    if (last && last.narrator === part.narrator && last.tag === part.tag) last.text += part.text;
    else out.push({ ...part });
  }
  return out;
};

/** The parts of a written passage ({ segments }), in the narrator's voice and the language's (`tag`). */
export const passageParts = (narration, tag) => joined((narration?.segments ?? []).map((segment) => (segment.kind === 'truth'
  ? { text: segment.text, narrator: false, tag: segment.lang ?? tag, told: true }
  : { text: segment.text, narrator: true, tag: null, told: true })));

/** The parts of a line's narrative, its listed words in the language (`tag`). */
export const narrativeParts = (narrative, words, tag) => joined(narrativePieces(narrative, words).map((piece) => (typeof piece === 'string'
  ? { text: piece, narrator: true, tag: null, told: true }
  : { text: piece.word, narrator: false, tag, told: true })));

/** Whether the narrator reads: "Character voices" on, "Narrator reads aloud" not switched off, and not minimalist. */
export const narratorOn = (display) => display?.voices !== false && display?.narrator !== false && display?.minimalist === false;
/** The owner (2026-12-05): minimalist mode, on unless switched off: no narration, only the dialogue. */
export const minimalistOn = (display) => display?.minimalist !== false;
/**
 * A character's line as it is read: in minimalist mode by the hosted voice that read the narration (`told`, with the
 * dialogue's notes), the character's own device voice reading it where there is none; otherwise in the device voice.
 */
export const linePart = (text, tag, voice, display, name = null) => (minimalistOn(display) && display?.voices !== false
  ? { text, tag, voice, told: true, style: 'dialogue', gender: genderOf(voice), character: name }
  : { text, tag, voice });
/** 2026-12-05: the character's sex, for the hosted voice: the sheet's `gender`, or a female or male kind; else null. */
export const genderOf = (voice) => voice?.gender ?? (voice?.kind === 'female' || voice?.kind === 'male' ? voice.kind : null);

// The passage read last, so a caption shown again (the same walk, the road read again) is not read twice.
let lastPassage = null;

/**
 * Reads a passage once when it is shown. `key` says which showing it is (the site walked to), so the same passage on
 * another walk is read again.
 */
export function useReadPassage(narration, key, { on, tag, speaker = browserSpeech().speaker }) {
  const text = (narration?.segments ?? []).map((segment) => segment.text).join('');
  useEffect(() => {
    if (!on || !text || !speaker.supported) return;
    const id = `${key}|${text}`;
    if (id === lastPassage) return;
    lastPassage = id;
    speaker.narrate(passageParts(narration, tag));
  }, [on, key, text, tag]);
}
