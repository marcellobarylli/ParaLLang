// Round 242: the gates of the curriculum (the legacy dungeons' tests) are always strict. A real mistake costs a heart
// and the objective stays open until the player says it right; a small slip (accents, a typo the grader forgives)
// costs nothing; there is no limit of replies, and the gate is passed only with every objective met. With no hearts
// left it goes on all the same (the owner, amended); the hearts kept when it is passed earn a bonus.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GATE_BONUS, GATE_HEARTS, XP, gateBonusOf, mendsAccents } from '../src/learning-service.js';
import { answer, fullAnswer, moveTo, road, roadRuntime, startHere, talkHere } from './road-helpers.js';

// A streamlined road taken to its first gate (after three units), the gate's first conversation started.
async function atGate(t, options = {}) {
  const context = await roadRuntime(t, { streamlined: true, ...options });
  const { runtime, learnerId } = context;
  let view = (await road(runtime, learnerId)).data;
  for (let unit = 0; unit < 3; unit += 1) {
    await talkHere(runtime, learnerId);
    view = (await road(runtime, learnerId)).data;
    view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  }
  assert.equal(view.road.current.kind, 'gate');
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  const objectives = runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.objectives;
  return { ...context, encounter: started.data.encounter, objectives };
}
const gradingSystem = (provider) => provider.calls.filter((call) => call.options.schemaName === 'dialogue_assessment').at(-1).messages[0].content;
const told = (provider) => JSON.parse(provider.calls.filter((call) => call.options.schemaName === 'encounter_narration').at(-1).messages.at(-1).content.split('TURN DATA: ').at(-1)).authoritative_decision;

test('a gate is strict whatever the setting: its own grader, its hearts and no limit of replies', async (t) => {
  const { runtime, provider, learnerId, encounter, objectives } = await atGate(t);
  assert.equal(encounter.gate, true);
  assert.deepEqual(encounter.hearts, { used: 0, limit: GATE_HEARTS });
  assert.equal(encounter.exchange.limit, null, 'no "Reply 1 of 3" in a gate');
  // The client asks for light mode; the gate grades all the same, with the gate's examiner.
  provider.spoil = new Set(objectives.slice(1).map((objective) => objective.id));
  provider.correct = true;
  const first = await answer(runtime, learnerId, encounter, fullAnswer(runtime, learnerId), { light: true });
  assert.match(gradingSystem(provider), /examiner at a gate of the curriculum/);
  assert.match(gradingSystem(provider), /missing, extra or wrong accents/);
  assert.equal(first.encounter.state, 'ongoing');
  assert.deepEqual(first.encounter.hearts, { used: 1, limit: GATE_HEARTS }, 'one heart for the answer, however many mistakes');
  assert.deepEqual(first.assessment.correction, { text: 'Corretto.', translation: 'Corrected.', heartLost: true, gate: true, mistake: true, heartsLeft: GATE_HEARTS - 1 });
  // The objective met closes; the two mistaken stay open, and are not marked corrected.
  assert.deepEqual(first.assessment.objectiveResults.map(({ objectiveId, passed, corrected }) => [objectiveId, passed, corrected ?? false]),
    objectives.map((objective, index) => [objective.id, index === 0, false]));
  assert.deepEqual(first.encounter.openObjectives.map(({ id }) => id), objectives.slice(1).map((objective) => objective.id));
  assert.match(told(provider).gate_note, /stays open/);
  // Past the third reply it still goes on until everything is met.
  provider.spoil = new Set([objectives[2].id]);
  provider.correct = false;
  const second = await answer(runtime, learnerId, first.encounter, fullAnswer(runtime, learnerId));
  assert.deepEqual([second.encounter.state, second.encounter.hearts.used], ['ongoing', 2]);
  // A turn that tries nothing costs nothing.
  const idle = await answer(runtime, learnerId, second.encounter, 'Non lo so.');
  assert.deepEqual([idle.encounter.state, idle.encounter.hearts.used, idle.encounter.committedPlayerTurns], ['ongoing', 2, 3]);
  provider.spoil = new Set();
  const last = await answer(runtime, learnerId, idle.encounter, fullAnswer(runtime, learnerId));
  assert.equal(last.encounter.state, 'resolved');
  assert.equal(last.encounter.committedPlayerTurns, 4);
  assert.deepEqual(last.assessment.heartBonus, { hearts: 1, of: GATE_HEARTS, xp: gateBonusOf(1), full: false });
  // Two of the three objectives cost a heart before they were met: they count half.
  assert.deepEqual([last.roadResult.kind, last.roadResult.score], ['gate', Math.round(((3 - 0.5 * 2) / 3) * 100) / 100]);
});

test('small slips cost no heart: a correction of accents only, and a pass the grader forgave', async (t) => {
  const { runtime, provider, learnerId, encounter, objectives } = await atGate(t);
  const message = fullAnswer(runtime, learnerId);
  // The grader marks everything tried but not passed, and its correction differs from the answer in accents only.
  const accented = message.replace(/a/g, 'à');
  provider.grade = () => ({
    objective_results: objectives.map((objective) => ({ objective_id: objective.id, passed: false, attempted: true, feedback: 'Mind the accent.', vocabulary_evidence: [] })),
    overall_feedback: 'Nearly perfect.', correction: accented, correction_translation: 'The same.',
  });
  const turn = await answer(runtime, learnerId, encounter, message);
  assert.equal(turn.encounter.hearts.used, 0);
  assert.equal(turn.encounter.state, 'resolved');
  assert.equal(turn.assessment.correction.heartLost, false);
});

test('a typo the grader passes but the words cannot verify closes without a heart', async (t) => {
  const { runtime, provider, learnerId, encounter, objectives } = await atGate(t);
  provider.grade = () => ({
    objective_results: objectives.map((objective) => ({ objective_id: objective.id, passed: true, attempted: true, feedback: 'Counts: a small typo.', vocabulary_evidence: [{ vocabulary_id: objective.target_vocabulary_ids[0], evidence: 'Bounjorno', quality: 4 }] })),
    overall_feedback: 'Well done.', correction: 'Buongiorno.', correction_translation: 'Good morning.',
  });
  const turn = await answer(runtime, learnerId, encounter, 'Bounjorno');
  assert.equal(turn.encounter.hearts.used, 0);
  assert.equal(turn.encounter.state, 'resolved');
});

test('with no hearts left the gate goes on: a mistake still has to be put right, and nothing resets', async (t) => {
  const { runtime, provider, learnerId, encounter, objectives } = await atGate(t);
  provider.spoil = new Set(objectives.map((objective) => objective.id));
  provider.correct = true;
  let session = encounter;
  for (let turn = 1; turn <= GATE_HEARTS + 1; turn += 1) {
    const result = await answer(runtime, learnerId, session, fullAnswer(runtime, learnerId));
    assert.equal(result.encounter.state, 'ongoing');
    assert.equal(result.encounter.hearts.used, Math.min(turn, GATE_HEARTS), 'never more than the hearts there are');
    assert.equal(result.assessment.correction.mistake, true);
    assert.equal(result.assessment.correction.heartLost, turn <= GATE_HEARTS);
    assert.equal(result.assessment.correction.heartsLeft, Math.max(0, GATE_HEARTS - turn));
    assert.equal(result.encounter.openObjectives.length, objectives.length, 'every mistaken objective stays open');
    session = result.encounter;
  }
  assert.match(told(provider).gate_note, /stays open/);
  provider.spoil = new Set();
  const passed = await answer(runtime, learnerId, session, fullAnswer(runtime, learnerId));
  assert.equal(passed.encounter.state, 'resolved');
  assert.deepEqual(passed.assessment.heartBonus, { hearts: 0, of: GATE_HEARTS, xp: 0, full: false });
  assert.equal(passed.xpGained, XP.objective * objectives.length + XP.resolve, 'no bonus with no hearts kept');
  assert.equal(passed.roadResult.score, 0.5, 'every objective cost a heart before it was met: half each');
});

test('the hearts kept earn a bonus, and all of them more', async (t) => {
  assert.deepEqual([0, 1, 2, 3].map(gateBonusOf), [0, GATE_BONUS.heart, 2 * GATE_BONUS.heart, 3 * GATE_BONUS.heart + GATE_BONUS.full]);
  const { runtime, learnerId, encounter, objectives } = await atGate(t);
  const clean = await answer(runtime, learnerId, encounter, fullAnswer(runtime, learnerId));
  assert.deepEqual(clean.assessment.heartBonus, { hearts: GATE_HEARTS, of: GATE_HEARTS, xp: gateBonusOf(GATE_HEARTS), full: true });
  assert.equal(clean.xpGained, XP.objective * objectives.length + XP.resolve + gateBonusOf(GATE_HEARTS));
});

test('a unit conversation outside the gates keeps the player\'s setting', async (t) => {
  const { runtime, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  const started = await startHere(runtime, learnerId);
  assert.equal(started.data.encounter.gate, undefined);
  provider.spoil = new Set(runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.objectives.map((objective) => objective.id));
  const turn = await answer(runtime, learnerId, started.data.encounter, fullAnswer(runtime, learnerId), { beginner: true });
  assert.doesNotMatch(gradingSystem(provider), /gate of the curriculum/);
  assert.equal(turn.encounter.hearts.used, 0, 'beginner mode costs a heart only for a correction');
});

test('in a gate only a correction that mends accents forgives: one that changes nothing, or only punctuation, does not', async (t) => {
  assert.equal(mendsAccents('Sì, è vero.', 'Si, e vero'), true);
  assert.equal(mendsAccents('Il menu, per favore.', 'Il menu, per favore.'), false, 'nothing mended: the grader failed it on meaning');
  assert.equal(mendsAccents('Il menu, per favore.', 'il menu per favore'), false, 'capitals and punctuation only');
  assert.equal(mendsAccents('Mi chiamo Ada.', 'Mi chiamo Eva.'), false);
  const { runtime, provider, learnerId, encounter, objectives } = await atGate(t);
  const message = fullAnswer(runtime, learnerId);
  provider.grade = () => ({
    objective_results: objectives.map((objective) => ({ objective_id: objective.id, passed: false, attempted: true, feedback: 'You asked for something else.', vocabulary_evidence: [] })),
    overall_feedback: 'Close.', correction: message, correction_translation: 'The same.',
  });
  const turn = await answer(runtime, learnerId, encounter, message);
  assert.deepEqual([turn.encounter.state, turn.encounter.hearts.used], ['ongoing', 1]);
});

