// Round 228: the words of Word Pop, the waiting game. They come from the Spellbook as it reads outside an encounter
// (no due card), less round 017's protected answers (the words of the line under way and of the open objectives),
// and are topped up from the curriculum while the Spellbook is short.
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
  assert.ok(words.length >= 8, 'a short Spellbook is topped up');
  for (const word of words) {
    assert.equal(kept.has(word.id), false, `${word.id} answers the line under way`);
    assert.equal(keptForms.has(word.target.toLowerCase()), false, `${word.target} is a form of the line under way`);
    assert.equal(typeof word.target, 'string');
    assert.equal(word.meaning, word.meanings[0]);
  }
  assert.equal(new Set(words.map((word) => word.id)).size, words.length);
});

test('after the encounter its new cards, due now, are not offered; the route answers the same', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = await runtime.service.createOrRecoverLearner();
  const started = await runtime.service.startEncounter(learner.learnerId);
  const finished = await finishEncounter(runtime, { learnerId: learner.learnerId, started });
  const due = finished.spellbook.cards.filter((card) => card.due).map((card) => card.vocabularyId);
  assert.ok(due.length > 0);
  const { words } = await runtime.service.waitWords(learner.learnerId);
  for (const id of due) assert.equal(words.some((word) => word.id === id), false, `${id} is due: its review asks for it`);
  const viaRoute = await api(runtime, '/api/spellbook/pairs', { learnerId: learner.learnerId });
  assert.equal(viaRoute.status, 200);
  assert.deepEqual(viaRoute.data, { words });
});
