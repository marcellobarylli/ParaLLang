import { SENTENCE_COLOURS } from '../sentences.js';
import { wordTokens } from '../wordReveal.js';

/**
 * A line as coloured sentences. `sentences` is the matched list from `pairSentences` (or null: the text shows plain).
 * The same index in the line and in its translation gets the same colour.
 *
 * While the line is being revealed (wordReveal.js), `shown` holds how many words of each sentence show. The others
 * keep their place: `pending` 'hide' leaves them blank, 'plain' leaves them in the text's own colour, uncoloured (a
 * line that was read before its translation came).
 */
export default function SentenceText({ text, sentences = null, shown = null, pending = 'hide', className = undefined, lang = undefined, role = undefined }) {
  return (
    <p className={className} lang={lang} role={role}>
      {sentences
        ? sentences.map((sentence, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index} className="sentence" data-sentence={index % SENTENCE_COLOURS.length}>{index > 0 ? ' ' : ''}{shown ? revealing(sentence, shown[index] ?? 0, pending) : sentence}</span>
        ))
        : text}
    </p>
  );
}

// The sentence's words, the first `count` shown and the rest pending.
function revealing(sentence, count, pending) {
  let words = 0;
  return wordTokens(sentence).map((token, index) => {
    if (/^\s+$/.test(token)) return token;
    words += 1;
    // eslint-disable-next-line react/no-array-index-key
    return words <= count ? <span key={index} className="word">{token}</span> : <span key={index} className={`word word-${pending}`}>{token}</span>;
  });
}
