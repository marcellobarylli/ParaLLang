// Round 243: the followers of the void. After every pull has been watched, one of them comes up out of the ground
// where the learner stands: a conversation of kind 'void' is put at their site (service.js `followerAfter`), with an
// authored figure who speaks of what is under the world (content/world/void.yaml, prompts/system/void.txt). It pulls
// nothing. 2026-12-06 (the owner): it is lore only (no objectives, nothing recorded), ends after the player's one
// answer, and is a duel nobody is hurt in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameContent } from '../src/content-loader.js';
import { PACING } from '../src/road/pacing.js';
import { api } from './helpers.js';
import { answer, moveTo, road, roadRuntime, startHere, talkHere } from './road-helpers.js';

const jump = (runtime, learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (runtime, learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });

// Plays the gate that closes the unit at `index` (streamlined) and returns the road after its pull was watched.
async function pullAfter(runtime, learnerId, units, index, number) {
  let view = (await jump(runtime, learnerId, { unitId: units[index].id, gate: true })).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  assert.ok(view.road.here.dungeon, 'the gate is in an old place');
  const turn = await talkHere(runtime, learnerId);
  assert.equal(turn.roadResult.worldEvent.number, number);
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.current, null, 'nobody is here until the pull has been watched');
  return (await seen(runtime, learnerId, number)).data;
}

test('the pack has the followers: one meeting a pull, the first naming the mushrooms and keeping the rest back', () => {
  const { followers, curriculum } = loadGameContent({ language: 'it' });
  assert.ok(followers.meetings.length >= curriculum.stages.length - 1, 'a meeting for every change of stage');
  const [first] = followers.meetings;
  assert.match(first.says.join(' '), /mushrooms/i);
  assert.doesNotMatch(first.says.join(' '), /void|abyss|spore|world/i, 'the first gives little away');
  assert.match(followers.figure, /mannequin/);
  assert.match(followers.figure, /cap/);
  assert.match(followers.figure, /white points/);
  // The white points are told only at the last meeting of a stitching (round 256: the finale's, after the B2 test, is apart).
  const ordinary = followers.meetings.filter((meeting) => !meeting.finale);
  ordinary.slice(0, -1).forEach((meeting) => assert.doesNotMatch(meeting.says.join(' '), /spores/i));
  assert.match(ordinary.at(-1).says.join(' '), /spores/i);
  assert.equal(new Set(followers.meetings.map((meeting) => meeting.name)).size, followers.meetings.length);
  // A bit more each time: no saying is said twice, and the words that name things come in order (the void at the
  // third meeting, the next world at the fourth, the spores at the fifth).
  // Round 255: a meeting's sayings under the ground (the descent's `hollow`) are its own too.
  const saysOf = (meeting) => [...meeting.says, ...(meeting.hollow?.says ?? []), ...(meeting.road?.says ?? [])]; // round 256: the finale's road
  const all = followers.meetings.flatMap(saysOf);
  assert.equal(new Set(all).size, all.length);
  const firstWith = (pattern) => followers.meetings.findIndex((meeting) => pattern.test(saysOf(meeting).join(' '))) + 1;
  assert.deepEqual([firstWith(/mushrooms/i), firstWith(/\bvoid\b/i), firstWith(/next one|next world/i), firstWith(/spores/i)], [1, 3, 4, 5]);
  assert.deepEqual([firstWith(/adds up/i), firstWith(/sea has left/i)], [2, 3], 'what they say of the land follows what is seen');
  assert.equal(PACING.hints.void, 1);
});

test('a watched pull puts a follower of the void where the learner stands, every time; their conversation is lore only and pulls nothing', async (t) => {
  const { runtime, content, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  const units = content.curriculum.units;
  await talkHere(runtime, learnerId);
  // The first change of stage (A1.1 to A1.2): the gate after the sixth unit.
  let view = await pullAfter(runtime, learnerId, units, 5, 1);
  const here = view.road.at;
  assert.equal(view.road.event, null);
  assert.equal(view.road.here.dungeon, null, 'the learner is out on the road again');
  assert.deepEqual([view.road.current.kind, view.road.current.character.name, view.road.current.title], ['void', 'Hub', 'Someone from below']);
  assert.match(view.road.current.character.description, /mannequin/);
  assert.ok(view.road.frontier.length > 0, 'the ways on are still there');
  // A reload: still there. Streamlined mode does not replace it with the next unit's conversation.
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.current.kind, 'void');
  const stored = (await runtime.service.loadEnvelope(learnerId)).road.current;
  assert.deepEqual([stored.node, stored.activity.kind, stored.activity.pull], [here, 'void', 1]);
  assert.equal(stored.activity.picks, undefined, 'nothing of the curriculum is picked');
  // The conversation: the narrator is told who this is, what it lets fall and what it keeps back.
  const prompts = [];
  const narrate = provider.narrate.bind(provider);
  provider.narrate = (messages) => { prompts.push(messages[0].content); return narrate(messages); };
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  assert.deepEqual([started.data.encounter.character.name, started.data.encounter.road.kind, started.data.encounter.road.title], ['Hub', 'void', 'Someone from below']);
  const system = prompts.at(-1);
  assert.match(system, /WHO Hub IS\. Hub is not one of the people of the road/);
  assert.match(system, /black hole opened in the ground/);
  assert.match(system, /The mushrooms have come up round it/);
  assert.match(system, /What Hub keeps back this time/);
  assert.match(system, /have already told this foreigner: Nothing\. This is the first of them/);
  assert.doesNotMatch(system, /THE WORLD Hub LIVES IN/, 'not the people of the road\'s block');
  assert.doesNotMatch(system, /\{\{/, 'every placeholder is filled');
  // 2026-12-06 (the owner): lore only: no objectives, and the prompt asks for no exercise.
  const definition = runtime.service.definition(runtime.service.encounters.get(learnerId));
  assert.deepEqual(definition.encounter.objectives, []);
  assert.deepEqual(started.data.encounter.openObjectives, []);
  assert.match(system, /This meeting asks nothing of the lessons/);
  assert.equal(definition.encounter.id, 'road_void_1');
  provider.narrate = narrate;
  // Finished after one answer: it counts as a conversation, records nothing, pulls nothing, and nobody waits here any more.
  const before = (await runtime.service.loadEnvelope(learnerId)).road;
  const turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.committedPlayerTurns ?? 1, 1);
  assert.deepEqual((await runtime.service.loadEnvelope(learnerId)).road.progress, before.progress, 'the curriculum\'s marks are untouched');
  assert.equal(turn.roadResult.kind, 'void');
  assert.equal(turn.roadResult.worldEvent, undefined);
  view = (await road(runtime, learnerId)).data;
  assert.deepEqual([view.road.current, view.road.event, view.road.step, view.road.pulled.length], [null, null, before.step + 1, 1]);
  assert.equal(view.curriculum.position.unitId, units[6].id, 'the curriculum is where it was');
  assert.equal(view.road.log[0].kind, 'void');
  // The second change of stage: another follower, the next meeting.
  view = await pullAfter(runtime, learnerId, units, 11, 2);
  assert.deepEqual([view.road.current.kind, view.road.current.character.name], ['void', 'Valley']);
  // Each reveals a bit more: the second is told what the first let fall, as already said, and has sayings of its own.
  provider.narrate = (messages) => { prompts.push(messages[0].content); return narrate(messages); };
  assert.equal((await startHere(runtime, learnerId)).status, 200);
  provider.narrate = narrate;
  const second = prompts.at(-1);
  assert.match(second, /have already told this foreigner: Hub said: .*The mushrooms have come up round it/);
  assert.match(second, /one step further than they went, and nothing beyond it: \(1\) The valley is deeper/);
  assert.doesNotMatch(second, /\{\{/);
  // Walking on leaves them behind, as any conversation may be left.
  view = (await moveTo(runtime, learnerId, view.road.rails, { leave: true })).data;
  assert.notEqual(view.road.current?.kind, 'void');
});

// 2026-12-06 (the owner): a follower of the void is fought as a duel (the class's wait game, the block and the
// attack played out) and takes no harm: its hearts and the player's stay whole. The one answer ends it, a question
// strikes (and does nothing), and the wait game's hit and wound are refused (the client sends neither).
test('a follower of the void is a duel nobody is hurt in, over after one answer', async (t) => {
  const { runtime, content, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  await talkHere(runtime, learnerId);
  await pullAfter(runtime, learnerId, content.curriculum.units, 5, 1);
  const started = await startHere(runtime, learnerId);
  assert.equal(started.data.encounter.road.kind, 'void');
  const whole = { hearts: { player: { left: 3, of: 3 }, foe: { left: 3, of: 3 } }, primed: false, void: true };
  assert.deepEqual(started.data.encounter.duel, whole);
  const prompts = [];
  const narrate = provider.narrate.bind(provider);
  provider.narrate = (messages) => { prompts.push(messages.at(-1).content); return narrate(messages); };
  const turn = await answer(runtime, learnerId, started.data.encounter, 'Chi sei? Da dove vieni?', { duel: true });
  provider.narrate = narrate;
  assert.equal(turn.encounter.state, 'resolved', 'one answer ends it');
  assert.deepEqual(turn.encounter.duel, whole, 'its hearts are all there, and so are the player\'s');
  assert.equal(turn.assessment.duel.struck, true, 'the question strikes');
  assert.equal(turn.assessment.duel.won, false, 'and wins nothing');
  assert.equal(turn.assessment.duel.void, true);
  assert.match(prompts.at(-1), /black cloud/);
  assert.match(prompts.at(-1), /this reply is the last of the conversation/i);
  await assert.rejects(runtime.service.duelHit(learnerId, { encounterId: turn.encounter.id, version: turn.encounter.version, attemptId: 'hit-1' }), /no harm/);
  await assert.rejects(runtime.service.duelWound(learnerId, { encounterId: turn.encounter.id, version: turn.encounter.version, attemptId: 'wound-1' }), /no harm/);
});

test('the full pacing has its follower too, and a pull beyond the last meeting is met by the last', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t); // streamlined off
  const units = content.curriculum.units;
  let view = (await jump(runtime, learnerId, { unitId: units[5].id, gate: true })).data;
  await moveTo(runtime, learnerId, view.road.frontier.find((site) => site.offer.kind === 'checkpoint').id);
  const turn = await talkHere(runtime, learnerId);
  assert.deepEqual(turn.roadResult.worldEvent, { kind: 'pull', number: 1, from: 'A1.1', to: 'A1.2' });
  view = (await seen(runtime, learnerId, 1)).data;
  assert.deepEqual([view.road.current.kind, view.road.current.character.name], ['void', 'Hub']);
  const { describeActivity } = await import('../src/road/encounters.js');
  const { graphFor } = await import('../src/road/graph.js');
  const { createTerrain } = await import('../src/road/terrain.js');
  const node = graphFor(view.road.seed, createTerrain).node(view.road.at);
  const late = describeActivity({ curriculum: content.curriculum, seed: view.road.seed, node, step: 3, activity: { kind: 'void', pull: 40, picks: [] }, currentUnitId: units[6].id, followers: content.followers });
  assert.equal(late.character.name, content.followers.meetings.filter((meeting) => !meeting.finale).at(-1).name); // round 256: never the finale's
});
