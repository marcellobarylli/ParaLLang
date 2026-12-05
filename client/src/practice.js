// Round 129: beginner mode's practice. After a corrected answer the player may say or type the corrected sentence.
// The app compares the two itself: nothing is sent, so it costs no time and no heart, and cannot hold the player back.

/** A sentence as it is compared: no case, no accents, no punctuation, single spaces; ß as ss (round 240). */
export const foldSentence = (text) => String(text ?? '')
  .normalize('NFD').replace(/\p{M}+/gu, '')
  .toLowerCase()
  .replace(/ß/gu, 'ss')
  .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/** True when `attempt` is the sentence `wanted`, whatever its case, accents and punctuation. */
export const sameSentence = (attempt, wanted) => foldSentence(attempt) !== '' && foldSentence(attempt) === foldSentence(wanted);

/** The words of `wanted` that `attempt` does not have at the same place, as the player should look at them. */
export function differingWords(attempt, wanted) {
  const got = foldSentence(attempt).split(' ');
  const shown = String(wanted ?? '').trim().split(/\s+/);
  return shown.filter((word, index) => foldSentence(word) !== '' && foldSentence(word) !== got[index]);
}

// 2026-12-05 (the owner): the practice is checked, tolerantly. Round 201's "You probably said it right" for every
// try is gone. A try is compared word by word: a word with a slip of a letter or two (a microphone's mishearing, an
// ending) still counts as the word, and one word in five may be wrong, added or left out. Anything more
// and the try is not yet right, and the words to look at are named.

/** Letters changed, added or left out between two words. */
export function letterDistance(a, b) {
  const x = [...a]; const y = [...b];
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= y.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    row = next;
  }
  return row[y.length];
}

/** Whether `heard` is `word` with no more than a slip: one letter in a short word, two from six letters on. */
export const nearWord = (heard, word) => heard === word || letterDistance(heard, word) <= ([...word].length >= 6 ? 2 : [...word].length >= 3 ? 1 : 0);

/**
 * The verdict on a try at `wanted`: 'right' (word for word), 'close' (only slips) or 'off', with `look`, the words of
 * `wanted` (as written) that were missed or said wrong, in order.
 */
export function practiceVerdict(attempt, wanted) {
  const got = foldSentence(attempt).split(' ').filter(Boolean);
  const shown = String(wanted ?? '').trim().split(/\s+/).filter((word) => foldSentence(word) !== '');
  const want = shown.map(foldSentence);
  if (!got.length) return { verdict: 'off', look: [] };
  if (got.join(' ') === want.join(' ')) return { verdict: 'right', look: [] };
  // The words aligned: a word kept as it is costs nothing, a slip a little, a word wrong, added or left out one.
  const n = want.length; const m = got.length;
  const cost = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i += 1) cost[i][0] = i;
  for (let j = 0; j <= m; j += 1) cost[0][j] = j;
  const pair = (i, j) => (want[i] === got[j] ? 0 : nearWord(got[j], want[i]) ? 0.25 : 1.2);
  for (let i = 1; i <= n; i += 1) for (let j = 1; j <= m; j += 1) cost[i][j] = Math.min(cost[i - 1][j] + 1, cost[i][j - 1] + 1, cost[i - 1][j - 1] + pair(i - 1, j - 1));
  const look = [];
  let added = 0; let missed = 0; let wrong = 0;
  for (let i = n, j = m; i > 0 || j > 0;) {
    if (i > 0 && j > 0 && cost[i][j] === cost[i - 1][j - 1] + pair(i - 1, j - 1)) {
      const p = pair(i - 1, j - 1);
      if (p > 0) look.unshift(shown[i - 1]);
      if (p > 0.5) wrong += 1;
      i -= 1; j -= 1;
    } else if (i > 0 && cost[i][j] === cost[i - 1][j] + 1) { look.unshift(shown[i - 1]); missed += 1; i -= 1; }
    else { added += 1; j -= 1; }
  }
  const forgiven = Math.floor(n / 5); // one word wrong, added or left out in every five
  return { verdict: wrong + added + missed <= forgiven ? 'close' : 'off', look };
}
