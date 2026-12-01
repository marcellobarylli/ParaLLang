// Round 258: the run's first conversation on the road opens plainly (prompts/encounter/first_greeting.txt): its
// greeting sets aside the wit and the character's quirks. Its replies, and every later conversation's greeting, are
// prompted as before.
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, roadRuntime, startHere, walkOn } from './road-helpers.js';

const FIRST = /very first line of the player's whole journey/;
const narrations = (provider) => provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').map((call) => call.messages.at(-1).content);

test('the run\'s first greeting is plain; its reply and the next conversation\'s greeting are not', async (t) => {
  const { runtime, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  const [greeting] = narrations(provider);
  assert.match(greeting, FIRST);
  assert.match(greeting, /set aside the dry wit, the absurdity and .+'s quirks/);

  provider.calls.length = 0;
  await answer(runtime, learnerId, started.data.encounter, 'ciao');
  const replies = narrations(provider);
  assert.ok(replies.length >= 1);
  for (const reply of replies) assert.doesNotMatch(reply, FIRST);

  await walkOn(runtime, learnerId);
  provider.calls.length = 0;
  assert.equal((await startHere(runtime, learnerId)).status, 200);
  const [next] = narrations(provider);
  assert.match(next, /^Use this turn data to introduce/);
  assert.doesNotMatch(next, FIRST);
});
