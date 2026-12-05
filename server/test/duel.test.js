// 2026-12-05 (the owner): the encounter as a sword duel. The character's line is its attack: an answer in the language
// that meets an open objective, or answers the line, parries it; one that does neither costs the player a heart. A
// question the player asks is the player's attack and costs the character a heart, one an answer at most. Three hearts
// each; the duel is won when the character has none left. The judge is tolerant: an objective met with slips closes
// (as corrected) and costs nothing. The web client asks for the duel with each answer (`duel: true`).
import assert from 'node:assert/strict';
import test from 'node:test';
import { DUEL_HEARTS } from '../src/learning-service.js';
import { answer, roadRuntime, startHere } from './road-helpers.js';

const judgeSystem = (provider) => provider.calls.filter((call) => call.options.schemaName === 'dialogue_assessment').at(-1).messages[0].content;
const turnData = (provider) => JSON.parse(provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').at(-1).messages.at(-1).content.split('TURN DATA: ').at(-1));
const hearts = (encounter) => [encounter.duel.hearts.player.left, encounter.duel.hearts.foe.left];

// A road conversation begun, with a judge scripted per answer: `verdict(objectives)` gives each open objective's
// { met, passed } and the turn's { answered, asked }.
async function inDuel(t, options = {}) {
  const context = await roadRuntime(t, { streamlined: true, ...options });
  const { runtime, provider, learnerId } = context;
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  const objectives = runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.objectives;
  let next = null;
  provider.grade = (messages) => {
    const marker = 'AUTHORED RUBRIC: ';
    const system = messages[0].content;
    const rubric = JSON.parse(system.slice(system.indexOf(marker) + marker.length, system.indexOf('\nReturn only structured JSON.')));
    const { met = [], passed = [], answered = false, asked = false, correction = null } = next ?? {};
    return {
      objective_results: rubric.map((objective) => ({ objective_id: objective.id, met: met.includes(objective.id) || passed.includes(objective.id), passed: passed.includes(objective.id), attempted: met.includes(objective.id), feedback: 'Fine.', vocabulary_evidence: [] })),
      answered_line: answered, asked_question: asked, question: asked ? 'E tu?' : null,
      overall_feedback: 'Well fought.', correction, correction_translation: correction ? 'Corrected.' : null,
    };
  };
  const say = async (encounter, text, verdict, extra = {}) => { next = verdict; return answer(runtime, learnerId, encounter, text, { duel: true, ...extra }); };
  return { ...context, encounter: started.data.encounter, objectives, say };
}

test('a duel starts with three hearts each and asks the duel\'s judge', async (t) => {
  const { provider, encounter, objectives, say } = await inDuel(t);
  assert.deepEqual(encounter.duel, { hearts: { player: { left: DUEL_HEARTS, of: DUEL_HEARTS }, foe: { left: DUEL_HEARTS, of: DUEL_HEARTS } } });
  const turn = await say(encounter, 'Ciao, mi chiamo Ada. E tu come ti chiami', { met: [objectives[0].id], answered: true, asked: true });
  assert.match(judgeSystem(provider), /sword duel fought with words/);
  assert.match(judgeSystem(provider), /dictation drops question marks/);
  assert.deepEqual(hearts(turn.encounter), [3, 2], 'the question struck; the answer parried');
  assert.deepEqual({ ...turn.assessment.duel, hearts: undefined }, { deflected: true, heartLost: false, struck: true, asked: true, question: 'E tu?', won: false, hearts: undefined });
  assert.match(turnData(provider).duel, /parried your thrust, and their question struck you/);
  assert.match(turnData(provider).duel, /End on one question/);
  assert.equal(turn.encounter.state, 'ongoing');
});

test('only an answer that parries nothing costs a heart; an objective met with slips closes, corrected, for free', async (t) => {
  const { provider, encounter, objectives, say } = await inDuel(t);
  // Met by its meaning, not passed (slips): it closes as corrected, and no heart is lost.
  const slipped = await say(encounter, 'Ciao, mi kiamo Ada', { met: [objectives[0].id], correction: 'Ciao, mi chiamo Ada.' });
  assert.deepEqual(hearts(slipped.encounter), [3, 3]);
  assert.equal(slipped.assessment.objectiveResults[0].corrected, true);
  assert.equal(slipped.assessment.objectiveResults[0].passed, true);
  assert.equal(slipped.assessment.correction.heartLost, false);
  assert.ok(!slipped.encounter.openObjectives.some((objective) => objective.id === objectives[0].id));
  // The line answered in the language, no objective met: parried all the same.
  const answered = await say(slipped.encounter, 'Sì, bene', { answered: true });
  assert.deepEqual(hearts(answered.encounter), [3, 3]);
  // In English, nothing met: the character's thrust gets through.
  const english = await say(answered.encounter, 'I do not know', {});
  assert.deepEqual(hearts(english.encounter), [2, 3]);
  assert.equal(english.assessment.duel.deflected, false);
  assert.match(turnData(provider).duel, /your thrust got through/);
});

test('three questions win, one an answer at most, past the third reply; a player out of hearts fights on', async (t) => {
  const { encounter, say } = await inDuel(t, { serviceOptions: { exchangeLimit: 3 } });
  let current = encounter;
  for (let k = 0; k < 4; k += 1) current = (await say(current, 'No', {})).encounter; // four answers that parry nothing
  assert.deepEqual(hearts(current), [0, 3]);
  assert.equal(current.state, 'ongoing', 'neither the third reply nor no hearts ends a duel');
  for (let k = 0; k < 2; k += 1) current = (await say(current, 'Dove abiti tu', { asked: true })).encounter;
  assert.deepEqual([hearts(current), current.state], [[0, 1], 'ongoing']);
  const last = await say(current, 'E tu cosa fai', { asked: true, answered: true });
  assert.deepEqual([hearts(last.encounter), last.encounter.state, last.assessment.duel.won], [[0, 0], 'resolved', true]);
  assert.ok(last.roadResult, 'the road counts the won duel');
});

test('the narrator is told the character is beaten on its last heart', async (t) => {
  const { provider, encounter, say } = await inDuel(t);
  let current = encounter;
  for (let k = 0; k < 3; k += 1) current = (await say(current, 'E tu', { asked: true, answered: true })).encounter;
  assert.equal(current.state, 'resolved');
  assert.match(turnData(provider).duel, /you are beaten/);
});

test('light checking: every answer parries, a question strikes', async (t) => {
  const { runtime, provider, learnerId, encounter } = await inDuel(t);
  const asked = [true, false, true, true];
  provider.narrate = function narrate(messages) {
    const reply = Object.getPrototypeOf(Object.getPrototypeOf(this)).narrate.call(this, messages);
    const turn = JSON.parse(messages.at(-1).content.split('TURN DATA: ').at(-1).trim());
    return turn.task === 'light_turn' ? { ...reply, player: { meant: 'Chat.', target: 'Chiacchiere.', clean: true, objectives_met: [], asked_question: asked.shift() } } : reply;
  };
  let current = encounter;
  const seen = [];
  for (let k = 0; k < 4; k += 1) {
    const turn = await answer(runtime, learnerId, current, 'I do not know', { duel: true, light: true });
    current = turn.encounter;
    seen.push([...hearts(current), current.state]);
    if (k === 0) assert.match(turnData(provider).duel, /nothing is marked/);
  }
  assert.deepEqual(seen, [[3, 2, 'ongoing'], [3, 2, 'ongoing'], [3, 1, 'ongoing'], [3, 0, 'resolved']]);
});

test('without the duel the turn is as before', async (t) => {
  const { runtime, provider, learnerId, encounter } = await inDuel(t);
  provider.grade = undefined;
  delete provider.grade; // the RoadProvider's own grader
  const turn = await answer(runtime, learnerId, encounter, 'Ciao', { beginner: true });
  assert.equal(turn.assessment.duel, undefined);
  assert.doesNotMatch(judgeSystem(provider), /sword duel/);
});
