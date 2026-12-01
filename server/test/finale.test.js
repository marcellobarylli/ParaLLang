// Round 256: the finale. The B2 test (the curriculum's last gate) is the last stitching: a pull from B1.2 to B2, and
// after it, as usual, a follower of the void (Return). Its conversation ends "Follow me"; the game's final
// conversation, on what is left of the road (`part: 'road'`), goes on from it with no second greeting and ends on the
// pack's last line; the learner cannot walk away from either, and the road view carries what the page plays between
// them (the lines in flight, the narrator's passage, the journey).
import test from 'node:test';
import assert from 'node:assert/strict';
import { meetingFor } from '../src/road/characters.js';
import { finalePull } from '../src/road/service.js';
import { finished, jumpProgress, emptyProgress } from '../src/road/pacing.js';
import { loadGameContent } from '../src/content-loader.js';
import { api } from './helpers.js';
import { moveTo, road, roadRuntime, setMode, startHere, talkHere } from './road-helpers.js';

const jump = (runtime, learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (runtime, learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });
const lastLine = (turn) => turn.encounter.transcript.filter((item) => item.role === 'npc').at(-1).dialogue;
async function prompts(provider, run) {
  const seenPrompts = [];
  const narrate = provider.narrate.bind(provider);
  provider.narrate = (messages) => { seenPrompts.push({ system: messages[0].content, user: messages.at(-1).content }); return narrate(messages); };
  try { await run(); } finally { provider.narrate = narrate; }
  return seenPrompts;
}

test('the finale has its own meeting, which no other pull meets', () => {
  const { followers, curriculum } = loadGameContent({ language: 'it' });
  assert.equal(meetingFor(followers, { pull: 6, finale: true }).name, 'Return');
  assert.equal(meetingFor(followers, { pull: 1, finale: true }).name, 'Return');
  assert.deepEqual([1, 2, 3, 5, 6, 9].map((pull) => meetingFor(followers, { pull }).name), ['Hub', 'Valley', 'Root', 'Still', 'Still', 'Still']);
  assert.equal(finalePull({ from: 'B1.2', to: 'B2', finale: true }), true);
  assert.equal(finalePull({ from: 'A2.2', to: 'B1.1' }), false);
  // Finished: every unit complete and, streamlined, the last gate played.
  const last = curriculum.units.length - 1;
  const owed = jumpProgress(curriculum, emptyProgress(), { index: last, gate: true, streamlined: true, step: 40 });
  assert.equal(finished(curriculum, owed, { streamlined: true }), false);
  assert.equal(finished(curriculum, emptyProgress(), { streamlined: true }), false);
});

test('the B2 test pulls the land and brings Return, who leads to the final conversation on the road', async (t) => {
  const { runtime, content, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  const units = content.curriculum.units;
  await talkHere(runtime, learnerId);
  let view = (await jump(runtime, learnerId, { unitId: units.at(-1).id, gate: true })).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  const test2 = await talkHere(runtime, learnerId);
  assert.deepEqual(test2.roadResult.worldEvent, { kind: 'pull', number: 1, from: 'B1.2', to: 'B2', finale: true });
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.current, null, 'nobody until the pull is watched');
  assert.deepEqual([view.road.event.pull.from, view.road.event.pull.to, view.road.event.pull.finale], ['B1.2', 'B2', true]);
  view = (await seen(runtime, learnerId, 1)).data;
  assert.deepEqual([view.road.current.kind, view.road.current.character.name, view.road.current.finale, view.road.current.descent, view.road.current.part], ['void', 'Return', true, false, null]);
  // What the page plays after "Follow me" is there already.
  assert.deepEqual(view.road.finale.back, { native: "È ora di tornare all'inizio.", translation: 'Time to go back to the beginning.' });
  assert.equal(view.road.finale.began.translation, 'This is where your journey began.');
  assert.match(view.road.finale.narration.segments.map((segment) => segment.text).join(''), /^In the darkness, you find the road, or what is left of it\./);
  const stored = (await runtime.service.loadEnvelope(learnerId)).road;
  assert.equal(view.road.finale.walk[0], stored.walk[0], 'the journey from its start');
  assert.equal(view.road.finale.walk.at(-1), view.road.at);
  // No walking away.
  const away = view.road.frontier[0]?.id;
  if (away) assert.equal((await moveTo(runtime, learnerId, away, { leave: true })).data.error.code, 'FOLLOWER_LEADS');
  // The surface conversation tells a bit more and ends with "Follow me".
  const above = await prompts(provider, () => startHere(runtime, learnerId));
  assert.match(above.at(-1).system, /a black hole opened in the ground where the player stands, and Return came up out of it/);
  assert.match(above.at(-1).system, /HOW THIS CONVERSATION ENDS .*"Follow me\."/);
  assert.match(above.at(-1).system, /The places beside it have gone down too/);
  assert.match(above.at(-1).system, /Still said: These are not stars/, 'the earlier meetings count as said');
  const follow = await talkHere(runtime, learnerId);
  assert.equal(follow.roadResult.finale, 'follow');
  assert.equal(follow.roadResult.descent, undefined);
  assert.match(lastLine(follow).native, /Seguimi\.$/);
  // The final conversation: the same site, going on from the first, on the road.
  view = (await road(runtime, learnerId)).data;
  assert.deepEqual([view.road.current.part, view.road.current.finale, view.road.current.character.name], ['road', true, 'Return']);
  assert.ok(view.road.finale, 'the page can still play the flight after a reload');
  if (away) assert.equal((await moveTo(runtime, learnerId, away, { leave: true })).data.error.code, 'FOLLOWER_LEADS');
  const final = await prompts(provider, () => startHere(runtime, learnerId));
  const opening = final.at(-1);
  assert.equal(JSON.parse(opening.user.split('TURN DATA: ').at(-1)).task, 'continuation');
  assert.match(opening.system, /broken piece of the road, the first stretch of it the player ever walked/);
  assert.match(opening.system, /the word for road and the word for the Way are the same word/);
  assert.match(opening.system, /"Rest now\. The road does nothing, and yet nothing is left undone\."/);
  assert.doesNotMatch(opening.system, /\{\{/);
  assert.equal(runtime.service.definition(runtime.service.encounters.get(learnerId)).encounter.id, 'road_void_1_road');
  const end = await talkHere(runtime, learnerId);
  assert.equal(end.roadResult.finale, 'end');
  assert.match(lastLine(end).native, /nulla resta incompiuto\.$/);
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.current, null, 'the road goes on');
  assert.equal(view.road.finale, undefined);
  assert.equal((await moveTo(runtime, learnerId, view.road.rails)).status, 200);
  view = (await road(runtime, learnerId)).data;
  assert.notEqual(view.road.current?.kind, 'void', 'no follower without a stitching');
  const after = await talkHere(runtime, learnerId);
  assert.equal(after.roadResult.worldEvent, undefined, 'nothing more is pulled once the curriculum is finished');
});

test('Streamlined turned off before the last gate still brings the finale, at the next conversation, once (Codex critique 2, finding 3)', async (t) => {
  const { runtime, content, learnerId } = await roadRuntime(t, { streamlined: true });
  await talkHere(runtime, learnerId);
  let view = (await jump(runtime, learnerId, { unitId: content.curriculum.units.at(-1).id, gate: true })).data;
  await setMode(runtime, learnerId, false);
  view = (await road(runtime, learnerId)).data;
  view = (await moveTo(runtime, learnerId, view.road.rails)).data;
  const next = await talkHere(runtime, learnerId);
  assert.deepEqual(next.roadResult.worldEvent, { kind: 'pull', number: 1, from: next.roadResult.worldEvent.from, to: 'B2', finale: true });
  view = (await seen(runtime, learnerId, 1)).data;
  assert.equal(view.road.current.character.name, 'Return');
});
