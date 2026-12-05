// 2026-12-05 (the owner): the encounter as a sword duel. The character's line is its attack. An answer that does not
// answer it lets the thrust through (a heart); one in English blocks it; one in the language blocks it and primes a
// critical. A question the player asks is the player's attack: one heart, or two when it is in the language and a
// critical is primed; one question an answer at most. Three hearts each; the duel is won when the character has none
// left. The judge is tolerant: an objective met with slips closes (as corrected) and costs nothing. The web client
// asks for the duel with each answer (`duel: true`).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { DUEL_HEARTS } from '../src/learning-service.js';
import { answer, roadRuntime, startHere } from './road-helpers.js';

const judgeSystem = (provider) => provider.calls.filter((call) => call.options.schemaName === 'dialogue_assessment').at(-1).messages[0].content;
const turnData = (provider) => JSON.parse(provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').at(-1).messages.at(-1).content.split('TURN DATA: ').at(-1));
const hearts = (encounter) => [encounter.duel.hearts.player.left, encounter.duel.hearts.foe.left];

// A road conversation begun, with a judge scripted per answer: the verdict gives the objectives { met, passed } and
// the turn's { answered (any language), italian (answered in it), asked, askedItalian }.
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
    const { met = [], passed = [], answered = false, italian = false, asked = false, askedItalian = false, correction = null, points } = next ?? {};
    return {
      objective_results: rubric.map((objective) => ({ objective_id: objective.id, met: met.includes(objective.id) || passed.includes(objective.id), passed: passed.includes(objective.id), attempted: met.includes(objective.id), feedback: 'Fine.', vocabulary_evidence: [] })),
      ...(points ? { line_points: points.map(([point, addressed]) => ({ point, addressed })) } : {}),
      answered_line: answered || italian, answered_in_language: italian, asked_question: asked || askedItalian, question_in_language: askedItalian, question: asked || askedItalian ? 'E tu?' : null,
      overall_feedback: 'Well fought.', correction, correction_translation: correction ? 'Corrected.' : null,
    };
  };
  const say = async (encounter, text, verdict, extra = {}) => { next = verdict; return answer(runtime, learnerId, encounter, text, { duel: true, ...extra }); };
  return { ...context, encounter: started.data.encounter, objectives, say };
}

test('a duel starts with three hearts each and asks the duel\'s judge', async (t) => {
  const { provider, encounter, objectives, say } = await inDuel(t);
  assert.deepEqual(encounter.duel, { hearts: { player: { left: DUEL_HEARTS, of: DUEL_HEARTS }, foe: { left: DUEL_HEARTS, of: DUEL_HEARTS } }, primed: false });
  const turn = await say(encounter, 'Hi, I am Ada. And you, how are you', { answered: true, asked: true });
  assert.match(judgeSystem(provider), /sword duel fought with words/);
  assert.match(judgeSystem(provider), /dictation drops question marks/);
  assert.match(judgeSystem(provider), /answered_in_language/);
  assert.deepEqual(hearts(turn.encounter), [3, 2], 'blocked in English; the question in English struck once');
  assert.deepEqual({ ...turn.assessment.duel, hearts: undefined }, { deflected: true, heartLost: false, inLanguage: false, primed: false, struck: true, critical: false, asked: true, askedInLanguage: false, question: 'E tu?', won: false, hearts: undefined });
  assert.match(turnData(provider).duel, /blocked your thrust, answering in English\. Then their question struck you/);
  assert.match(turnData(provider).duel, /End on one question/);
  assert.equal(turn.encounter.state, 'ongoing');
});

test('English blocks; the language blocks and primes; an answer that answers nothing costs a heart', async (t) => {
  const { provider, encounter, objectives, say } = await inDuel(t);
  // Met by its meaning, not passed (slips): it closes as corrected, no heart is lost, and a critical is primed.
  const slipped = await say(encounter, 'Ciao, mi kiamo Ada', { met: [objectives[0].id], correction: 'Ciao, mi chiamo Ada.' });
  assert.deepEqual(hearts(slipped.encounter), [3, 3]);
  assert.equal(slipped.assessment.objectiveResults[0].corrected, true);
  assert.equal(slipped.assessment.objectiveResults[0].passed, true);
  assert.deepEqual([slipped.assessment.correction.heartLost, slipped.assessment.correction.english], [false, false]);
  assert.equal(slipped.encounter.duel.primed, true);
  assert.ok(!slipped.encounter.openObjectives.some((objective) => objective.id === objectives[0].id));
  // In English: blocked, and the critical stays primed.
  const english = await say(slipped.encounter, 'Yes, I am fine', { answered: true, correction: 'Sì, sto bene.' });
  assert.deepEqual(hearts(english.encounter), [3, 3]);
  assert.deepEqual([english.assessment.duel.deflected, english.assessment.duel.inLanguage, english.encounter.duel.primed], [true, false, true]);
  assert.equal(english.assessment.correction.english, true);
  assert.match(turnData(provider).duel, /answering in English/);
  // Nothing answered: the thrust gets through, and the prime is lost.
  const nothing = await say(english.encounter, 'banana', {});
  assert.deepEqual(hearts(nothing.encounter), [2, 3]);
  assert.deepEqual([nothing.assessment.duel.deflected, nothing.encounter.duel.primed], [false, false]);
  assert.match(turnData(provider).duel, /your thrust got through/);
});

test('the parry needs every point of the line addressed: one missed costs a heart, all addressed parries, no list is as before', async (t) => {
  const { provider, encounter, say } = await inDuel(t);
  const all = await say(encounter, 'Abito a Roma e sto bene', { italian: true, points: [['where they live', true], ['how they are', true]] });
  assert.deepEqual([hearts(all.encounter), all.assessment.duel.deflected, all.encounter.duel.primed, all.assessment.duel.missedPoints], [[3, 3], true, true, undefined]);
  const missed = await say(all.encounter, 'Abito a Roma', { italian: true, points: [['where they live', true], ['how they are', false]] });
  assert.deepEqual([hearts(missed.encounter), missed.assessment.duel.deflected, missed.assessment.duel.heartLost, missed.encounter.duel.primed], [[2, 3], false, true, false]);
  assert.deepEqual(missed.assessment.duel.missedPoints, ['how they are']);
  assert.match(turnData(provider).duel, /your thrust got through: the player answered, but left something you said unanswered \("how they are"\), and lost a heart/);
  assert.match(judgeSystem(provider), /line_points/);
  const old = await say(missed.encounter, 'Abito a Roma', { italian: true });
  assert.deepEqual([hearts(old.encounter), old.assessment.duel.deflected, old.assessment.duel.missedPoints], [[2, 3], true, undefined]);
  const empty = await say(old.encounter, 'Sto bene', { italian: true, points: [] });
  assert.deepEqual([hearts(empty.encounter), empty.assessment.duel.deflected], [[2, 3], true]);
});

test('a question in the language strikes twice when a critical is primed, once otherwise, and spends the prime', async (t) => {
  const { provider, encounter, say } = await inDuel(t);
  const plain = await say(encounter, 'Sì. E tu', { answered: true, askedItalian: true }); // answered in English terms, asked in Italian: no prime
  assert.deepEqual([hearts(plain.encounter), plain.assessment.duel.critical], [[3, 2], false]);
  const primed = await say(plain.encounter, 'Abito a Roma', { italian: true });
  assert.deepEqual([hearts(primed.encounter), primed.encounter.duel.primed], [[3, 2], true]);
  const english = await say(primed.encounter, 'Where do you live', { answered: true, asked: true }); // a question in English: one heart, the prime kept
  assert.deepEqual([hearts(english.encounter), english.assessment.duel.critical, english.encounter.duel.primed], [[3, 1], false, true]);
  const critical = await say(english.encounter, 'Sto bene, e tu come stai', { italian: true, askedItalian: true });
  assert.deepEqual([hearts(critical.encounter), critical.assessment.duel.critical, critical.encounter.state], [[3, 0], true, 'resolved']);
  assert.match(turnData(provider).duel, /critical blow that cost you two hearts/);
});

test('an answer and a question both in the language, from no prime, are a critical at once', async (t) => {
  const { encounter, say } = await inDuel(t);
  const turn = await say(encounter, 'Sto bene, e tu come stai', { italian: true, askedItalian: true });
  assert.deepEqual([hearts(turn.encounter), turn.assessment.duel.critical, turn.encounter.duel.primed], [[3, 1], true, false]);
});

test('three questions win, one an answer at most, past the third reply; a player out of hearts fights on', async (t) => {
  const { encounter, say } = await inDuel(t, { serviceOptions: { exchangeLimit: 3 } });
  let current = encounter;
  for (let k = 0; k < 4; k += 1) current = (await say(current, 'banana', {})).encounter; // four answers that answer nothing
  assert.deepEqual(hearts(current), [0, 3]);
  assert.equal(current.state, 'ongoing', 'neither the third reply nor no hearts ends a duel');
  for (let k = 0; k < 2; k += 1) current = (await say(current, 'Where do you live', { asked: true })).encounter;
  assert.deepEqual([hearts(current), current.state], [[0, 1], 'ongoing']);
  const last = await say(current, 'And what do you do', { asked: true, answered: true });
  assert.deepEqual([hearts(last.encounter), last.encounter.state, last.assessment.duel.won], [[0, 0], 'resolved', true]);
  assert.ok(last.roadResult, 'the road counts the won duel');
});

test('the narrator is told the character is beaten on its last heart', async (t) => {
  const { provider, encounter, say } = await inDuel(t);
  let current = encounter;
  for (let k = 0; k < 3; k += 1) current = (await say(current, 'And you', { asked: true, answered: true })).encounter;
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

// 2026-12-05 (the owner): a hit in the 3D Word Pop costs the character one more heart, once an answer.
test('a Word Pop hit after an answer costs one more heart, once an answer, and wins on the last heart', async (t) => {
  const { runtime, learnerId, encounter, say } = await inDuel(t);
  const hit = (current) => runtime.service.duelHit(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() });
  await assert.rejects(hit(encounter), /only after an answer/);
  const first = await say(encounter, 'Where do you live', { answered: true, asked: true });
  assert.deepEqual(hearts(first.encounter), [3, 2]);
  const struck = await hit(first.encounter);
  assert.deepEqual([hearts(struck.encounter), struck.assessment.duel.hit, struck.encounter.state], [[3, 1], true, 'ongoing']);
  await assert.rejects(hit(struck.encounter), /had its hit/);
  await assert.rejects(hit(first.encounter), /changed in another tab/);
  const second = await say(struck.encounter, 'banana', {});
  const won = await hit(second.encounter);
  assert.deepEqual([hearts(won.encounter), won.assessment.duel.won, won.encounter.state], [[2, 0], true, 'resolved']);
  assert.ok(won.roadResult, 'the road counts the duel won by a hit');
  assert.ok(won.xpGained > 0);
});

// 2026-12-05 (the owner): a wrong tap in Word Slash lets the character's blow through: one heart, once an answer.
test('a Word Slash wound after an answer costs the player a heart and the primed critical, once an answer', async (t) => {
  const { runtime, learnerId, encounter, say } = await inDuel(t);
  const wound = (current) => runtime.service.duelWound(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() });
  const hit = (current) => runtime.service.duelHit(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() });
  await assert.rejects(wound(encounter), /only after an answer/);
  const first = await say(encounter, 'Where do you live', { answered: true, asked: true });
  assert.deepEqual(hearts(first.encounter), [3, 2]);
  const hurt = await wound(first.encounter);
  assert.deepEqual([hearts(hurt.encounter), hurt.assessment.duel.wound, hurt.assessment.duel.heartLost, hurt.encounter.state], [[2, 2], true, true, 'ongoing']);
  assert.equal(hurt.encounter.duel.primed, false);
  await assert.rejects(wound(hurt.encounter), /had its wound/);
  // The same answer's hit still counts after its wound (WordSlash.jsx sends the wound first).
  const struck = await hit(hurt.encounter);
  assert.deepEqual(hearts(struck.encounter), [2, 1]);
  const replayId = randomUUID();
  const second = await say(struck.encounter, 'banana', {});
  const once = await runtime.service.duelWound(learnerId, { encounterId: second.encounter.id, version: second.encounter.version, attemptId: replayId });
  const again = await runtime.service.duelWound(learnerId, { encounterId: second.encounter.id, version: second.encounter.version, attemptId: replayId });
  assert.deepEqual(hearts(again.encounter), hearts(once.encounter)); // the same attempt is answered as before
  assert.equal(again.replayed, true);
});
