// The owner (2026-12-05): two switches in the web client's Settings, sent with every request as X-ParaLLang-Style.
//
//   minimalist   on by default: no narration, only the characters' dialogue. The narrator's paragraph and footnote
//                are not shown (the model writes only a bare stage direction, and the dialogue carries the scene), the
//                characters' lines are read in the hosted voice, and guidebook entries marked `narration` are not
//                entered.
//   absurdist    off by default: the Pratchett manner (rounds 007 and 128), in which the characters' lines often make
//                no literal sense. Off, they talk as real people do, and their trade, place and day still show.
//
// The header holds one word for each: `minimalist` or `narrated`, and `absurdist` or `plain`. A request without it
// (the iPhone app, a page from before this change) is played as before: narrated and absurdist.
import { currentRequest } from './request-context.js';

export const STYLE_HEADER = 'X-ParaLLang-Style';
const WORDS = Object.freeze({ minimalist: ['minimalist', true], narrated: ['minimalist', false], absurdist: ['absurdist', true], plain: ['absurdist', false] });

/** The header's value as { minimalist, absurdist }, or null when it holds neither switch. */
export function parseStyle(value) {
  if (typeof value !== 'string') return null;
  const style = {};
  for (const word of value.toLowerCase().split(/[\s,;]+/)) {
    if (Object.hasOwn(WORDS, word)) { const [key, on] = WORDS[word]; style[key] = on; }
  }
  if (!Object.keys(style).length) return null;
  return { minimalist: style.minimalist === true, absurdist: style.absurdist !== false };
}

/** The style of the request being served, or null (played as before). */
export const requestStyle = () => currentRequest()?.style ?? null;
export const isMinimalist = (style = requestStyle()) => style?.minimalist === true;
export const isAbsurdist = (style = requestStyle()) => style?.absurdist !== false;
