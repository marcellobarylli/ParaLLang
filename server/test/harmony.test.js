// 2026-12-11 (the owner): the Monk's meeting in harmony (`harmony: true` with `duel: true`). Nobody loses a heart; the
// same exchange fills them: each of the first three objectives met fills one of the player's, a question one of the
// character's (two with a critical primed), a perfect breath half a heart where it is needed most. It is complete
// when both are full. The character answers with something of Zen where a duel's says "a good hit".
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

test('objectives met fill the player\'s hearts, questions the character\'s; nothing is lost', async (t) => {
  const { provider, encounter, objectives, say } = await inHarmony(t);
  const [first] = objectives;
  // Nothing said: no heart lost, nothing filled.
  const nothing = await say(encounter, 'banana', {});
  assert.deepEqual([fill(nothing.encounter), nothing.encounter.duel.hearts.player.left, nothing.assessment.duel.heartsLost], [[0, 0], DUEL_HEARTS, 0]);
  assert.match(turnData(provider).duel, /meeting in harmony/);
  assert.match(turnData(provider).duel, /nothing is lost/);
  // One met in Italian (a critical primed), and a question in English: one each.
  const one = await say(nothing.encounter, 'Ciao! Come stai?', { met: [first.id], asked: true });
  assert.deepEqual([fill(one.encounter), one.encounter.duel.primed, one.assessment.duel.filledPlayer, one.assessment.duel.filledFoe], [[1, 1], true, 1, 1]);
  assert.match(turnData(provider).duel, /their question filled one of your hearts/);
  assert.match(turnData(provider).duel, /something of Zen/);
  // The other two in Italian, asked in Italian with the critical primed: the player full, two for the character.
  const done = await say(one.encounter, 'Mi chiamo Ada, sto bene. E tu?', { all: 'it', askedItalian: true });
  assert.deepEqual([fill(done.encounter), done.assessment.duel.critical, done.encounter.state], [[3, 3], true, 'resolved']);
  assert.match(turnData(provider).duel, /moved you deeply: two of your hearts filled/);
  assert.match(turnData(provider).duel, /the meeting is complete/);
});

test('a perfect breath fills half a heart where it is needed most, once an answer', async (t) => {
  const { encounter, say, breathe } = await inHarmony(t);
  const first = await say(encounter, 'Hi, I am Ada, I am fine', { all: 'en' });
  assert.deepEqual(fill(first.encounter), [3, 0]);
  const breath = await breathe(first.encounter);
  assert.deepEqual([fill(breath.encounter), breath.assessment.duel.filledTo], [[3, 0.5], 'foe']);
  await assert.rejects(breathe(breath.encounter), /had its hit/);
  const asked = await say(breath.encounter, 'And you?', { asked: true });
  assert.deepEqual(fill(asked.encounter), [3, 1.5]);
});

test('the breath goes to the player when theirs is the emptier side', async (t) => {
  const { encounter, say, breathe } = await inHarmony(t);
  const asked = await say(encounter, 'Come stai?', { askedItalian: true });
  assert.deepEqual(fill(asked.encounter), [0, 1]);
  const breath = await breathe(asked.encounter);
  assert.deepEqual([fill(breath.encounter), breath.assessment.duel.filledTo], [[0.5, 1], 'player']);
});

test('the exchange told to the narrator, and the Zen notes drawn each turn', () => {
  assert.match(harmonyExchange({ filled: 2, inLanguage: true, asked: false, critical: false }), /hearts filled by 2\. They asked you nothing/);
  assert.ok(ZEN.length >= 20);
  const notes = zenNotes(2, () => 0);
  assert.equal(notes.length, 2);
  assert.notEqual(notes[0], notes[1]);
});
