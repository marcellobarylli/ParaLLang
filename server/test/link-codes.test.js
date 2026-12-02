// Device link codes (2026-12-02): a run carried to a second device by a short code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { LINK_ALPHABET, LinkCodes, normalizeLinkCode } from '../src/link-codes.js';
import { api, createRuntime } from './helpers.js';

const learnerId = randomUUID();

test('a code is six characters of the plain alphabet, shown as two halves, and read back however it is typed', () => {
  const links = new LinkCodes();
  const { code, expiresAt } = links.create({ learnerId, language: 'it' });
  assert.match(code, /^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
  assert.ok([...code.replace('-', '')].every((char) => LINK_ALPHABET.includes(char)));
  assert.ok(Date.parse(expiresAt) > Date.now());
  assert.equal(normalizeLinkCode(` ${code.toLowerCase().replace('-', ' ')} `), code.replace('-', ''));
  assert.equal(normalizeLinkCode('ABC-DE0'), null); // 0 is never in a code
  assert.equal(normalizeLinkCode('ABCDE'), null);
});

test('a code works once, carries the slot\'s settings, and ends after ten minutes', () => {
  let now = 1_000_000;
  const links = new LinkCodes({ clock: () => now });
  const { code } = links.create({ learnerId, language: 'it', slot: { level: 'a2', share: '{"immersion":0.5}', placeId: 'kiln', extra: 'dropped', long: 'x'.repeat(500) } });
  assert.deepEqual(links.redeem(code), { learnerId, language: 'it', slot: { level: 'a2', share: '{"immersion":0.5}', placeId: 'kiln' } });
  assert.equal(links.redeem(code), null);
  const late = links.create({ learnerId, language: 'it' });
  now += 10 * 60_000;
  assert.equal(links.redeem(late.code), null);
});

test('a new code for the same run replaces the old one; another language\'s run keeps its own', () => {
  const links = new LinkCodes();
  const first = links.create({ learnerId, language: 'it' });
  const other = links.create({ learnerId, language: 'es' });
  const second = links.create({ learnerId, language: 'it' });
  assert.equal(links.redeem(first.code), null);
  assert.equal(links.redeem(second.code)?.language, 'it');
  assert.equal(links.redeem(other.code)?.language, 'es');
});

test('wrong guesses are limited per address, for a while', () => {
  let now = 0;
  const links = new LinkCodes({ clock: () => now, guesses: { allowed: 3, windowMs: 1000 } });
  for (let i = 0; i < 3; i += 1) assert.equal(links.redeem('AAA-AAA', 'guesser'), null);
  assert.equal(links.blocked('guesser'), true);
  assert.equal(links.blocked('someone-else'), false);
  now += 1000;
  assert.equal(links.blocked('guesser'), false);
});

test('over the API: a second device trades the code for the run, its language and a copy of the save', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = (await api(runtime, '/api/learner', { method: 'POST', body: {} })).data.learnerId;
  const made = await api(runtime, '/api/link', { learnerId: learner, method: 'POST', body: { slot: { level: 'b1' } } });
  assert.equal(made.status, 200);
  assert.match(made.data.code, /^[A-Z2-9]{3}-[A-Z2-9]{3}$/);

  const joined = await api(runtime, '/api/link/redeem', { method: 'POST', body: { code: made.data.code.toLowerCase() } });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.learnerId, learner);
  assert.equal(joined.data.language, 'es');
  assert.deepEqual(joined.data.slot, { level: 'b1' });
  assert.equal(joined.data.copy.save.learnerId, learner);
  assert.equal(joined.data.copy.language, 'es');

  const again = await api(runtime, '/api/link/redeem', { method: 'POST', body: { code: made.data.code } });
  assert.equal(again.status, 404);
  assert.equal(again.data.error.code, 'LINK_UNKNOWN');
});

test('over the API: no code for a learner the server does not hold, none without the access code, and a stop to guessing', async (t) => {
  const runtime = await createRuntime({ appOptions: { links: new LinkCodes({ guesses: { allowed: 2, windowMs: 60_000 } }) } });
  t.after(runtime.close);
  assert.equal((await api(runtime, '/api/link', { learnerId: randomUUID(), method: 'POST', body: {} })).status, 400);
  assert.equal((await api(runtime, '/api/link/redeem', { method: 'POST', body: { code: 'AAA-AAA' }, token: null })).status, 401);
  assert.equal((await api(runtime, '/api/link/redeem', { method: 'POST', body: { code: 'AAA-AAA' } })).status, 404);
  assert.equal((await api(runtime, '/api/link/redeem', { method: 'POST', body: { code: 'AAA-AAB' } })).status, 404);
  const blocked = await api(runtime, '/api/link/redeem', { method: 'POST', body: { code: 'AAA-AAC' } });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.data.error.code, 'LINK_GUESSES');
});

test('over the API: a run deleted after its code was made is said to be gone, not taken for this device\'s own', async (t) => {
  const runtime = await createRuntime();
  t.after(runtime.close);
  const learner = (await api(runtime, '/api/learner', { method: 'POST', body: {} })).data.learnerId;
  const { code } = (await api(runtime, '/api/link', { learnerId: learner, method: 'POST', body: {} })).data;
  await api(runtime, '/api/learner', { learnerId: learner, method: 'DELETE' });
  const joined = await api(runtime, '/api/link/redeem', { method: 'POST', body: { code } });
  assert.equal(joined.status, 404);
  assert.equal(joined.data.error.code, 'LINK_RUN_LOST');
  assert.doesNotMatch(joined.data.error.message, /unknown learner id/i);
});
