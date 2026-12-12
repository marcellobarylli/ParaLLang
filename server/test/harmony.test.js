// 2026-12-11 (the owner): the Monk's meeting in harmony (`harmony: true` with `duel: true`). Nobody loses a heart; the
// same exchange fills them. 2026-12-12: both sides together: each of the first three objectives met fills one, a
// question in the language with a critical primed one more, a perfect breath half. It is complete when they are full. The character answers with something of Zen where a duel's says "a good hit".
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { DUEL_HEARTS, harmonyExchange } from '../src/learning-service.js';
import { ZEN, zenNotes } from '../src/zen.js';
import { answer, roadRuntime, startHere } from './road-helpers.js';

const turnData = (provider) => JSON.parse(provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').at(-1).messages.at(-1).content.split('TURN DATA: ').at(-1));
const fill = (encounter) => [encounter.duel.fill.player, encounter.duel.fill.foe];

async function inHarmony(t) {
  const context = await roadRuntime(t, { streamlined: true });
  const { runtime, provider, learnerId } = context;
  const started = await startHere(runtime, learnerId);
  const objectives = runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.objectives;
  let next = null;
  provider.grade = (messages) => {
    const system = messages[0].content;
    const marker = 'AUTHORED RUBRIC: ';
    const rubric = JSON.parse(system.slice(system.indexOf(marker) + marker.length, system.indexOf('\nReturn only structured JSON.')));
    const { met = [], done = [], all = null, stated = false, italian = false, asked = false, askedItalian = false } = next ?? {};
    return {
      objective_results: rubric.map((objective) => {
        const inItalian = all === 'it' || met.includes(objective.id);
        return { objective_id: objective.id, met: inItalian, passed: false, attempted: inItalian || all === 'en' || done.includes(objective.id), feedback: 'Fine.', vocabulary_evidence: [] };
      }),
      stated: stated || italian, stated_in_language: italian, asked_question: asked || askedItalian, question_in_language: askedItalian, question: asked || askedItalian ? 'E tu?' : null,
      overall_feedback: 'Calm.', correction: null, correction_translation: null,
    };
  };
  const say = async (encounter, text, verdict) => { next = verdict; return answer(runtime, learnerId, encounter, text, { duel: true, harmony: true }); };
  const breathe = (encounter) => runtime.service.duelHit(learnerId, { encounterId: encounter.id, version: encounter.version, attemptId: randomUUID(), harmony: true });
  return { ...context, encounter: started.data.encounter, objectives, say, breathe };
}

// 2026-12-12 (the owner: "your hearts and their hearts are filled in synchrony"): both sides fill together.
test('objectives met fill both sides\' hearts together; a question alone fills nothing; nothing is lost', async (t) => {
  const { provider, encounter, objectives, say } = await inHarmony(t);
  const [first] = objectives;
  // Nothing said: no heart lost, nothing filled.
  const nothing = await say(encounter, 'banana', {});
  assert.deepEqual([fill(nothing.encounter), nothing.encounter.duel.hearts.player.left, nothing.assessment.duel.heartsLost], [[0, 0], DUEL_HEARTS, 0]);
  assert.match(turnData(provider).duel, /meeting in harmony/);
  assert.match(turnData(provider).duel, /fill together/);
  assert.match(turnData(provider).duel, /nothing is lost/);
  // A question alone, in English: nothing filled.
  const asked = await say(nothing.encounter, 'And you?', { asked: true });
  assert.deepEqual(fill(asked.encounter), [0, 0]);
  // One met in Italian (a critical primed), and a question in English: one heart on both sides.
  const one = await say(asked.encounter, 'Ciao! Come stai?', { met: [first.id], asked: true });
  assert.deepEqual([fill(one.encounter), one.encounter.duel.primed, one.assessment.duel.filledPlayer, one.assessment.duel.filledFoe], [[1, 1], true, 1, 1]);
  assert.match(turnData(provider).duel, /both sides' hearts filled by one/);
  assert.match(turnData(provider).duel, /something of Zen/);
  // The second in Italian, asked in Italian with the critical primed: one for the objective and one for the critical.
  const second = objectives[1];
  const two = await say(one.encounter, 'Mi chiamo Ada. E tu?', { met: [second.id], askedItalian: true });
  assert.deepEqual([fill(two.encounter), two.assessment.duel.critical, two.encounter.state], [[3, 3], true, 'resolved']);
  assert.match(turnData(provider).duel, /one more heart filled on both sides/);
  assert.match(turnData(provider).duel, /the meeting is complete/);
});

test('a perfect breath fills half a heart on both sides, once an answer', async (t) => {
  const { encounter, objectives, say, breathe } = await inHarmony(t);
  const first = await say(encounter, 'Hi, I am Ada', { done: [objectives[0].id] });
  assert.deepEqual(fill(first.encounter), [1, 1]);
  const breath = await breathe(first.encounter);
  assert.deepEqual([fill(breath.encounter), breath.assessment.duel.filledTo], [[1.5, 1.5], 'both']);
  await assert.rejects(breathe(breath.encounter), /had its hit/);
  const rest = await say(breath.encounter, 'I am fine', { done: [objectives[1].id, objectives[2].id] });
  assert.deepEqual([fill(rest.encounter), rest.encounter.state], [[3, 3], 'resolved']);
});

test('a meeting begun before the sides filled together goes on from its fuller side', async (t) => {
  const { runtime, learnerId, encounter, objectives, say } = await inHarmony(t);
  const session = runtime.service.encounters.get(learnerId);
  runtime.service.encounters.set(learnerId, { ...session, harmony: true, harmonyPlayer: 0, harmonyFoe: 1 });
  const one = await say(encounter, 'Hi', { done: [objectives[0].id] });
  assert.deepEqual(fill(one.encounter), [2, 2]);
});

test('the exchange told to the narrator, and the Zen notes drawn each turn', () => {
  assert.equal(harmonyExchange({ filled: 2, inLanguage: true, asked: false, critical: false }), 'the player answered in the language, and both sides\' hearts filled by 2.');
  assert.match(harmonyExchange({ filled: 0, inLanguage: false, asked: true, critical: false }), /hearts are already full\. They asked you a question: answer it first\./);
  assert.ok(ZEN.length >= 20);
  const notes = zenNotes(2, () => 0);
  assert.equal(notes.length, 2);
  assert.notEqual(notes[0], notes[1]);
});
