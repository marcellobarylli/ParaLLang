// Round 257: the public demo (a few conversations with the model, then Word Pop encounters from the unit's words),
// Word Pop as the fallback when the model's credit is spent, and the players counted by a hashed address.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PlayerLedger } from '../src/players.js';
import { isSpent } from '../src/llm/provider-error.js';
import { SPENT_LATCH_MS } from '../src/learning-service.js';
import { makeTempDir } from './helpers.js';
import { fullAnswer, roadRuntime } from './road-helpers.js';

const limits = { conversations: 2, perAddressDay: 2, dailyCap: 100, turns: 12 };

async function demoRuntime(t, { conversations = 2, clock } = {}) {
  const dir = await makeTempDir('parallang-demo-');
  const players = new PlayerLedger({ file: join(dir, 'players.json'), key: 'test-key', limits: { ...limits, conversations, perAddressDay: conversations }, writeMs: 0, logger: { error() {} }, ...(clock ? { clock: () => clock().valueOf() } : {}) });
  const setup = await roadRuntime(t, { streamlined: true, serviceOptions: { players }, appOptions: { demo: true, players }, ...(clock ? { clock } : {}) });
  const { runtime } = setup;
  const call = async (path, { learnerId, body, demo = true, token = null } = {}) => {
    const response = await fetch(`${runtime.baseUrl}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(learnerId ? { 'X-Learner-Id': learnerId } : {}), ...(demo ? { 'X-ParaLLang-Demo': '1' } : {}), ...(token ? { 'X-ParaLLang-Token': token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };
  const newLearner = async () => (await call('/api/learner', { body: {} })).data.learnerId;
  return { ...setup, players, call, newLearner, dir };
}

// Plays the encounter waiting where the learner stands to its end, as the demo page would, and walks on the rails.
async function playHere(setup, learnerId) {
  const { runtime, call } = setup;
  const started = await call('/api/encounter/start', { learnerId, body: { road: true } });
  assert.equal(started.status, 200, JSON.stringify(started.data));
  const { encounter } = started.data;
  const before = runtime.provider.calls.length;
  const finished = encounter.pop
    ? await call('/api/encounter/pop', { learnerId, body: { encounterId: encounter.id, version: encounter.version, attemptId: randomUUID(), popped: encounter.pop.goal } })
    : await call('/api/encounter/dialogue', { learnerId, body: { encounterId: encounter.id, version: encounter.version, attemptId: randomUUID(), message: fullAnswer(runtime, learnerId) } });
  assert.equal(finished.status, 200, JSON.stringify(finished.data));
  assert.equal(finished.data.encounter.state, 'resolved');
  if (encounter.pop) assert.equal(runtime.provider.calls.length, before, 'a Word Pop encounter asks no model');
  const view = (await call('/api/road', { learnerId })).data;
  const moved = await call('/api/road/move', { learnerId, body: { nodeId: view.road.rails ?? view.road.frontier[0].id } });
  assert.equal(moved.status, 200, JSON.stringify(moved.data));
  return { started: started.data, finished: finished.data, view };
}

test('a demo game has its conversations with the model, then Word Pop encounters that carry the road on', async (t) => {
  const setup = await demoRuntime(t);
  const learnerId = await setup.newLearner();
  const first = await playHere(setup, learnerId);
  assert.equal(first.started.encounter.pop, undefined);
  assert.deepEqual(first.started.encounter.demo, { left: 1, limit: 2 });
  const second = await playHere(setup, learnerId);
  assert.deepEqual(second.started.encounter.demo, { left: 0, limit: 2 });
  for (let i = 0; i < 3; i += 1) {
    const stepBefore = (await setup.call('/api/road', { learnerId })).data.road.step;
    const played = await playHere(setup, learnerId);
    const { pop } = played.started.encounter;
    assert.equal(pop.reason, 'demo');
    assert.equal(pop.goal, 5);
    assert.ok(pop.words.length >= 3 && pop.words.length <= 8);
    // The words are the curriculum's, of the encounter's own unit first.
    const unit = setup.content.curriculum.units.find((candidate) => candidate.id === played.started.encounter.road.unitId);
    const unitWords = new Set(unit.lessons.flatMap((lesson) => lesson.objectives.flatMap((objective) => objective.target_vocabulary_ids)));
    assert.ok(unitWords.has(pop.words[0].id));
    assert.ok(pop.words.every((word) => word.id.startsWith('c_') && word.target && word.meaning));
    // 2026-12-06 (the owner): each with its dictionary entry, for the screen of new words before the game.
    assert.ok(pop.words.every((word) => word.pos && word.example?.target && word.example?.english));
    assert.ok(played.finished.roadResult, 'the road takes the finish as a finished conversation');
    assert.equal(played.view.road.step, stepBefore + 1);
    assert.ok(played.finished.xpGained > 0);
  }
});

test('starting the same conversation over does not spend another; a second game from the same address the same day plays Word Pop', async (t) => {
  const setup = await demoRuntime(t);
  const learnerId = await setup.newLearner();
  const one = await setup.call('/api/encounter/start', { learnerId, body: { road: true } });
  const again = await setup.call('/api/encounter/start', { learnerId, body: { road: true, restart: true } });
  assert.deepEqual(again.data.encounter.demo, { left: 1, limit: 2 });
  assert.notEqual(again.data.encounter.id, one.data.encounter.id);
  await playHere(setup, learnerId);
  await playHere(setup, learnerId);
  const other = await setup.newLearner();
  const started = await setup.call('/api/encounter/start', { learnerId: other, body: { road: true } });
  assert.equal(started.data.encounter.pop.reason, 'demo');
});

test('a demo conversation refuses chat after its end; a Word Pop encounter refuses answers; its finish is kept once', async (t) => {
  const setup = await demoRuntime(t, { conversations: 1 });
  const learnerId = await setup.newLearner();
  const { finished } = await playHere(setup, learnerId);
  const chat = await setup.call('/api/encounter/dialogue', { learnerId, body: { encounterId: finished.encounter.id, version: finished.encounter.version, attemptId: randomUUID(), message: 'ciao', chat: true } });
  assert.equal(chat.status, 409);
  const started = (await setup.call('/api/encounter/start', { learnerId, body: { road: true } })).data.encounter;
  assert.ok(started.pop);
  const answer = await setup.call('/api/encounter/dialogue', { learnerId, body: { encounterId: started.id, version: started.version, attemptId: randomUUID(), message: 'ciao' } });
  assert.equal(answer.data.error.code, 'POP_ENCOUNTER');
  const early = await setup.call('/api/encounter/pop', { learnerId, body: { encounterId: started.id, version: started.version, attemptId: randomUUID(), popped: 2 } });
  assert.equal(early.status, 400);
  const attemptId = randomUUID();
  const body = { encounterId: started.id, version: started.version, attemptId, popped: 5 };
  const done = await setup.call('/api/encounter/pop', { learnerId, body });
  const replay = await setup.call('/api/encounter/pop', { learnerId, body });
  assert.equal(replay.data.replayed, true);
  assert.equal(replay.data.xpGained, done.data.xpGained);
  assert.equal((await setup.call('/api/road', { learnerId })).data.road.step, 2);
});

test('the demo hears no hosted voice and cannot read the counts; without the demo setting it is refused', async (t) => {
  const setup = await demoRuntime(t);
  const voice = await setup.call('/api/narrate', { body: { text: 'Ciao' } });
  assert.equal(voice.data.error.code, 'NARRATOR_UNAVAILABLE');
  assert.equal((await setup.call('/api/stats')).status, 403);
  const plain = await roadRuntime(t, { streamlined: true });
  const refused = await fetch(`${plain.runtime.baseUrl}/api/learner`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ParaLLang-Demo': '1' }, body: '{}' });
  assert.equal(refused.status, 401);
});

test('the counts are by a hashed address, never the address, and the owner reads them', async (t) => {
  const setup = await demoRuntime(t, { conversations: 1 });
  const learnerId = await setup.newLearner();
  await playHere(setup, learnerId);
  await playHere(setup, learnerId);
  const stats = await setup.call('/api/stats', { demo: false, token: setup.runtime.token });
  assert.equal(stats.status, 200);
  assert.equal(stats.data.uniquePlayers, 1); // the demo and the owner from the same address are one player
  assert.equal(stats.data.byAccess.demo, 1);
  assert.equal(stats.data.byConversationsFinished['1-2'], 1);
  assert.equal(stats.data.demoToday.conversations, 1);
  await setup.players.flush();
  const file = join(setup.dir, 'players.json');
  assert.ok(existsSync(file));
  const text = readFileSync(file, 'utf8');
  assert.ok(!text.includes('127.0.0.1') && !text.includes('::1'), 'no address in the file');
  const [hash] = Object.keys(JSON.parse(text).players);
  assert.match(hash, /^[0-9a-f]{16}$/);
  // A fresh ledger reads the file back: the count survives a restart of the process.
  const again = new PlayerLedger({ file, key: 'test-key', logger: { error() {} } });
  assert.equal(again.stats().uniquePlayers, 1);
});

test('a spent credit is told from a passing failure', () => {
  const credit = Object.assign(new Error('400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}'), { status: 400 });
  assert.equal(isSpent(credit), true);
  assert.equal(isSpent(Object.assign(new Error('Payment required'), { status: 402 })), true);
  assert.equal(isSpent(Object.assign(new Error('Quota exceeded'), { status: 429, error: { status: 'RESOURCE_EXHAUSTED' } })), true);
  assert.equal(isSpent(Object.assign(new Error('Overloaded'), { status: 529 })), false);
  assert.equal(isSpent(Object.assign(new Error('Too many requests'), { status: 429 })), false);
  assert.equal(isSpent(new Error('timed out')), false);
});

test('when the credit is spent everyone plays Word Pop until the latch runs out, mid-conversation too', async (t) => {
  let now = new Date('2026-12-01T12:00:00Z');
  const setup = await demoRuntime(t, { conversations: 3, clock: () => now });
  const { runtime } = setup;
  const owner = { demo: false, token: runtime.token };
  const learnerId = (await setup.call('/api/learner', { ...owner, body: {} })).data.learnerId;
  // A conversation under way when the credit runs out goes on as Word Pop where it stands.
  const spoken = (await setup.call('/api/encounter/start', { ...owner, learnerId, body: { road: true } })).data.encounter;
  assert.equal(spoken.pop, undefined);
  const credit = () => Object.assign(new Error('Your credit balance is too low to access the Anthropic API.'), { status: 400 });
  const real = runtime.provider.structuredChat.bind(runtime.provider);
  let failing = true;
  runtime.provider.structuredChat = async (...args) => { if (failing) throw credit(); return real(...args); };
  const turn = await setup.call('/api/encounter/dialogue', { ...owner, learnerId, body: { encounterId: spoken.id, version: spoken.version, attemptId: randomUUID(), message: 'ciao' } });
  assert.equal(turn.status, 200, JSON.stringify(turn.data));
  assert.equal(turn.data.encounter.pop.reason, 'offline');
  // Latched: the next start asks nothing and is Word Pop at once.
  const calls = runtime.provider.calls.length;
  let asked = 0;
  runtime.provider.structuredChat = async (...args) => { asked += 1; if (failing) throw credit(); return real(...args); };
  const restarted = await setup.call('/api/encounter/start', { ...owner, learnerId, body: { road: true, restart: true } });
  assert.equal(restarted.data.encounter.pop.reason, 'offline');
  assert.equal(asked, 0);
  assert.equal(runtime.provider.calls.length, calls);
  // After the latch, the model is asked again.
  failing = false;
  now = new Date(now.valueOf() + SPENT_LATCH_MS + 1000);
  const back = await setup.call('/api/encounter/start', { ...owner, learnerId, body: { road: true, restart: true } });
  assert.equal(back.data.encounter.pop, undefined);
  assert.ok(asked > 0);
});

// Critique 1.4: an authored encounter (an egg on the road, a dungeon's site, the market) plays its own words.
test('every authored encounter has a Word Pop deck of its own words', async (t) => {
  const { runtime, content } = await roadRuntime(t, { streamlined: true });
  for (const definition of content.encounters.values()) {
    const words = runtime.service.popWords(definition);
    assert.ok(words.length >= 3, `${definition.encounter.id}: ${words.length} words`);
    const own = [...new Set(definition.encounter.objectives.flatMap((objective) => objective.target_vocabulary_ids))].filter((id) => runtime.service.lookup.get(id)).slice(0, words.length);
    assert.deepEqual(words.slice(0, own.length).map((word) => word.id), own);
  }
});

// Critique 1.7: a demo conversation's turns are counted by the conversation, so starting it over gives no more.
test('a demo conversation past its turns goes on as Word Pop, also after starting over', async (t) => {
  const dir = await makeTempDir('parallang-demo-');
  const players = new PlayerLedger({ key: 'k', limits: { ...limits, turns: 1 }, logger: { error() {} } });
  const { runtime } = await roadRuntime(t, { streamlined: true, serviceOptions: { players }, appOptions: { demo: true, players } });
  const call = async (path, learnerId, body) => (await fetch(`${runtime.baseUrl}${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-ParaLLang-Demo': '1', ...(learnerId ? { 'X-Learner-Id': learnerId } : {}) }, body: body ? JSON.stringify(body) : undefined })).json();
  const { learnerId } = await call('/api/learner', null, {});
  let { encounter } = await call('/api/encounter/start', learnerId, { road: true });
  const wrong = await call('/api/encounter/dialogue', learnerId, { encounterId: encounter.id, version: encounter.version, attemptId: randomUUID(), message: 'boh' });
  assert.equal(wrong.encounter.pop, undefined);
  ({ encounter } = await call('/api/encounter/start', learnerId, { road: true, restart: true }));
  assert.equal(encounter.pop, undefined);
  const calls = runtime.provider.calls.length;
  const turned = await call('/api/encounter/dialogue', learnerId, { encounterId: encounter.id, version: encounter.version, attemptId: randomUUID(), message: 'boh' });
  assert.equal(turned.encounter.pop.reason, 'demo');
  assert.equal(runtime.provider.calls.length, calls);
  assert.ok(dir);
});

// Critique 1.1 and 1.2: a spent Claude credit is not covered by Gemini; a friend's own key failing latches nobody.
test('the friends\' route: a spent Claude credit is thrown at once; a friend\'s own Gemini key is theirs alone', async () => {
  const { FriendRouter } = await import('../src/llm/friend-router.js');
  const { ProviderError } = await import('../src/llm/provider-error.js');
  const { requestContext } = await import('../src/request-context.js');
  let geminiAsked = 0;
  const router = new FriendRouter({
    primary: {}, claudeKey: 'k', geminiKey: 'g',
    createClaude: () => ({ structuredChat: async () => { throw Object.assign(new Error('Your credit balance is too low to access the Anthropic API.'), { status: 400 }); } }),
    createGemini: () => ({ structuredChat: async () => { geminiAsked += 1; return {}; } }),
  });
  await assert.rejects(requestContext.run({ access: 'demo' }, () => router.structuredChat([], {}, {})), /credit balance/);
  assert.equal(geminiAsked, 0);
  // A friend's own key refused: the MODEL_ code reaches them, and the guest route is not latched.
  const { runtime } = await roadRuntime(undefined, { streamlined: true });
  try {
    runtime.service.provider = { structuredChat: async () => { throw new ProviderError('model-key-invalid', { provider: 'gemini' }); }, serial: false };
    await assert.rejects(requestContext.run({ access: 'friend', geminiKey: 'mine' }, () => runtime.service.callProvider([], { parse: (x) => x }, 'x', 'Someone')), (error) => error.code === 'MODEL_KEY_INVALID');
    assert.equal(runtime.service.spentRoute({ access: 'friend' }), false);
    // A friend on the server's key: the same refusal is the server's, so the guests' route is latched.
    await assert.rejects(requestContext.run({ access: 'friend' }, () => runtime.service.callProvider([], { parse: (x) => x }, 'x', 'Someone')), (error) => error.code === 'MODEL_KEY_INVALID' && error.failed === true); // the server's key: the code kept, the route latched
    assert.equal(runtime.service.spentRoute({ access: 'demo' }), true);
    assert.equal(runtime.service.spentRoute({ access: 'owner' }), false);
  } finally { await runtime.close(); }
});

// Round 257 (amendment, the owner): every failure of the model falls back to Word Pop on the road, not only a spent credit.
test('any failure of the model plays Word Pop: out of reach (skipped a while), a broken reply (not skipped), past the deadline', async (t) => {
  let now = new Date('2026-12-01T12:00:00Z');
  const { runtime, learnerId } = await roadRuntime(t, { streamlined: true, clock: () => now, serviceOptions: { modelDeadlineMs: 200 } });
  const real = runtime.provider.structuredChat.bind(runtime.provider);
  let fail = null;
  let asked = 0;
  runtime.provider.structuredChat = async (...args) => { asked += 1; if (fail) return fail(); return real(...args); };
  const start = async () => (await fetch(`${runtime.baseUrl}/api/encounter/start`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ParaLLang-Token': runtime.token, 'X-Learner-Id': learnerId }, body: JSON.stringify({ road: true, restart: true }) })).json();
  // Overloaded: Word Pop, and the model is not asked again for a while.
  fail = () => { throw Object.assign(new Error('Overloaded'), { status: 529 }); };
  assert.equal((await start()).encounter.pop.reason, 'offline');
  const after = asked;
  assert.equal((await start()).encounter.pop.reason, 'offline');
  assert.equal(asked, after);
  // Two minutes on, it is asked again; a reply that does not fit is Word Pop for this encounter only.
  now = new Date(now.valueOf() + 3 * 60_000);
  fail = () => ({ nonsense: true });
  assert.equal((await start()).encounter.pop.reason, 'offline');
  fail = null;
  const spoken = await start();
  assert.equal(spoken.encounter.pop, undefined);
  // A model that does not answer within the deadline.
  fail = () => new Promise(() => {});
  const started = Date.now();
  assert.equal((await start()).encounter.pop.reason, 'offline');
  assert.ok(Date.now() - started < 5_000);
});

test('a market start (the iPhone app) keeps the provider\'s error when the model fails', async (t) => {
  const { runtime, learnerId } = await roadRuntime(t, { streamlined: true });
  runtime.provider.structuredChat = async () => { throw Object.assign(new Error('Overloaded'), { status: 529 }); };
  const response = await fetch(`${runtime.baseUrl}/api/encounter/start`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ParaLLang-Token': runtime.token, 'X-Learner-Id': learnerId }, body: '{}' });
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.error.code, 'PROVIDER_FAILURE');
});
