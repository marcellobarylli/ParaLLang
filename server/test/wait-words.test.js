// Round 228: the words of Word Pop, the waiting game. They come from the Spellbook as it reads outside an encounter
// (round 234: due cards too, their meanings from the entry), less round 017's protected answers (the words of the line under way and of the open objectives),
// newest first, and are topped up from the curriculum only while the Spellbook is too short to play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, createRuntime, finishEncounter } from './helpers.js';

test('in an encounter the words of the line under way and its objectives are left out, and the rest is topped up', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = await runtime.service.createOrRecoverLearner();
  const started = await runtime.service.startEncounter(learner.learnerId);
  const line = started.encounter.transcript.at(-1);
  const kept = new Set(line.dialogue.words.map((word) => word.vocabularyId));
  const keptForms = new Set(line.dialogue.words.map((word) => word.canonicalTarget.toLowerCase()));
  assert.ok(kept.has('cafe'));
  const { words } = await runtime.service.waitWords(learner.learnerId);
  assert.ok(words.length >= 3, 'a Spellbook too short to play is topped up');
  assert.ok(words.every((word) => !word.fromSpellbook));
  for (const word of words) {
    assert.equal(kept.has(word.id), false, `${word.id} answers the line under way`);
    assert.equal(keptForms.has(word.target.toLowerCase()), false, `${word.target} is a form of the line under way`);
    assert.equal(typeof word.target, 'string');
    assert.equal(word.meaning, word.meanings[0]);
  }
  assert.equal(new Set(words.map((word) => word.id)).size, words.length);
});

test('after the encounter its new cards, due now, are offered with their meanings; the route answers the same', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = await runtime.service.createOrRecoverLearner();
  const started = await runtime.service.startEncounter(learner.learnerId);
  const finished = await finishEncounter(runtime, { learnerId: learner.learnerId, started });
  const due = finished.spellbook.cards.filter((card) => card.due).map((card) => card.vocabularyId);
  assert.ok(due.length > 0);
  const { words } = await runtime.service.waitWords(learner.learnerId);
  for (const id of due) {
    const word = words.find((each) => each.id === id);
    assert.ok(word, `${id} is due, and offered all the same (round 234)`);
    assert.ok(word.fromSpellbook && word.meaning, `${id} carries its meaning`);
  }
  const viaRoute = await api(runtime, '/api/spellbook/pairs', { learnerId: learner.learnerId });
  assert.equal(viaRoute.status, 200);
  assert.deepEqual(viaRoute.data, { words });
});

test('a Spellbook of 36 due cards gives all 36 and no curriculum words (round 234, the owner)', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = await runtime.service.createOrRecoverLearner();
  const envelope = await runtime.service.loadEnvelope(learner.learnerId);
  const entries = runtime.service.content.curriculum.vocabulary.entries.slice(5, 41);
  entries.forEach((entry, n) => {
    envelope.spellbook.words[entry.id] = { vocabularyId: entry.id, contentVersion: runtime.service.entryVersion(entry.id), discoveredAt: new Date(Date.UTC(2026, 0, 1 + n)).toISOString(), evidence: [], schedule: { ease: 2.5, repetitions: 0, intervalDays: 0, dueAt: new Date(Date.UTC(2026, 0, 1)).toISOString(), lastQuality: null } };
  });
  await runtime.storage.save(envelope);
  const { words } = await runtime.service.waitWords(learner.learnerId);
  assert.equal(words.length, 36);
  assert.ok(words.every((word) => word.fromSpellbook && word.meaning));
  assert.deepEqual(words.map((word) => word.id), entries.map((entry) => entry.id).reverse());
});

test('the Spellbook\'s own cards come newest first, with no curriculum words once there are three', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = await runtime.service.createOrRecoverLearner();
  const envelope = await runtime.service.loadEnvelope(learner.learnerId);
  const entries = runtime.service.content.curriculum.vocabulary.entries.slice(0, 5);
  const version = (id) => runtime.service.entryVersion(id);
  const due = new Date(Date.UTC(2027, 0, 1)).toISOString();
  entries.forEach((entry, n) => {
    envelope.spellbook.words[entry.id] = { vocabularyId: entry.id, contentVersion: version(entry.id), discoveredAt: new Date(Date.UTC(2026, 0, 1 + n)).toISOString(), evidence: [], schedule: { ease: 2.5, repetitions: 1, intervalDays: 30, dueAt: due, lastQuality: 5 } };
  });
  await runtime.storage.save(envelope);
  const { words } = await runtime.service.waitWords(learner.learnerId);
  assert.deepEqual(words.map((word) => word.id), entries.map((entry) => entry.id).reverse());
  assert.ok(words.every((word) => word.fromSpellbook));
});
