// 2026-12-07 (the owner): the player's own language. A game is played from English, as before, or from German; English
// is a language to learn, from German only. A pair of the same language twice is not played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadGameContent } from '../src/content-loader.js';
import { resolveSourceLanguages } from '../src/config.js';
import { JsonLearningStorage } from '../src/learning-storage.js';
import { LearningService } from '../src/learning-service.js';
import { createApp, LANGUAGE_HEADER, SOURCE_HEADER } from '../src/app.js';
import { buildGradingMessages, buildNarrationMessages } from '../src/llm/prompt-builder.js';
import { gameKey, rulesFor, sourcesForPack, swapDocument } from '../src/source-language.js';
import { FixtureProvider, fixedNow, makeTempDir } from './helpers.js';

const fromEnglish = loadGameContent({ language: 'it' });
const fromGerman = loadGameContent({ language: 'it', source: 'de' });

test('which pack is played from which language: never the same language twice', () => {
  assert.deepEqual(sourcesForPack({ code: 'it' }), ['en', 'de']);
  assert.deepEqual(sourcesForPack({ code: 'de' }), ['en'], 'German is not learned from German');
  assert.deepEqual(sourcesForPack({ code: 'en', glosses: 'de' }), ['de'], 'English is learned from German only');
  assert.throws(() => loadGameContent({ language: 'de', source: 'de' }), /cannot be played from German/);
  assert.deepEqual(resolveSourceLanguages({}), ['en', 'de']);
  assert.equal(gameKey('it'), 'it', 'an English game keeps its key and its saves');
  assert.equal(gameKey('it', 'de'), 'it_from_de');
});

test('the swap touches only the lines named, never the target', () => {
  const patterns = rulesFor('languages/it/vocabulary/x.yaml', { source: 'de', glosses: 'en' });
  const document = { entries: [{ target: 'acqua', surface_variants: ['acqua'], accepted_translations: ['water'], example: { target: 'Acqua!', english: 'Water!' }, note: 'A note.' }] };
  swapDocument(document, patterns, new Map([['water', 'Wasser'], ['Water!', 'Wasser!'], ['acqua', 'WRONG'], ['Acqua!', 'WRONG']]));
  assert.deepEqual(document.entries[0], { target: 'acqua', surface_variants: ['acqua'], accepted_translations: ['Wasser'], example: { target: 'Acqua!', english: 'Wasser!' }, note: 'A note.' }, 'a line with no German stays English');
  assert.deepEqual(rulesFor('languages/en/vocabulary/x.yaml', { source: 'de', glosses: 'de' }), [], 'a pack glossed in German keeps its own lines');
  assert.deepEqual(rulesFor('languages/it/vocabulary/x.yaml', { source: 'en', glosses: 'en' }), [], 'an English game swaps nothing');
});

test('an Italian game from German: the glosses, the curriculum and the prompts are German, the Italian is untouched', () => {
  assert.deepEqual(fromGerman.source, { code: 'de', name: 'German', tag: 'de-DE' });
  assert.deepEqual(fromGerman.language.source, fromGerman.source, 'every prompt is given the source with the language');
  const water = (content) => content.vocabularyById.get('acqua');
  assert.deepEqual(water(fromEnglish).accepted_translations, ['water']);
  assert.deepEqual(water(fromGerman).accepted_translations, ['Wasser']);
  assert.equal(water(fromGerman).target, 'acqua');
  assert.equal(fromGerman.curriculum.units[0].title, 'Hallo und tschüss');
  assert.equal(fromEnglish.curriculum.units[0].title, 'Hello and goodbye', 'the English game is as before');
  const { encounter, character } = fromGerman.encounters.get('imp_coffee_greeting');
  const args = { language: fromGerman.language, character, styleGuide: fromGerman.styleGuide, locationName: 'The Coffee Cart', objectives: encounter.objectives, vocabularyById: fromGerman.vocabularyById, targetRatio: 0.3 };
  for (const messages of [buildNarrationMessages(args), buildGradingMessages({ ...args, conversationContext: [], playerInput: 'ciao', beginner: true })]) {
    const text = messages.map((message) => message.content).join('\n');
    assert.ok(!text.includes('{{source}}'), 'the source is filled in');
    assert.match(text, /German/);
  }
  const english = buildNarrationMessages({ ...args, language: fromEnglish.language, vocabularyById: fromEnglish.vocabularyById }).map((message) => message.content).join('\n');
  assert.ok(!/\bGerman\b/.test(english) && /English prose/.test(english), 'an English game reads as before');
});

test('the server plays each pair under its own key; a request names its source in X-ParaLLang-Source', async (t) => {
  const services = {};
  for (const [code, source] of [['it', 'en'], ['it', 'de'], ['de', 'en']]) {
    const content = source === 'en' ? loadGameContent({ language: code }) : loadGameContent({ language: code, source });
    const storage = new JsonLearningStorage({ saveDir: await makeTempDir(`parallang-${code}-${source}-`) });
    services[gameKey(code, source)] = new LearningService({ provider: new FixtureProvider(), storage, content, clock: () => fixedNow });
  }
  const token = randomUUID();
  const server = createApp({ services, defaultLanguage: 'it', token, logger: { error() {} } }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); for (const each of Object.values(services)) await each.shutdown(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, { language, source, learnerId, method = 'GET', body } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { 'X-ParaLLang-Token': token, ...(language ? { [LANGUAGE_HEADER]: language } : {}), ...(source ? { [SOURCE_HEADER]: source } : {}), ...(learnerId ? { 'X-Learner-Id': learnerId } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.deepEqual(health.languages, [{ code: 'it', name: 'Italian', tag: 'it-IT', sources: ['en', 'de'] }, { code: 'de', name: 'German', tag: 'de-DE' }]);
  assert.deepEqual(health.sourceLanguages.map((entry) => entry.code), ['en', 'de']);
  assert.equal(health.defaultLanguage, 'it');

  const english = await call('/api/learner', { language: 'it', method: 'POST', body: {} });
  assert.equal(english.data.language.source.code, 'en', 'no source: English, as every client before');
  const german = await call('/api/learner', { language: 'it', source: 'de', method: 'POST', body: {} });
  assert.equal(german.data.language.source.code, 'de');
  const again = await call('/api/learner', { language: 'it', source: 'de', method: 'POST', body: { learnerId: german.data.learnerId } });
  assert.equal(again.data.recovered, true, 'the game from German is found from German');
  const elsewhere = await call('/api/learner', { language: 'it', method: 'POST', body: { learnerId: german.data.learnerId } });
  assert.equal(elsewhere.data.recovered, false, 'each pair keeps its own saves');
  const refused = await call('/api/world', { language: 'de', source: 'de', learnerId: german.data.learnerId });
  assert.equal(refused.status, 400);
  assert.equal(refused.data.error.code, 'LANGUAGE_UNAVAILABLE');
  const link = await call('/api/link', { language: 'it', source: 'de', learnerId: german.data.learnerId, method: 'POST', body: {} });
  const redeemed = await call('/api/link/redeem', { method: 'POST', body: { code: link.data.code } });
  assert.equal(redeemed.data.source, 'de', 'a linked device is told the source too');
  assert.equal(redeemed.data.copy.save.learnerId, german.data.learnerId);
});
