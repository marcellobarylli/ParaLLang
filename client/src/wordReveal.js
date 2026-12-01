// The owner (2026-12-01): "When the multicolour text appears, it should appear sequentially, one word at a time, but
// simultaneously across the 2 languages. That is the spirit of ParaLLang." A colour-matched line and its translation
// (sentences.js) are revealed word by word, both at once: sentence pair by sentence pair, in order, and within a pair
// the two sides spread over the same steps (as many as the longer side has words), so a sentence starts and ends at
// the same moment in both languages whatever their word counts. No React and no timers in this file.

export const WORD_REVEAL = Object.freeze({ ms: 120 }); // one step of the reveal

/** A sentence as its words and the spaces between them, in order: joined, they are the sentence again. */
export function wordTokens(sentence) {
  return String(sentence ?? '').split(/(\s+)/).filter((token) => token !== '');
}

/** How many words a sentence has. */
export const wordCount = (sentence) => wordTokens(sentence).filter((token) => !/^\s+$/.test(token)).length;

/** The reveal of matched sentences ({ native, translation } from pairSentences): each pair's start and length in steps. */
export function revealPlan(pairs) {
  const sentences = [];
  let steps = 0;
  pairs.native.forEach((sentence, index) => {
    const native = wordCount(sentence);
    const translation = wordCount(pairs.translation[index]);
    const length = Math.max(1, native, translation);
    sentences.push({ start: steps, length, native, translation });
    steps += length;
  });
  return { sentences, steps };
}

/** After `step` steps (0: nothing yet), how many words of each sentence show: { native: [...], translation: [...] }. */
export function shownAt(plan, step) {
  const share = (sentence, words) => {
    const into = step - sentence.start;
    if (into <= 0) return 0;
    if (into >= sentence.length) return words;
    return Math.ceil((into * words) / sentence.length);
  };
  return {
    native: plan.sentences.map((sentence) => share(sentence, sentence.native)),
    translation: plan.sentences.map((sentence) => share(sentence, sentence.translation)),
  };
}
