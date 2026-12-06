// The game guide (the owner, 2026-12-06): Claude answers a player's question from the game's code, with tools that
// only read. Tested with a fake client: the tool loop, what the tools can and cannot reach, and the route's access.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { GameGuide, GUIDE_TOOLS, guideMessages } from '../src/guide/agent.js';
import { GuideSource } from '../src/guide/source.js';
import { createApp } from '../src/app.js';
import { makeTempDir } from './helpers.js';

async function repository() {
  const root = await makeTempDir('parallang-guide-');
  await mkdir(join(root, 'client', 'src', 'components'), { recursive: true });
  await mkdir(join(root, 'client', 'src', '__tests__'), { recursive: true });
  await mkdir(join(root, 'server'), { recursive: true });
  await writeFile(join(root, 'client', 'src', 'components', 'SettingsSheet.jsx'), 'line one\n<label>Music</label>\n<label>Narrator</label>\n');
  await writeFile(join(root, 'client', 'src', '__tests__', 'settings.test.js'), 'Music in a test\n');
  await writeFile(join(root, 'STATUS.md'), '# Status\nThe music can be turned off.\n');
  await writeFile(join(root, '.env'), 'CLAUDE_API_KEY=secret\n');
  await writeFile(join(root, 'server', 'secret.js'), 'not listed\n');
  return root;
}

// A fake Claude: each call returns the next scripted response and keeps the request it was given.
function fakeClient(responses) {
  const requests = [];
  return {
    requests,
    beta: { messages: { create: async (body) => { requests.push(structuredClone(body)); return responses.shift(); } } },
  };
}
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input });
const reply = (content, stop = 'tool_use') => ({ model: 'claude-opus-5-5', stop_reason: stop, content });

test('the source reads only its listed parts: no dotfile, no test, nothing above the root', async () => {
  const source = new GuideSource({ root: await repository() });
  assert.match(await source.search('music'), /SettingsSheet\.jsx:2: <label>Music<\/label>/);
  assert.match(await source.search('music'), /STATUS\.md:2/);
  assert.doesNotMatch(await source.search('music'), /settings\.test\.js/);
  assert.match(await source.read('.env'), /no readable file/);
  assert.match(await source.read('../.env'), /outside/);
  assert.match(await source.read('server/secret.js'), /no readable file/);
  assert.doesNotMatch(await source.search('secret'), /CLAUDE_API_KEY/);
  assert.match(await source.read('client/src/components/SettingsSheet.jsx', { offset: 2, limit: 1 }), /^client\/src\/components\/SettingsSheet\.jsx \(4 lines\)\n2\t<label>Music<\/label>\n… 2 more lines; read on with offset 3\.$/);
  assert.equal(await source.find('settings sheet'), 'client/src/components/SettingsSheet.jsx');
  assert.match(await source.list(''), /client\/ \(1 files\)/);
});

test('the tools only read', () => {
  assert.deepEqual(GUIDE_TOOLS.map((tool) => tool.name), ['list_directory', 'find_files', 'search_code', 'read_file']);
});

test('the guide looks at the code with its tools, then answers', async () => {
  const client = fakeClient([
    reply([{ type: 'text', text: 'Looking.' }, toolUse('a', 'search_code', { query: 'Music' }), toolUse('b', 'read_file', { path: 'STATUS.md' })]),
    reply([{ type: 'text', text: 'Yes: Menu, then Settings, then "Music".' }], 'end_turn'),
  ]);
  const guide = new GameGuide({ client, source: new GuideSource({ root: await repository() }), commit: 'abcdef1234' });
  const result = await guide.ask([{ role: 'user', text: 'Can I turn the music off?' }]);
  assert.equal(result.answer, 'Yes: Menu, then Settings, then "Music".');
  assert.deepEqual(result.looked.map((each) => each.tool), ['search_code', 'read_file']);
  assert.equal(result.commit, 'abcdef1234');
  const [first, second] = client.requests;
  assert.equal(first.model, 'claude-opus-5-5');
  assert.match(first.system, /commit abcdef1/);
  assert.deepEqual(first.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(first.fallbacks, 'default');
  assert.equal(first.tool_choice, undefined);
  const results = second.messages.at(-1).content;
  assert.equal(results.length, 2);
  assert.match(results[0].content, /SettingsSheet\.jsx:2/);
  assert.match(results[1].content, /The music can be turned off/);
});

test('after its last look the guide must answer without tools', async () => {
  const looks = Array.from({ length: 3 }, (_, index) => reply([toolUse(`t${index}`, 'find_files', { pattern: 'settings' })]));
  const client = fakeClient([...looks, reply([{ type: 'text', text: 'Found it.' }], 'end_turn')]);
  const guide = new GameGuide({ client, source: new GuideSource({ root: await repository() }), rounds: 3 });
  assert.equal((await guide.ask([{ role: 'user', text: 'Where are the settings?' }])).answer, 'Found it.');
  assert.equal(client.requests.length, 4);
  assert.deepEqual(client.requests[3].tool_choice, { type: 'none' });
  assert.match(client.requests[3].messages.at(-1).content.at(-1).text, /last look/);
});

test('a tool error goes back to Claude as an error, and a refusal is said plainly', async () => {
  const client = fakeClient([reply([toolUse('x', 'write_file', { path: 'a' })]), reply([], 'refusal')]);
  const guide = new GameGuide({ client, source: new GuideSource({ root: await repository() }) });
  await assert.rejects(guide.ask([{ role: 'user', text: 'Change the game.' }]), { code: 'GUIDE_DECLINED' });
  const [result] = client.requests[1].messages.at(-1).content;
  assert.equal(result.is_error, true);
  assert.match(result.content, /no tool "write_file"/);
});

test('the conversation from the page: guide turns become assistant turns, the question is last', () => {
  assert.deepEqual(guideMessages([{ role: 'guide', text: 'Hello.' }, { role: 'user', text: 'One' }, { role: 'guide', text: 'Two' }, { role: 'user', text: 'Three' }]),
    [{ role: 'user', content: 'One' }, { role: 'assistant', content: 'Two' }, { role: 'user', content: 'Three' }]);
  assert.throws(() => guideMessages([{ role: 'user', text: 'Q' }, { role: 'guide', text: 'A' }]), { code: 'GUIDE_EMPTY' });
  assert.throws(() => guideMessages([]), { code: 'GUIDE_EMPTY' });
});

async function server(t, guide) {
  const token = randomUUID();
  const service = { content: null };
  const app = createApp({ service, logger: { error() {} }, token, friendCode: 'friends-of-the-road', demo: true, guide }).listen(0, '127.0.0.1');
  await new Promise((resolve) => app.once('listening', resolve));
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const base = `http://127.0.0.1:${app.address().port}`;
  const ask = async (headers, history = [{ role: 'user', text: 'Is there a music setting?' }]) => {
    const response = await fetch(`${base}/api/guide`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ history }) });
    return { status: response.status, data: await response.json() };
  };
  return { token, ask, base };
}

test('the route answers the owner and friends, not the demo; without a key it says what is missing', async (t) => {
  const guide = { model: 'claude-opus-5-5', commit: null, ask: async (history) => ({ answer: `You asked: ${history.at(-1).text}`, looked: [] }) };
  const { token, ask, base } = await server(t, guide);
  assert.deepEqual((await ask({ 'X-ParaLLang-Token': token })).data, { answer: 'You asked: Is there a music setting?', looked: [] });
  assert.equal((await ask({ 'X-ParaLLang-Token': 'friends-of-the-road' })).status, 200);
  const demo = await ask({ 'X-ParaLLang-Demo': '1' });
  assert.equal(demo.status, 403);
  assert.equal(demo.data.error.code, 'GUIDE_NOT_IN_DEMO');
  assert.equal((await ask({})).status, 401);
  assert.deepEqual((await (await fetch(`${base}/api/health`)).json()).guide, { model: 'claude-opus-5-5', commit: null });

  const none = await server(t, null);
  const off = await none.ask({ 'X-ParaLLang-Token': none.token });
  assert.equal(off.status, 503);
  assert.equal(off.data.error.code, 'GUIDE_UNAVAILABLE');
});

test('the route turns the guide\'s errors into the game\'s, and holds at most three questions at once', async (t) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const { GuideError } = await import('../src/guide/agent.js');
  const guide = {
    model: 'm', commit: null,
    ask: async (history) => {
      if (history.at(-1).text === 'bad') throw new GuideError('Claude declined to answer that question.', 'GUIDE_DECLINED', 422);
      await held;
      return { answer: 'ok', looked: [] };
    },
  };
  const { token, ask } = await server(t, guide);
  const owner = { 'X-ParaLLang-Token': token };
  const bad = await ask(owner, [{ role: 'user', text: 'bad' }]);
  assert.equal(bad.status, 422);
  assert.equal(bad.data.error.code, 'GUIDE_DECLINED');
  const waiting = [ask(owner), ask(owner), ask(owner)];
  await new Promise((resolve) => setTimeout(resolve, 50));
  const busy = await ask(owner);
  assert.equal(busy.status, 429);
  assert.equal(busy.data.error.code, 'GUIDE_BUSY');
  release();
  assert.deepEqual((await Promise.all(waiting)).map((each) => each.status), [200, 200, 200]);
});
