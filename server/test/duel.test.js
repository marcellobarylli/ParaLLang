// 2026-12-05 (the owner): the encounter as a sword duel. The character's line is its attack. A question the player
// asks is the player's attack: one heart, a critical (two) when it is in the language and a critical is primed; one
// question an answer at most. Three hearts each; the duel is won when the character has none left. 2026-12-06 (the
// owner): hearts in halves; the wait game costs each side half a heart at most; a player out of hearts starts again.
// 2026-12-06 (the owner), the block: while any of the conversation's first three objectives is open, an answer blocks
// when all three are met, in the language or in English, and each one not met costs a heart, every turn; one met in the
// language primes a critical. Once all are met, any statement of the player's own blocks, and one in the language
// primes a critical. The web client asks for the duel with each answer (`duel: true`).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { DUEL_HEARTS } from '../src/learning-service.js';
import { scoreOf } from '../src/road/pacing.js';
import { answer, roadRuntime, startHere } from './road-helpers.js';

const judgeSystem = (provider) => provider.calls.filter((call) => call.options.schemaName === 'dialogue_assessment').at(-1).messages[0].content;
const turnData = (provider) => JSON.parse(provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').at(-1).messages.at(-1).content.split('TURN DATA: ').at(-1));
const hearts = (encounter) => [encounter.duel.hearts.player.left, encounter.duel.hearts.foe.left];

// A road conversation begun, with a judge scripted per answer: the verdict gives the objectives met in Italian
// (`met`, `passed`) or in English (`done`), or `all` of them ('it' or 'en'), and the turn's statement (`stated`, in any
// language; `italian`, in Italian) and question (`asked`, `askedItalian`).
async function inDuel(t, options = {}) {
  const context = await roadRuntime(t, { streamlined: true, ...options });
  const { runtime, provider, learnerId } = context;
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  const objectives = runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.objectives;
  let next = null;
  provider.rubrics = [];
  provider.grade = (messages) => {
    const marker = 'AUTHORED RUBRIC: ';
    const system = messages[0].content;
    const rubric = JSON.parse(system.slice(system.indexOf(marker) + marker.length, system.indexOf('\nReturn only structured JSON.')));
    provider.rubrics.push(rubric.map((objective) => objective.id));
    const { met = [], passed = [], done = [], all = null, stated = false, italian = false, asked = false, askedItalian = false, correction = null } = next ?? {};
    return {
      objective_results: rubric.map((objective) => {
        const inItalian = all === 'it' || met.includes(objective.id) || passed.includes(objective.id);
        return { objective_id: objective.id, met: inItalian, passed: passed.includes(objective.id), attempted: inItalian || all === 'en' || done.includes(objective.id), feedback: 'Fine.', vocabulary_evidence: [] };
      }),
      stated: stated || italian, stated_in_language: italian, asked_question: asked || askedItalian, question_in_language: askedItalian, question: asked || askedItalian ? 'E tu?' : null,
      overall_feedback: 'Well fought.', correction, correction_translation: correction ? 'Corrected.' : null,
    };
  };
  const say = async (encounter, text, verdict, extra = {}) => { next = verdict; return answer(runtime, learnerId, encounter, text, { duel: true, ...extra }); };
  return { ...context, encounter: started.data.encounter, objectives, say };
}

test('a duel starts with three hearts each and asks the duel\'s judge', async (t) => {
  const { provider, encounter, objectives, say } = await inDuel(t);
  assert.deepEqual(encounter.duel, { hearts: { player: { left: DUEL_HEARTS, of: DUEL_HEARTS }, foe: { left: DUEL_HEARTS, of: DUEL_HEARTS } }, primed: false });
  const turn = await say(encounter, 'Hi, I am Ada. And you, how are you', { all: 'en', asked: true });
  assert.match(judgeSystem(provider), /sword duel fought with words/);
  assert.match(judgeSystem(provider), /dictation drops question marks/);
  assert.match(judgeSystem(provider), /stated_in_language/);
  assert.doesNotMatch(judgeSystem(provider), /line_points/);
  assert.deepEqual(provider.rubrics[0], objectives.slice(0, 3).map((objective) => objective.id), 'the first three objectives are judged');
  assert.deepEqual(hearts(turn.encounter), [3, 2], 'all three said in English block; the question in English struck once');
  assert.deepEqual({ ...turn.assessment.duel, hearts: undefined }, { deflected: true, heartLost: false, heartsLost: 0, inLanguage: false, primed: false, struck: true, critical: false, asked: true, askedInLanguage: false, question: 'E tu?', won: false, hearts: undefined });
  assert.ok(turn.assessment.objectiveResults.every((result) => result.passed && result.corrected), 'said in English, they close as corrected');
  assert.deepEqual(turn.encounter.openObjectives, []);
  assert.match(turnData(provider).duel, /blocked your thrust, answering in English\. Then their question struck you/);
  assert.match(turnData(provider).duel, /End on one question/);
  assert.equal(turn.encounter.state, 'ongoing');
});

// 2026-12-06 (the owner): the three objectives decide the block.
test('each of the three objectives not met costs a heart, every turn; one met in Italian primes; all met block', async (t) => {
  const { provider, encounter, objectives, say } = await inDuel(t);
  const [first, second, third] = objectives;
  // Two met in Italian (one with slips), the third not: a heart, and a critical primed all the same.
  const two = await say(encounter, 'Ciao, mi kiamo Ada', { met: [first.id], passed: [second.id], correction: 'Ciao, mi chiamo Ada.' });
  assert.deepEqual([hearts(two.encounter), two.assessment.duel.heartsLost, two.assessment.duel.deflected, two.encounter.duel.primed], [[2, 3], 1, false, true]);
  assert.deepEqual(two.assessment.duel.unmet, [third.id]);
  assert.deepEqual(two.encounter.openObjectives.map((objective) => objective.id), [third.id]);
  assert.equal(two.assessment.objectiveResults.find((result) => result.objectiveId === first.id).corrected, true);
  assert.equal(two.assessment.correction.heartLost, true);
  assert.match(turnData(provider).duel, new RegExp(`has still not done one thing this conversation asks of them \\("${third.prompt.replace(/[.?]/g, '\\$&')}"\\), and lost a heart`));
  // Still not met: another heart. Only the open one is judged.
  const again = await say(two.encounter, 'Bene', { italian: true });
  assert.deepEqual([hearts(again.encounter), again.assessment.duel.heartsLost], [[1, 3], 1]);
  assert.deepEqual(provider.rubrics.at(-1), [third.id]);
  assert.equal(again.encounter.duel.primed, false, 'nothing met in Italian, and the blow that got through spent the prime');
  // Met in English: all three are met, the answer blocks.
  const last = await say(again.encounter, 'I am fine', { done: [third.id] });
  assert.deepEqual([hearts(last.encounter), last.assessment.duel.deflected, last.assessment.duel.inLanguage, last.encounter.duel.primed], [[1, 3], true, false, false]);
  assert.deepEqual(last.encounter.openObjectives, []);
  // With all three met, any statement blocks: the judge is given no objective.
  const english = await say(last.encounter, 'Yes, it is a nice day', { stated: true });
  assert.deepEqual([hearts(english.encounter), english.assessment.duel.deflected, english.encounter.duel.primed], [[1, 3], true, false]);
  assert.deepEqual(provider.rubrics.at(-1), []);
  assert.match(turnData(provider).duel, /blocked your thrust, answering in English/);
  const italian = await say(english.encounter, 'Che bella giornata', { italian: true });
  assert.deepEqual([hearts(italian.encounter), italian.assessment.duel.deflected, italian.assessment.duel.inLanguage, italian.encounter.duel.primed], [[1, 3], true, true, true]);
  // No statement at all: a heart.
  const nothing = await say(italian.encounter, 'banana', {});
  assert.deepEqual([hearts(nothing.encounter), nothing.assessment.duel.deflected, nothing.encounter.duel.primed], [[0, 3], false, false]);
  assert.match(turnData(provider).duel, /said nothing of their own, and lost a heart/);
});

test('three objectives not met cost three hearts at once', async (t) => {
  const { encounter, say } = await inDuel(t);
  const none = await say(encounter, 'banana', {});
  assert.deepEqual([hearts(none.encounter), none.assessment.duel.heartsLost, none.encounter.state], [[0, 3], 3, 'ongoing']);
  await assert.rejects(say(none.encounter, 'Sto bene', { italian: true }), /no hearts left/);
});
test('a question in the language strikes twice when a critical is primed, once otherwise, and spends the prime', async (t) => {
  const { provider, encounter, say } = await inDuel(t);
  const plain = await say(encounter, 'Ciao, I am Ada, fine. E tu', { all: 'en', askedItalian: true }); // all met in English, asked in Italian: no prime
  assert.deepEqual([hearts(plain.encounter), plain.assessment.duel.critical], [[3, 2], false]);
  const primed = await say(plain.encounter, 'Abito a Roma', { italian: true });
  assert.deepEqual([hearts(primed.encounter), primed.encounter.duel.primed], [[3, 2], true]);
  const english = await say(primed.encounter, 'I live here. Where do you live', { stated: true, asked: true }); // a question in English: one heart, the prime kept
  assert.deepEqual([hearts(english.encounter), english.assessment.duel.critical, english.encounter.duel.primed], [[3, 1], false, true]);
  const critical = await say(english.encounter, 'Sto bene, e tu come stai', { italian: true, askedItalian: true });
  assert.deepEqual([hearts(critical.encounter), critical.assessment.duel.critical, critical.encounter.state, critical.encounter.duel.primed], [[3, 0], true, 'resolved', false]);
  assert.match(turnData(provider).duel, /critical blow that cost you two hearts/);
});

test('an answer and a question both in the language, from no prime, are a critical at once', async (t) => {
  const { encounter, say } = await inDuel(t);
  const turn = await say(encounter, 'Ciao, mi chiamo Ada, sto bene, e tu come stai', { all: 'it', askedItalian: true });
  assert.deepEqual([hearts(turn.encounter), turn.assessment.duel.critical, turn.encounter.duel.primed], [[3, 1], true, false]);
});

test('three questions win, one an answer at most, past the third reply', async (t) => {
  const { encounter, say } = await inDuel(t, { serviceOptions: { exchangeLimit: 3 } });
  let current = (await say(encounter, 'Hi, I am Ada, I am fine', { all: 'en' })).encounter;
  for (let k = 0; k < 2; k += 1) current = (await say(current, 'banana', {})).encounter; // two answers that say nothing
  assert.deepEqual(hearts(current), [1, 3]);
  for (let k = 0; k < 2; k += 1) current = (await say(current, 'I live here. Where do you live', { stated: true, asked: true })).encounter;
  assert.deepEqual([hearts(current), current.state], [[1, 1], 'ongoing'], 'the third reply does not end a duel');
  const last = await say(current, 'I work. And what do you do', { stated: true, asked: true });
  assert.deepEqual([hearts(last.encounter), last.encounter.state, last.assessment.duel.won], [[1, 0], 'resolved', true]);
  assert.ok(last.roadResult, 'the road counts the won duel');
});

// 2026-12-06 (the owner): hearts run out, the conversation is started again.
test('a player out of hearts is beaten: no answer and no hit counts until the conversation is started again', async (t) => {
  const { runtime, learnerId, encounter, say } = await inDuel(t);
  const current = (await say(encounter, 'banana', {})).encounter;
  assert.deepEqual([hearts(current), current.state], [[0, 3], 'ongoing']);
  await assert.rejects(say(current, 'Where do you live', { asked: true }), /no hearts left/);
  await assert.rejects(runtime.service.duelHit(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() }), /no hearts left/);
});

test('the narrator is told the character is beaten on its last heart', async (t) => {
  const { provider, encounter, say } = await inDuel(t);
  let current = (await say(encounter, 'Hi, I am Ada, fine. And you', { all: 'en', asked: true })).encounter;
  for (let k = 0; k < 2; k += 1) current = (await say(current, 'Nice. And you', { stated: true, asked: true })).encounter;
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
test('a Word Pop hit after an answer costs half a heart more, once an answer, and wins on the last half', async (t) => {
  const { runtime, learnerId, encounter, say } = await inDuel(t);
  const hit = (current) => runtime.service.duelHit(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() });
  await assert.rejects(hit(encounter), /only after an answer/);
  const first = await say(encounter, 'Hi, I am Ada, fine. Where do you live', { all: 'en', asked: true });
  assert.deepEqual(hearts(first.encounter), [3, 2]);
  const struck = await hit(first.encounter);
  assert.deepEqual([hearts(struck.encounter), struck.assessment.duel.hit, struck.encounter.state], [[3, 1.5], true, 'ongoing']);
  await assert.rejects(hit(struck.encounter), /had its hit/);
  await assert.rejects(hit(first.encounter), /changed in another tab/);
  const critical = await say(struck.encounter, 'Sto bene, e tu come stai', { italian: true, askedItalian: true });
  assert.deepEqual([hearts(critical.encounter), critical.encounter.state], [[3, 0], 'resolved'], 'a critical on 1.5 hearts');
  const { runtime: otherRuntime, learnerId: otherId, encounter: other, say: sayOther } = await inDuel(t);
  const hitOther = (now) => otherRuntime.service.duelHit(otherId, { encounterId: now.id, version: now.version, attemptId: randomUUID() });
  let current = other;
  current = (await sayOther(current, 'Hi, I am Ada, fine. And you', { all: 'en', asked: true })).encounter;
  current = (await sayOther(current, 'Nice. And you', { stated: true, asked: true })).encounter;
  current = (await hitOther(current)).encounter;
  assert.deepEqual(hearts(current), [3, 0.5]);
  const second = await sayOther(current, 'banana', {});
  const won = await hitOther(second.encounter);
  assert.deepEqual([hearts(won.encounter), won.assessment.duel.won, won.encounter.state], [[2, 0], true, 'resolved']);
  assert.ok(won.roadResult, 'the road counts the duel won by a hit');
  assert.ok(won.xpGained > 0);
});

// 2026-12-05 (the owner): a wrong tap in Word Slash lets the character's blow through: one heart, once an answer.
test('a Word Slash wound after an answer costs the player half a heart and the primed critical, once an answer', async (t) => {
  const { runtime, learnerId, encounter, say } = await inDuel(t);
  const wound = (current) => runtime.service.duelWound(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() });
  const hit = (current) => runtime.service.duelHit(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID() });
  await assert.rejects(wound(encounter), /only after an answer/);
  const first = await say(encounter, 'Ciao, mi chiamo Ada, sto bene', { all: 'it' });
  assert.deepEqual([hearts(first.encounter), first.encounter.duel.primed], [[3, 3], true]);
  const hurt = await wound(first.encounter);
  assert.deepEqual([hearts(hurt.encounter), hurt.assessment.duel.wound, hurt.assessment.duel.heartLost, hurt.encounter.state], [[2.5, 3], true, true, 'ongoing']);
  assert.equal(hurt.encounter.duel.primed, false);
  await assert.rejects(wound(hurt.encounter), /had its wound/);
  // The same answer's hit still counts after its wound (WordSlash.jsx sends the wound first).
  const struck = await hit(hurt.encounter);
  assert.deepEqual(hearts(struck.encounter), [2.5, 2.5]);
  // An answer that says nothing lets the blow through, and the game's wound on top: a heart and a half.
  const missed = await say(struck.encounter, 'banana', {});
  assert.deepEqual(hearts(missed.encounter), [1.5, 2.5]);
  const twice = await wound(missed.encounter);
  assert.deepEqual(hearts(twice.encounter), [1, 2.5]);
  const replayId = randomUUID();
  const second = await say(twice.encounter, 'Rome', { stated: true });
  const once = await runtime.service.duelWound(learnerId, { encounterId: second.encounter.id, version: second.encounter.version, attemptId: replayId });
  const again = await runtime.service.duelWound(learnerId, { encounterId: second.encounter.id, version: second.encounter.version, attemptId: replayId });
  assert.deepEqual(hearts(again.encounter), hearts(once.encounter)); // the same attempt is answered as before
  assert.equal(again.replayed, true);
});

// 2026-12-06 (the owner): in a gate (the legacy dungeons' tests) the duel ends when the character has no hearts left,
// whatever objectives are still open; the open ones count as missed in the gate's score.
test('a gate\'s duel is won when the character has no hearts left, with an objective still open', async (t) => {
  const { runtime, learnerId, encounter, objectives, say } = await inDuel(t);
  const session = runtime.service.encounters.get(learnerId);
  session.road.activity = { ...session.road.activity, kind: 'gate' };
  const [first, second, third] = objectives;
  // Two passed in Italian and a question in Italian: a critical; the third not met costs a heart.
  const opening = await say(encounter, 'Ciao, mi chiamo Ada. E tu', { passed: [first.id, second.id], askedItalian: true });
  assert.deepEqual([hearts(opening.encounter), opening.encounter.state], [[2, 1], 'ongoing']);
  const last = await say(opening.encounter, 'E tu', { askedItalian: true });
  assert.deepEqual([hearts(last.encounter), last.encounter.state, last.assessment.duel.won], [[1, 0], 'resolved', true]);
  assert.ok(last.roadResult, 'the road counts the won gate');
  // Two met (as understood: the scripted judge quotes no words, so each counts half) and the third missed.
  assert.equal(last.roadResult.score, Math.round(scoreOf({ total: 3, corrected: 2, missed: 1 }) * 100) / 100, `${third.id} open`);
  assert.equal(last.assessment.heartBonus.hearts, 1, 'the hearts kept earn the gate\'s bonus');
});
