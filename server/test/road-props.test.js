// The owner (2026-12-05): the thing a road character stands beside (src/road/props.js), shown by the client
// (aesthetic src/scene/props.js) and told to the model, so the conversation and the scene agree.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGameContent } from '../src/content-loader.js';
import { describeActivity } from '../src/road/encounters.js';
import { PROPS, propFor, propSetting } from '../src/road/props.js';
import { PLAIN_CHECKPOINT_ROLES, PLAIN_REVIEW_ROLES } from '../src/road/characters.js';
import { PROPS as SHOWN } from '../../aesthetic/src/scene/props.js';

test('every prop the server names is one the client can show, and every plain role names one', () => {
  assert.deepEqual(Object.keys(PROPS).sort(), Object.keys(SHOWN).sort());
  const { curriculum } = loadGameContent({ language: 'it' });
  for (const unit of curriculum.units) {
    for (const role of unit.plainRoles) {
      assert.ok(Object.hasOwn(PROPS, role.prop), `${unit.id}: ${role.title} (${role.prop})`);
      assert.doesNotMatch(role.premise, /\|/);
      assert.doesNotMatch(role.premise, /\bsitting\b|\bshop\b|\boffice\b|\bstation\b|\bhotel\b/, `${unit.id}: ${role.premise}`);
    }
  }
  for (const role of [...PLAIN_REVIEW_ROLES, ...PLAIN_CHECKPOINT_ROLES]) assert.ok(Object.hasOwn(PROPS, role.prop), role.title);
});

test('a site has one prop: the role\'s own, else one for the unit; the offer and the model are told the same', () => {
  const { curriculum } = loadGameContent({ language: 'it' });
  for (let i = 0; i < 20; i += 1) {
    const at = { curriculum, seed: 77, node: { i, j: 3 - i }, step: i, activity: { kind: 'unit', unitId: 'greetings', picks: [] }, currentUnitId: 'greetings' };
    const plain = describeActivity({ ...at, absurdist: false });
    assert.equal(plain.prop, plain.role.prop);
    const absurd = describeActivity({ ...at, absurdist: true });
    assert.ok(Object.hasOwn(PROPS, absurd.prop));
    assert.match(absurd.character.appearance, new RegExp(`beside ${PROPS[absurd.prop].text.slice(0, 20)}`));
  }
  assert.equal(propFor({ seed: 1, node: { i: 0, j: 0 }, step: 0, unitId: 'cafe' }), 'table');
  const told = propSetting('bench', 'Giulia');
  assert.match(told, /^This conversation takes place out of doors, on the open road/);
  assert.match(told, /a wooden bench at the side of the way\. Giulia stands beside it\./);
  assert.match(told, /no building, room, roof, shop, door, bridge/);
  assert.match(told, /Giulia.s hands are empty/);
  assert.equal(propSetting('piano', 'Giulia'), null);
});
