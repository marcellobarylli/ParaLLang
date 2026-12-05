// The owner (2026-12-05): a road character is named simply: a first name of the language (names.yaml, `female` or `male`) and,
// for the second, what the conversation is about (`of`, one per unit): "Giacomo di Salve" talks about hello and
// goodbye. The same for the Absurdist and the plain manner.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGameContent } from '../src/content-loader.js';
import { describeActivity } from '../src/road/encounters.js';
import { characterFor, nameFor } from '../src/road/characters.js';

const LANGUAGES = ['it', 'fr', 'es', 'de', 'ja', 'zh'];

test('every pack names a first name 100 ways, and every unit of its curriculum has a second name', () => {
  for (const code of LANGUAGES) {
    const { curriculum } = loadGameContent({ language: code });
    assert.equal(curriculum.names.first.length, 100, code);
    assert.equal(new Set(curriculum.names.first).size, 100, code);
    for (const unit of curriculum.units) assert.ok(curriculum.names.of[unit.id], `${code}: ${unit.id}`);
  }
  const { curriculum } = loadGameContent({ language: 'it' });
  assert.equal(curriculum.names.of.greetings, 'di Salve');
  assert.equal(curriculum.names.of.cafe, 'del Caffè');
});

test('a unit\'s characters share its second name and draw their first names from the pack', () => {
  const { curriculum } = loadGameContent({ language: 'it' });
  const greetings = curriculum.units.find((unit) => unit.id === 'greetings');
  const firsts = new Set();
  for (let i = 0; i < 40; i += 1) {
    const { character } = describeActivity({ curriculum, seed: 4242, node: { i, j: i * 3 }, step: i, activity: { kind: 'unit', unitId: 'greetings', picks: [] }, currentUnitId: 'greetings' });
    const [first, ...rest] = character.name.split(' ');
    assert.equal(rest.join(' '), 'di Salve');
    assert.ok(curriculum.names.first.includes(first), first);
    assert.match(character.appearance, new RegExp(`${first} is a `));
    firsts.add(first);
  }
  assert.ok(firsts.size > 20, 'the first names vary');
  assert.ok(greetings);
  // The same site, step and seed give the same name.
  const again = (step) => characterFor({ seed: 7, node: { i: 2, j: 5 }, step, role: { title: 'Waiter', premise: 'serves' }, ratio: 0.2, focus: { vocabulary: 'x', grammar: 'y' }, names: curriculum.names, unitId: 'cafe' }).name;
  assert.equal(again(3), again(3));
  assert.match(again(3), / del Caffè$/);
});

test('a curriculum without names keeps the old names', () => {
  const draw = () => 0;
  assert.equal(nameFor(draw), 'Barnaby Thrupp');
  assert.equal(nameFor(draw, { female: ['Giulia'], male: ['Giacomo'], of: {} }, 'greetings'), 'Barnaby Thrupp');
  assert.equal(nameFor(draw, { female: ['Giulia'], male: ['Giacomo'], of: { greetings: 'di Salve' } }, 'greetings'), 'Giulia di Salve');
  assert.equal(nameFor(() => 0.9, { female: ['Giulia'], male: ['Giacomo'], of: { greetings: 'di Salve' } }, 'greetings'), 'Giacomo di Salve');
});

// The owner (2026-12-05): the voice that reads a character's lines is of the character's sex. A road character's sex
// is its first name's (names.yaml, `female` or `male`), and its voice sheet says so.
test('a road character\'s voice is of the sex of its first name, about half women and half men', () => {
  for (const code of LANGUAGES) {
    const { curriculum } = loadGameContent({ language: code });
    assert.ok(curriculum.names.female.length >= 45 && curriculum.names.male.length >= 45, code);
    assert.equal(curriculum.names.female.filter((name) => curriculum.names.male.includes(name)).length, 0, code);
    const counts = { female: 0, male: 0 };
    for (let i = 0; i < 60; i += 1) {
      const { character } = describeActivity({ curriculum, seed: 99, node: { i, j: 2 * i }, step: i, activity: { kind: 'unit', unitId: 'cafe', picks: [] }, currentUnitId: 'cafe' });
      const first = character.name.split(' ')[0];
      const gender = curriculum.names.female.includes(first) ? 'female' : 'male';
      assert.equal(character.voice.gender, gender, `${code}: ${character.name}`);
      assert.equal(character.voice.kind, gender);
      counts[gender] += 1;
    }
    assert.ok(counts.female > 15 && counts.male > 15, `${code}: ${JSON.stringify(counts)}`);
  }
});

test('the authored characters who are a she or a he say so; a follower of the void is neither', () => {
  const { encounters } = loadGameContent({ language: 'it' });
  const voiceOf = (name) => [...encounters.values()].find((each) => each.character.name === name)?.character.voice;
  assert.equal(voiceOf('Marginalia').gender, 'female');
  assert.equal(voiceOf('Gerald').gender, 'male');
  assert.equal(voiceOf('Portia').kind, 'female');
});
