// 2026-12-07 (the owner): the player's own language, the "source": the language of the glosses, translations, notes and
// narration shown beside the language being learned. English, as before, or German.
//
// Content is written in English. For a German game the lines the player reads beside the target are swapped, as the
// YAML is read, for their German in content/sources/de.json (one dictionary: English text -> German text, shared by
// every pack). Only the fields named below are swapped, so target-language text is never touched. A pack whose
// `glosses` are already the source's (the English pack is glossed in German) keeps its own lines; the shared files
// (curriculum skeleton, world, narration) are swapped for every German game. A line with no German in the dictionary
// stays English (`node tools/source_glossary.mjs de` lists them).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const SOURCE_LANGUAGES = Object.freeze({
  en: Object.freeze({ code: 'en', name: 'English', tag: 'en-GB' }),
  de: Object.freeze({ code: 'de', name: 'German', tag: 'de-DE' }),
});
export const DEFAULT_SOURCE = 'en';

export function sourceLanguage(code) {
  return SOURCE_LANGUAGES[code] ?? null;
}

// The sources a pack can be played from: its own glossing language first (the pack's `glosses`, English by default),
// then German for an English-glossed pack; never the target itself (no German from German, no English from English).
export function sourcesForPack(language) {
  const own = language.glosses ?? 'en';
  return [own, ...(own === 'en' ? ['de'] : [])].filter((code) => code !== language.code && SOURCE_LANGUAGES[code]);
}

// A service's key, which also names its saves' folder: the target's code alone for an English game (the saves and
// requests of every game before 2026-12-07), `<target>_from_<source>` otherwise (`it_from_de`).
export function gameKey(target, source = DEFAULT_SOURCE) {
  return source === DEFAULT_SOURCE ? target : `${target}_from_${source}`;
}

// The fields swapped, as key paths. `#` is any array index, `*` any key, `**` any number of keys.
const PACK_RULES = [
  [/^languages\/[^/]+\/vocabulary\//, ['entries.#.accepted_translations.#', 'entries.#.example.english', 'entries.#.note']],
  [/^languages\/[^/]+\/curriculum\//, ['vocabulary.*.en.#', 'vocabulary.*.ex.1', 'vocabulary.*.n', 'grammar.*']],
  [/^languages\/[^/]+\/encounters\//, [
    'objectives.#.prompt', 'companion_briefing.#', 'resolved_message', 'revelation.text',
    'containment_file.class', 'containment_file.virulence', 'containment_file.harm', 'containment_file.incubation',
    'containment_file.vector', 'containment_file.containment', 'containment_file.notes.#',
    'containment_file.annex.title', 'containment_file.annex.redaction', 'containment_file.annex.translation',
    'containment_file.annex.exposure_note', 'containment_file.annex.glossary.#.meaning',
  ]],
  [/^languages\/[^/]+\/lore\//, ['**.translation', '**.meaning', '**.title', '**.found', '**.where']],
  [/^languages\/[^/]+\/language\.yaml$/, ['follower_lines.*.translation']],
];
const SHARED_RULES = [
  [/^curriculum\//, ['name', 'can_do', 'units.#.title', 'units.#.can_do', 'units.#.grammar', 'units.#.lessons.#.title', 'units.#.lessons.#.objectives.#.ask']],
  [/^world\/locations\//, ['name', 'description']],
  [/^world\/atlas\.yaml$/, ['**.name', '**.description']],
  [/^narration\/passages\.yaml$/, ['passages.#.text']],
  [/^narration\/onboarding\.yaml$/, ['title', 'statement', 'notes.#', 'begin_label']],
];

export const SOURCE_RULES = Object.freeze({ pack: PACK_RULES, shared: SHARED_RULES });

function matches(pattern, path) {
  if (!pattern.length) return !path.length;
  const [head, ...rest] = pattern;
  if (head === '**') return path.some((_, index) => matches(rest, path.slice(index))) || matches(rest, path.slice(path.length));
  if (!path.length) return false;
  const [step, ...more] = path;
  const fits = head === '*' ? typeof step === 'string' : head === '#' ? typeof step === 'number' : head === step;
  return fits && matches(rest, more);
}

// The patterns that apply to a file (its path relative to content/), for a game in `source` of a pack glossed in
// `glosses`; empty when nothing is swapped.
export function rulesFor(relativePath, { source, glosses = 'en' }) {
  if (!source || source === 'en') return [];
  const shared = SHARED_RULES.filter(([test]) => test.test(relativePath)).flatMap(([, patterns]) => patterns);
  const pack = glosses === source ? [] : PACK_RULES.filter(([test]) => test.test(relativePath)).flatMap(([, patterns]) => patterns);
  return [...shared, ...pack].map((pattern) => pattern.split('.').map((step) => (/^\d+$/.test(step) ? Number(step) : step)));
}

// Every string of `document` a pattern names, with its path (for the glossary tool).
export function swappable(document, patterns) {
  const found = [];
  const walk = (value, path) => {
    if (typeof value === 'string') { if (patterns.some((pattern) => matches(pattern, path))) found.push({ path, text: value }); return; }
    if (Array.isArray(value)) value.forEach((item, index) => walk(item, [...path, index]));
    else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) walk(item, [...path, key]);
  };
  walk(document, []);
  return found;
}

// `document` with the named strings swapped through `glossary` (a Map). The YAML's own objects are changed in place.
export function swapDocument(document, patterns, glossary) {
  if (!patterns.length || !glossary) return document;
  const walk = (value, path) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (typeof item === 'string') { if (patterns.some((pattern) => matches(pattern, [...path, index]))) value[index] = glossary.get(item.trim()) ?? item; }
        else walk(item, [...path, index]);
      });
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (typeof item === 'string') { if (patterns.some((pattern) => matches(pattern, [...path, key]))) value[key] = glossary.get(item.trim()) ?? item; }
        else walk(item, [...path, key]);
      }
    }
  };
  walk(document, []);
  return document;
}

const glossaries = new Map();
// The dictionary of a source (content/sources/<code>.json), or null for English or a source with none.
export function loadGlossary(contentDir, source) {
  if (!source || source === 'en') return null;
  const path = resolve(contentDir, 'sources', `${source}.json`);
  const key = path;
  if (!glossaries.has(key)) {
    glossaries.set(key, existsSync(path) ? new Map(Object.entries(JSON.parse(readFileSync(path, 'utf8'))).map(([english, text]) => [english.trim(), text])) : new Map());
  }
  return glossaries.get(key);
}
