// 2026-12-07 (the owner): the German (or another source's) dictionary of the lines shown beside the target
// (server/src/source-language.js). Lists every English line the swap rules name, in every pack glossed in English
// and in the shared files, and says which have no entry in content/sources/<code>.json.
//   node tools/source_glossary.mjs de              coverage, and the first lines missing
//   node tools/source_glossary.mjs de --missing F  writes the missing lines to F (a JSON list of { text, where })
//   node tools/source_glossary.mjs de --merge F... adds the translations in F (JSON objects, English -> German)
//   node tools/source_glossary.mjs de --prune      drops entries no line uses any more
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import yaml from 'js-yaml';
import { rulesFor, sourcesForPack, swappable } from '../server/src/source-language.js';

const source = process.argv[2];
if (!source || source === 'en') { console.error('usage: node tools/source_glossary.mjs <source code other than en> [--missing FILE | --merge FILE... | --prune]'); process.exit(2); }
const contentDir = resolve(import.meta.dirname, '..', 'content');
const dictionaryPath = join(contentDir, 'sources', `${source}.json`);
const dictionary = existsSync(dictionaryPath) ? JSON.parse(readFileSync(dictionaryPath, 'utf8')) : {};

const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));
const languageOf = (code) => yaml.load(readFileSync(join(contentDir, 'languages', code, 'language.yaml'), 'utf8'));
const glossesOf = (code) => languageOf(code).glosses ?? 'en';
// A pack that cannot be played from this source (German is not learned from German) needs none of its lines.
const playable = (code) => sourcesForPack(languageOf(code)).includes(source);
const lines = new Map(); // English text -> where it was first found
for (const file of walk(contentDir).filter((path) => path.endsWith('.yaml'))) {
  const rel = relative(contentDir, file).split('\\').join('/');
  const pack = rel.match(/^languages\/([^/]+)\//)?.[1];
  if (pack && !playable(pack)) continue;
  const patterns = rulesFor(rel, { source, glosses: pack ? glossesOf(pack) : 'en' });
  if (!patterns.length) continue;
  for (const { path, text } of swappable(yaml.load(readFileSync(file, 'utf8')), patterns)) {
    const key = text.trim();
    if (key && !lines.has(key)) lines.set(key, `${rel}: ${path.join('.')}`);
  }
}
const missing = [...lines].filter(([text]) => !(text in dictionary));

const save = (entries) => writeFileSync(dictionaryPath, `${JSON.stringify(Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))), null, 1)}\n`);
const flag = process.argv[3];
if (flag === '--missing') {
  writeFileSync(process.argv[4], `${JSON.stringify(missing.map(([text, where]) => ({ text, where })), null, 1)}\n`);
  console.log(`${missing.length} lines missing, written to ${process.argv[4]}`);
} else if (flag === '--merge') {
  let added = 0;
  for (const file of process.argv.slice(4)) {
    for (const [english, text] of Object.entries(JSON.parse(readFileSync(file, 'utf8')))) {
      if (lines.has(english.trim()) && typeof text === 'string' && text.trim()) { dictionary[english.trim()] = text.trim(); added += 1; }
    }
  }
  save(dictionary);
  console.log(`${added} entries merged; ${[...lines.keys()].filter((text) => !(text in dictionary)).length} lines still missing`);
} else if (flag === '--prune') {
  const kept = Object.fromEntries(Object.entries(dictionary).filter(([english]) => lines.has(english)));
  save(kept);
  console.log(`${Object.keys(dictionary).length - Object.keys(kept).length} unused entries dropped`);
} else {
  console.log(`${lines.size} lines, ${lines.size - missing.length} with ${source}, ${missing.length} missing`);
  for (const [text, where] of missing.slice(0, 10)) console.log(`  ${where}: ${JSON.stringify(text).slice(0, 100)}`);
  process.exitCode = missing.length ? 1 : 0;
}
