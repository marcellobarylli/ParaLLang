// Round 255: the descent. A follower of the void comes after every stitching, with certainty and at no other time;
// after the stitching from A2 to B1 the follower's conversation ends "Follow me", the conversation under the ground
// (in a world tree, `part: 'hollow'`) goes on from it with no second greeting, ends with the question of the
// stitching, and the learner cannot walk away from either.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameContent } from '../src/content-loader.js';
import { meetingFor } from '../src/road/characters.js';
import { descentPull, followerPicks } from '../src/road/service.js';
import { emptyProgress } from '../src/road/pacing.js';
import { api } from './helpers.js';
import { moveTo, road, roadRuntime, startHere, talkHere } from './road-helpers.js';

const jump = (runtime, learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (runtime, learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });

// Plays the gate that closes the unit at `index` (streamlined), and watches its pull. Returns the road view.
async function pullAfter(runtime, learnerId, units, index, number) {
  let view = (await jump(runtime, learnerId, { unitId: units[index].id, gate: true })).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  const turn = await talkHere(runtime, learnerId);
  assert.equal(turn.roadResult.worldEvent?.number, number, `the gate after unit ${index + 1} pulls`);
  assert.equal((await road(runtime, learnerId)).data.road.current, null, 'nobody until the pull is watched');
  return { view: (await seen(runtime, learnerId, number)).data, event: turn.roadResult.worldEvent };
}

// Captures every prompt the narrator is sent while `run` runs: [{ system, user }].
async function prompts(provider, run) {
  const seenPrompts = [];
  const narrate = provider.narrate.bind(provider);
  provider.narrate = (messages) => { seenPrompts.push({ system: messages[0].content, user: messages.at(-1).content }); return narrate(messages); };
  try { await run(); } finally { provider.narrate = narrate; }
  return seenPrompts;
}

const lastLine = (turn) => turn.encounter.transcript.filter((item) => item.role === 'npc').at(-1).dialogue;

test('the descent is the stitching from A2 to B1, and has its own meeting whatever the pull\'s number', () => {
  assert.equal(descentPull({ from: 'A2.2', to: 'B1.1' }), true);
  assert.equal(descentPull({ from: 'A2', to: 'B1' }), true);
  for (const pull of [{ from: 'A1.1', to: 'A1.2' }, { from: 'A1.2', to: 'A2.1' }, { from: 'A2.1', to: 'A2.2' }, { from: 'B1.1', to: 'B1.2' }, null]) assert.equal(descentPull(pull), false);
  const { followers, followerLines } = loadGameContent({ language: 'it' });
  assert.equal(meetingFor(followers, { pull: 1, descent: true }).name, 'Vessel');
  assert.equal(meetingFor(followers, { pull: 4, descent: true }).name, 'Vessel');
  assert.deepEqual([1, 2, 3, 4, 5, 9].map((pull) => meetingFor(followers, { pull }).name), ['Hub', 'Valley', 'Root', 'Still', 'Still', 'Still']);
  assert.ok(followers.meetings.find((meeting) => meeting.descent).hollow.says.length > 0);
  for (const code of ['it', 'es', 'fr', 'de', 'ja', 'zh']) {
    const lines = loadGameContent({ language: code }).followerLines;
    assert.equal(lines.follow.translation, 'Follow me.', code);
    assert.equal(lines.stitching.translation, 'Do you wish to continue the stitching? Well, either way, you have no choice.', code);
  }
  assert.equal(followerLines.follow.native, 'Seguimi.');
});

test('a follower always has objectives to ask: followerPicks when no lesson is marked done', () => {
  const { curriculum } = loadGameContent({ language: 'it' });
  const picks = followerPicks(curriculum, emptyProgress(curriculum));
  assert.ok(picks.length > 0);
  for (const [lessonId, objectiveId] of picks) assert.ok(curriculum.lessonsById.get(lessonId).lesson.objectives.some((objective) => objective.id === objectiveId));
});

test('a conversation waiting where the pull is watched gives way to the follower', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t, { streamlined: true });
  const units = content.curriculum.units;
  await talkHere(runtime, learnerId);
  let view = (await jump(runtime, learnerId, { unitId: units[5].id, gate: true })).data;
  await moveTo(runtime, learnerId, view.road.rails);
  await talkHere(runtime, learnerId);
  // Something else waits at the site before the pull is reported seen.
  const envelope = await runtime.service.loadEnvelope(learnerId);
  envelope.road.current = { node: envelope.road.at, step: envelope.road.step, activity: { kind: 'review', picks: followerPicks(content.curriculum, envelope.road.progress) } };
  await runtime.service.storage.save(envelope);
  view = (await seen(runtime, learnerId, 1)).data;
  assert.deepEqual([view.road.current.kind, view.road.current.character.name], ['void', 'Hub']);
});

test('one follower meeting after each of the five stitchings and none between; A2 to B1 leads below and back', async (t) => {
  const { runtime, content, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  const units = content.curriculum.units;
  await talkHere(runtime, learnerId);
  const met = [];
  for (const [number, index] of [[1, 5], [2, 11], [3, 17], [4, 23], [5, 29]]) {
    const { view, event } = await pullAfter(runtime, learnerId, units, index, number);
    const descent = descentPull(event);
    assert.equal(descent, number === 4, 'only the stitching from A2 to B1 is the descent');
    assert.deepEqual([view.road.current.kind, view.road.current.pull, view.road.current.descent, view.road.current.part], ['void', number, descent, null]);
    met.push(view.road.current.character.name);
    if (!descent) {
      const turn = await talkHere(runtime, learnerId);
      assert.equal(turn.roadResult.descent, undefined);
      assert.equal((await road(runtime, learnerId)).data.road.current, null);
      continue;
    }
    // The descent: no walking away, not even by leaving.
    const away = view.road.frontier[0].id;
    for (const extra of [{}, { leave: true }]) {
      const refused = await moveTo(runtime, learnerId, away, extra);
      assert.equal(refused.status, 409);
      assert.equal(refused.data.error.code, 'FOLLOWER_LEADS');
    }
    // The surface conversation: its prompt says how it ends, and the game adds "Follow me".
    const above = await prompts(provider, () => startHere(runtime, learnerId));
    assert.match(above.at(-1).system, /a black hole opened in the ground where the player stands, and Vessel came up out of it/);
    assert.match(above.at(-1).system, /HOW THIS CONVERSATION ENDS .*"Follow me\."/);
    assert.match(above.at(-1).system, /There is more below than dark/);
    assert.doesNotMatch(above.at(-1).system, /The mushrooms eat what is left of old worlds/, 'the belief is kept for below');
    const follow = await talkHere(runtime, learnerId);
    assert.equal(follow.roadResult.descent, 'follow');
    assert.match(lastLine(follow).native, /Seguimi\.$/);
    assert.match(lastLine(follow).translation, /Follow me\.$/);
    // Under the ground: the same site, the same follower, the conversation going on.
    let below = (await road(runtime, learnerId)).data;
    assert.deepEqual([below.road.current.kind, below.road.current.part, below.road.current.descent, below.road.current.character.name], ['void', 'hollow', true, 'Vessel']);
    assert.equal((await moveTo(runtime, learnerId, away, { leave: true })).data.error.code, 'FOLLOWER_LEADS');
    const stored = (await runtime.service.loadEnvelope(learnerId)).road.current.activity;
    assert.ok(stored.handoff.lines.length >= 2, 'the surface lines are kept in the save');
    assert.match(stored.handoff.lines.at(-1).line, /Seguimi\.$/);
    const hollow = await prompts(provider, () => startHere(runtime, learnerId));
    const opening = hollow.at(-1);
    assert.match(opening.user, /carry on the conversation between Vessel and the player/);
    assert.doesNotMatch(opening.user, /introduce Vessel/);
    const turnData = JSON.parse(opening.user.split('TURN DATA: ').at(-1));
    assert.equal(turnData.task, 'continuation');
    assert.equal(turnData.earlier_conversation.at(-1).line, stored.handoff.lines.at(-1).line);
    assert.equal(turnData.weather, undefined, 'no weather under the ground');
    assert.match(opening.system, /halfway down the tree/);
    assert.match(opening.system, /Vessel itself, above ground a little earlier, said: The dark goes lower each time/);
    assert.match(opening.system, /The mushrooms eat what is left of old worlds/);
    assert.match(opening.system, /"Do you wish to continue the stitching\? Well, either way, you have no choice\."/);
    assert.doesNotMatch(opening.system, /\{\{/);
    assert.equal(runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.id, 'road_void_4_hollow');
    const rise = await talkHere(runtime, learnerId);
    assert.equal(rise.roadResult.descent, 'rise');
    assert.match(lastLine(rise).native, /non hai scelta\.$/);
    below = (await road(runtime, learnerId)).data;
    assert.equal(below.road.current, null, 'back up: the road goes on');
    assert.equal((await moveTo(runtime, learnerId, below.road.rails)).status, 200);
    assert.notEqual((await road(runtime, learnerId)).data.road.current?.kind, 'void', 'no follower without a stitching');
  }
  assert.deepEqual(met, ['Hub', 'Valley', 'Root', 'Vessel', 'Still']);
});

test('a developer\'s jump that makes A2 to B1 the first pull still plays the descent', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t, { streamlined: true });
  await talkHere(runtime, learnerId);
  const { view } = await pullAfter(runtime, learnerId, content.curriculum.units, 23, 1);
  assert.deepEqual([view.road.current.character.name, view.road.current.descent], ['Vessel', true]);
});
