// Round 202: the narrator's hosted voice: Gemini's text-to-speech asked for a clip, its PCM wrapped as a WAV, kept by
// its text; and the route that hands it to the page, or says there is none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { AUDIO_TOKENS_PER_SECOND, NARRATOR_MODEL, NARRATOR_VOICE, createNarratorVoice, longestSeconds, wavOf } from '../src/narrator-voice.js';

const quiet = { warn() {}, error() {} };
const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0]);
const google = (calls, reply = () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] } }] }) })) =>
  async (url, init) => { calls.push({ url, key: init.headers['x-goog-api-key'], body: JSON.parse(init.body) }); return reply(); };

test('a clip is asked of the text-to-speech model with the voice, wrapped as a WAV and kept by its text', async () => {
  const calls = [];
  const voice = createNarratorVoice({ apiKey: 'server-key', fetchImpl: google(calls), logger: quiet });
  const clip = await voice.speak('  You stop at   the cart. ');
  assert.equal(calls[0].url, `https://generativelanguage.googleapis.com/v1beta/models/${NARRATOR_MODEL}:generateContent`);
  assert.equal(calls[0].key, 'server-key');
  assert.deepEqual(calls[0].body.generationConfig, { responseModalities: ['AUDIO'], maxOutputTokens: Math.ceil(longestSeconds('You stop at the cart.') * AUDIO_TOKENS_PER_SECOND), speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: NARRATOR_VOICE } } } });
  assert.match(calls[0].body.contents[0].parts[0].text, /#### TRANSCRIPT\nYou stop at the cart\.$/);
  assert.equal(clip.type, 'audio/wav');
  assert.deepEqual(clip.audio, wavOf(pcm));
  assert.equal(clip.audio.subarray(0, 4).toString(), 'RIFF');
  assert.equal(clip.audio.readUInt32LE(24), 24000);
  assert.equal(clip.audio.readUInt32LE(40), pcm.length);
  await voice.speak('You stop at the cart.');
  assert.equal(calls.length, 1, 'the same text is not asked for twice');
  assert.deepEqual(voice.status(), { hosted: true, model: NARRATOR_MODEL, voice: NARRATOR_VOICE, last: 'ok' });
  await voice.speak('Another.', { apiKey: 'friend-key' });
  assert.equal(calls[1].key, 'friend-key');
});

// Round 241: the model at times reads its transcript again. A clip longer than the line can need, or cut off at the
// output cap, is asked for once more; a second as long is not played (`skip`), and nothing is kept.
test('a clip read too long is asked for again, and a second too long is skipped', async () => {
  const line = 'The jungle closes over the road.'; // 32 characters: at most 7.3 s
  const seconds = (s) => Buffer.alloc(Math.round(s * 24000) * 2);
  const answer = (audio, finishReason = 'STOP') => ({ ok: true, status: 200, json: async () => ({ candidates: [{ finishReason, content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: audio.toString('base64') } }] } }] }) });
  assert.ok(longestSeconds(line) > 7 && longestSeconds(line) < 8);
  const replies = [answer(seconds(14)), answer(seconds(3))];
  let calls = 0;
  const voice = createNarratorVoice({ apiKey: 'k', fetchImpl: async () => { calls += 1; return replies.shift(); }, logger: quiet });
  const clip = await voice.speak(line);
  assert.equal(calls, 2);
  assert.equal(clip.audio.readUInt32LE(40), seconds(3).length);
  assert.equal(clip.overlong, undefined);
  assert.equal(voice.status().last, 'ok');

  const cut = [answer(seconds(5), 'MAX_TOKENS'), answer(seconds(14))];
  let asked = 0;
  const twice = createNarratorVoice({ apiKey: 'k', fetchImpl: async () => { asked += 1; return cut.shift(); }, logger: quiet });
  const error = await twice.speak(line).then(() => null, (failure) => failure);
  assert.equal(asked, 2);
  assert.deepEqual([error.status, error.code, error.details.skip, error.details.pause], [503, 'NARRATOR_UNAVAILABLE', true, true]);
  assert.match(twice.status().last, /^failed \(a clip of 14\.0 s/);
  cut.push(answer(seconds(4)));
  assert.equal((await twice.speak(line)).audio.readUInt32LE(40), seconds(4).length, 'nothing was kept: the next ask calls the model');
});

test('no key, a refusal, a spent allowance and an answer without sound are NARRATOR_UNAVAILABLE, with whether to ask again', async () => {
  const failure = async (voice, text = 'Hello.') => { try { await voice.speak(text); } catch (error) { return error; } return null; };
  const none = await failure(createNarratorVoice({ logger: quiet }));
  assert.deepEqual([none.status, none.code, none.details.pause], [503, 'NARRATOR_UNAVAILABLE', false]);
  const reply = (status) => () => ({ ok: false, status, json: async () => ({ error: { message: 'no' } }) });
  const refused = await failure(createNarratorVoice({ apiKey: 'k', fetchImpl: google([], reply(403)), logger: quiet }));
  assert.deepEqual([refused.code, refused.details.pause], ['NARRATOR_UNAVAILABLE', false]);
  const spent = await failure(createNarratorVoice({ apiKey: 'k', fetchImpl: google([], reply(429)), logger: quiet }));
  assert.deepEqual([spent.code, spent.details.pause], ['NARRATOR_UNAVAILABLE', true]);
  const silent = await failure(createNarratorVoice({ apiKey: 'k', fetchImpl: google([], () => ({ ok: true, status: 200, json: async () => ({ candidates: [] }) })), logger: quiet }));
  assert.deepEqual([silent.code, silent.details.pause], ['NARRATOR_UNAVAILABLE', true]);
  const down = await failure(createNarratorVoice({ apiKey: 'k', fetchImpl: async () => { throw new Error('offline'); }, logger: quiet }));
  assert.equal(down.code, 'NARRATOR_UNAVAILABLE');
  const voice = createNarratorVoice({ apiKey: 'k', fetchImpl: google([]), logger: quiet });
  assert.equal((await failure(voice, '   ')).code, 'VALIDATION_ERROR');
  assert.equal((await failure(voice, 'x'.repeat(1501))).code, 'VALIDATION_ERROR');
});

test('POST /api/narrate answers with the sound, needs the token, and says so when the server has no voice', async (t) => {
  const service = { content: null };
  const serve = async (options) => {
    const server = createApp({ service, logger: quiet, ...options }).listen(0);
    t.after(() => server.close());
    await new Promise((resolve) => server.once('listening', resolve));
    return `http://127.0.0.1:${server.address().port}`;
  };
  const post = (base, headers = {}) => fetch(`${base}/api/narrate`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ text: 'You stop at the cart.' }) });
  const calls = [];
  const withVoice = await serve({ token: 'secret', narratorVoice: createNarratorVoice({ apiKey: 'k', fetchImpl: google(calls), logger: quiet }) });
  assert.equal((await post(withVoice)).status, 401);
  const ok = await post(withVoice, { 'X-ParaLLang-Token': 'secret' });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'audio/wav');
  assert.deepEqual(Buffer.from(await ok.arrayBuffer()), wavOf(pcm));
  const without = await post(await serve({}));
  assert.equal(without.status, 503);
  assert.deepEqual((await without.json()).error.details, { pause: false });
});

// Round 208: the voice picked in Settings comes with the text; only the listed voices are taken.
test('a listed voice is used and kept apart; any other name is the default voice', async () => {
  const calls = [];
  const voice = createNarratorVoice({ apiKey: 'server-key', fetchImpl: google(calls), logger: quiet });
  await voice.speak('You stop at the cart.', { voice: 'Charon' });
  await voice.speak('You stop at the cart.', { voice: 'Gacrux' });
  await voice.speak('You stop at the cart.', { voice: 'Nobody' });
  await voice.speak('You stop at the cart.'); // the default's clip, kept
  assert.deepEqual(calls.map((each) => each.body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName), ['Charon', 'Gacrux', 'Algenib']);
});

// Round 209: Algenib by default. Round 210: every voice is given the same straight fantasy storyteller.
test('every voice is given the same storyteller, played straight', async () => {
  const calls = [];
  const voice = createNarratorVoice({ apiKey: 'server-key', fetchImpl: google(calls), logger: quiet });
  await voice.speak('Hello.', { voice: 'Sulafat' });
  await voice.speak('Hello.', { voice: 'Charon' });
  const [her, his] = calls.map((each) => each.body.contents[0].parts[0].text);
  assert.equal(calls[0].body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Sulafat');
  assert.equal(her, his);
  assert.match(her, /fantasy tale/);
  assert.doesNotMatch(her, /silly|goofy|whimsical/);
  assert.equal(NARRATOR_VOICE, 'Algenib');
});
