// 2026-12-07 (the owner): English, a language to learn from German. Its glosses are German in the pack itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameContent } from '../src/content-loader.js';
import { vocabularyFormConflicts } from '../src/language-engine.js';

const english = loadGameContent({ language: 'en' });
const italian = loadGameContent({ language: 'it' });

test('the English pack loads whole, from German, with no form shared between two entries', () => {
  assert.deepEqual(english.language, { code: 'en', name: 'English', tag: 'en-GB', glosses: 'de', source: { code: 'de', name: 'German', tag: 'de-DE' } });
  assert.throws(() => loadGameContent({ language: 'en', source: 'en' }), /cannot be played from English/);
  assert.deepEqual(vocabularyFormConflicts(english.vocabulary.entries), []);
  assert.deepEqual(vocabularyFormConflicts(english.curriculum.vocabulary.entries), []);
  assert.deepEqual([...english.encounters.keys()].sort(), [...italian.encounters.keys()].sort(), 'the same encounters as the other packs');
  assert.deepEqual(english.curriculum.units.map((unit) => unit.id), italian.curriculum.units.map((unit) => unit.id), 'the same curriculum');
  assert.deepEqual([...english.curriculum.lessonsById.keys()].sort(), [...italian.curriculum.lessonsById.keys()].sort(), 'the same lessons');
});

test('the English pack is glossed in German, and the shared lines are German too', () => {
  assert.deepEqual(english.vocabularyById.get('water').accepted_translations, ['Wasser']);
  assert.equal(english.curriculum.units[0].title, 'Hallo und tschüss', 'the shared skeleton, swapped');
  const text = JSON.stringify(english.vocabulary.entries) + JSON.stringify(english.curriculum.vocabulary.entries);
  for (const word of ['caffè', 'grazie', 'Treccani', '-it-v1', 'buongiorno']) assert.ok(!text.includes(word), word);
});
