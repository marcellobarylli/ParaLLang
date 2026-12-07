// Round 240: German, the sixth language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameContent, worldFor } from '../src/content-loader.js';
import { matchCanonicalVocabulary, normalizeAnswer, vocabularyFormConflicts } from '../src/language-engine.js';
import { sameLetters } from '../src/learning-service.js';
import { buildGradingMessages, buildNarrationMessages } from '../src/llm/prompt-builder.js';

const german = loadGameContent({ language: 'de' });
const italian = loadGameContent({ language: 'it' });

test('the German pack loads whole, in German, with no form shared between two entries', () => {
  assert.deepEqual(german.language, { code: 'de', name: 'German', tag: 'de-DE', source: { code: 'en', name: 'English', tag: 'en-GB' } });
  assert.deepEqual(vocabularyFormConflicts(german.vocabulary.entries), []);
  assert.deepEqual(vocabularyFormConflicts(german.curriculum.vocabulary.entries), []);
  assert.deepEqual([...german.encounters.keys()].sort(), [...italian.encounters.keys()].sort(), 'the same encounters as the other packs');
  assert.deepEqual(german.curriculum.units.map((unit) => unit.id), italian.curriculum.units.map((unit) => unit.id), 'the same curriculum');
  assert.deepEqual([...german.curriculum.lessonsById.keys()].sort(), [...italian.curriculum.lessonsById.keys()].sort(), 'the same lessons');
});

test('no Italian is left in the German pack', () => {
  const text = JSON.stringify([...german.encounters.values()]) + JSON.stringify(german.vocabulary.entries) + JSON.stringify(german.curriculum.vocabulary.entries);
  for (const word of ['caffè', 'grazie', 'Treccani', 'Italian', '-it-v1', 'buongiorno']) assert.ok(!text.includes(word), word);
});

test('German matching: ß as ss, umlauts without dots, low quotes', () => {
  const entries = [
    { id: 'strasse', surface_variants: ['Straße', 'die Straße'] },
    { id: 'muede', surface_variants: ['müde', 'muede'] },
  ];
  const ids = (text) => matchCanonicalVocabulary(text, entries).map((match) => match.id);
  assert.deepEqual(ids('Die Strasse ist lang.'), ['strasse'], 'ss typed for ß');
  assert.deepEqual(ids('DIE STRAẞE'), ['strasse'], 'the capital ẞ');
  assert.deepEqual(ids('Ich bin mude.'), ['muede'], 'ü typed as u');
  assert.deepEqual(ids('Ich bin muede.'), ['muede'], 'ü typed as ue');
  const [street] = matchCanonicalVocabulary('Eine Straße.', entries);
  assert.equal(street.excerpt, 'Straße', 'the excerpt is the source text, whatever the fold');
  assert.equal(normalizeAnswer('„Hallo“, sagte er.'), 'hallo sagte er');
  assert.equal(normalizeAnswer('Grüße', { stripAccents: true }), 'grusse');
  assert.ok(sameLetters('Viele Grusse aus der Strasse.', 'Viele Grüße aus der Straße.'), 'ß is a spelling, not a mistake');
});

test('German prompts carry no writing rule, and the road acts as Bavaria', () => {
  assert.equal(german.language.writing, undefined);
  const shared = { language: german.language, objectives: german.encounter.objectives, vocabularyById: german.vocabularyById };
  const narration = buildNarrationMessages({ ...shared, character: german.character, styleGuide: german.styleGuide, locationName: 'The Coffee Cart', targetRatio: 0.3 })[0].content;
  const grading = buildGradingMessages({ ...shared, conversationContext: [], playerInput: 'Hallo' })[0].content;
  for (const prompt of [narration, grading]) { assert.doesNotMatch(prompt, /WRITING:/); assert.doesNotMatch(prompt, /\{\{/); assert.match(prompt, /German/); }
  const world = worldFor(german.knowledge, 'de', 'the_long_way', ['x']);
  assert.match(world.region, /this world's Bavaria\./);
});
