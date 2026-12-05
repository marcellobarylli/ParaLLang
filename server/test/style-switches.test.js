// The owner (2026-12-05): the web client's Minimalist (on by default) and Absurdist (off by default) switches, sent
// as X-ParaLLang-Style. Without the header every prompt is as before (the golden prompts of encounters.test.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGameContent } from '../src/content-loader.js';
import { buildNarrationMessages, styleOf } from '../src/llm/prompt-builder.js';
import { STYLE_HEADER, parseStyle } from '../src/style.js';
import { DIALOGUE_STYLE, DIALOGUE_VOICES, NARRATOR_STYLE, createNarratorVoice, dialogueVoiceFor } from '../src/narrator-voice.js';
import { api } from './helpers.js';
import { road, roadRuntime, startHere } from './road-helpers.js';

const content = loadGameContent({ language: 'it' });
const systemWith = (style, level = 'A1') => buildNarrationMessages({
  language: content.language, character: content.character, styleGuide: content.styleGuide, locationName: 'The Coffee Cart',
  vocabularyById: content.vocabularyById, objectives: content.encounter.objectives, targetRatio: 0.25, level, style,
})[0].content;

test('the header is read as two switches; without either word it is not read at all', () => {
  assert.deepEqual(parseStyle('minimalist plain'), { minimalist: true, absurdist: false });
  assert.deepEqual(parseStyle('narrated, absurdist'), { minimalist: false, absurdist: true });
  assert.deepEqual(parseStyle('MINIMALIST'), { minimalist: true, absurdist: true }, 'a switch not named keeps its old value');
  assert.equal(parseStyle(''), null);
  assert.equal(parseStyle('nonsense'), null);
  assert.equal(parseStyle(undefined), null);
});

test('no switches, or narrated and absurdist, give the prompt as it was', () => {
  for (const level of ['A1', 'A2', 'B1']) {
    const before = systemWith(null, level);
    assert.equal(systemWith({ minimalist: false, absurdist: true }, level), before);
    assert.match(before, /^You narrate ParaLLang with dry, absurdist wit\. Speak as Gerald/);
    assert.match(before, /Terry Pratchett/);
    assert.match(before, /THE NARRATOR \(the `narrative` field\):\n- The narrative is told/);
    assert.match(before, /English prose with a few Italian words dropped in/);
    assert.doesNotMatch(before, /\{\{/);
  }
  assert.match(systemWith(null, 'A1'), /it is still funny: most lines carry one short absurd touch of Gerald's own/);
  assert.match(systemWith(null, 'B1'), /This is where the absurd humour lives\./);
});

test('absurdist off: no Pratchett, no absurd touch; lines make literal sense and the character\'s life still shows', () => {
  for (const level of ['A1', 'A2', 'B1']) {
    const plain = systemWith({ minimalist: false, absurdist: false }, level);
    assert.match(plain, /^You write the lines of ParaLLang's characters: real people in a real place/);
    assert.doesNotMatch(plain, /Pratchett|absurdist wit|absurd humour|absurd touch|satire/);
    assert.match(plain, /Every line makes plain, literal sense/);
    assert.match(plain, /The characters live in this world and take it for granted/);
    assert.match(plain, /habits of an ordinary person: each shows at most once/);
    assert.match(plain, /THE NARRATOR \(the `narrative` field\):/, 'the narration is still written');
    assert.doesNotMatch(plain, /\{\{/);
  }
  assert.match(systemWith({ absurdist: false }, 'A1'), /one small, concrete touch of Gerald's own life/);
  assert.match(systemWith({ absurdist: false }, 'A2'), /This is where Gerald's own life shows/);
  // The world block, the world's postscript and the rules that keep answers unsaid are untouched.
  assert.match(systemWith({ absurdist: false }), /Never tell the player what to say or how to phrase it/);
  assert.match(systemWith({ absurdist: false }), /Never offer an open objective's target words as options/);
});

test('minimalist: the narration is not shown, so the narrative is a bare stage direction and the dialogue carries the scene', () => {
  const minimal = systemWith({ minimalist: true, absurdist: false });
  assert.match(minimal, /this game shows the player no narration, only the dialogue/);
  assert.match(minimal, /whatever the player needs .* is said in the character's own line/);
  assert.match(minimal, /The narrative is a few plain English words with no Italian in it, and `narrative_words` is an empty list\./);
  assert.doesNotMatch(minimal, /The narrative is told to the player as a story|WHAT THE NARRATOR KNOWS|Italian words dropped in/);
  assert.doesNotMatch(minimal, /\{\{/);
  // With absurdist on, the Pratchett manner stays while the narration goes.
  const both = systemWith({ minimalist: true, absurdist: true });
  assert.match(both, /Terry Pratchett/);
  assert.match(both, /only the dialogue/);
});

test('a style guide without the new parts plays as before whatever the switches say', () => {
  const { opening, humour, plain, minimalist, ...old } = content.styleGuide;
  assert.ok(plain && minimalist && opening && humour);
  const voice = styleOf(old, { minimalist: true, absurdist: false });
  assert.equal(voice.tone, content.styleGuide.tone);
  assert.equal(voice.minimalist, null);
});

test('the request\'s header reaches the prompts, and minimalist does not enter "The road" in the guidebook', async (t) => {
  const { runtime, learnerId, provider } = await roadRuntime(t, { streamlined: true });
  const headers = { [STYLE_HEADER]: 'minimalist plain' };
  const view = (await api(runtime, '/api/road', { learnerId, headers })).data;
  assert.equal(view.guidebook.count, 0, 'the road\'s first step enters nothing');
  const save = await runtime.storage.load(learnerId);
  assert.deepEqual(Object.keys(save.guidebook ?? {}), []);
  const before = provider.calls.length;
  const started = await api(runtime, '/api/encounter/start', { learnerId, method: 'POST', body: { road: true }, headers });
  assert.equal(started.status, 200);
  const system = provider.calls.slice(before).find((call) => call.messages?.[0]?.role === 'system')?.messages[0].content ?? '';
  assert.match(system, /only the dialogue/);
  assert.doesNotMatch(system, /Pratchett/);
});

test('without the header the road\'s first step still enters "The road"', async (t) => {
  const { runtime, learnerId, provider } = await roadRuntime(t, { streamlined: true });
  const view = (await road(runtime, learnerId)).data;
  assert.deepEqual(view.guidebook.unread.map(({ id }) => id), ['the_road']);
  const before = provider.calls.length;
  await startHere(runtime, learnerId);
  const system = provider.calls.slice(before).find((call) => call.messages?.[0]?.role === 'system')?.messages[0].content ?? '';
  assert.match(system, /Pratchett/);
  assert.match(system, /THE NARRATOR \(the `narrative` field\):\n/);
});

test('the hosted voice reads a character\'s line with an actor\'s notes, kept apart from the narration\'s clip', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(JSON.parse(init.body));
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: Buffer.from([1, 0, 2, 0]).toString('base64') } }] } }] }) };
  };
  const voice = createNarratorVoice({ apiKey: 'key', fetchImpl, logger: { warn() {} } });
  await voice.speak('Ciao! Come ti chiami?', { style: 'dialogue' });
  await voice.speak('Ciao! Come ti chiami?');
  await voice.speak('Ciao! Come ti chiami?', { style: 'dialogue' }); // kept
  await voice.speak('Ciao! Come ti chiami?', { style: 'shouting' }); // an unknown style is the narration's: kept
  assert.equal(calls.length, 2);
  assert.equal(calls[0].contents[0].parts[0].text, `${DIALOGUE_STYLE}\nCiao! Come ti chiami?`);
  assert.equal(calls[1].contents[0].parts[0].text, `${NARRATOR_STYLE}\nCiao! Come ti chiami?`);
  assert.match(DIALOGUE_STYLE, /radio play/);
  assert.doesNotMatch(DIALOGUE_STYLE, /storyteller narrating|fantasy tale/);
});

// 2026-12-05: a character's line is read in a voice of the character's sex, the same for that character every time.
test('a character\'s line is read by a voice of its sex, fixed by its name, whatever the narrator\'s voice', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(JSON.parse(init.body).generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName);
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: Buffer.from([1, 0, 2, 0]).toString('base64') } }] } }] }) };
  };
  const voice = createNarratorVoice({ apiKey: 'key', fetchImpl, logger: { warn() {} } });
  await voice.speak('Ciao!', { style: 'dialogue', gender: 'female', character: 'Giulia di Salve', voice: 'Algenib' });
  await voice.speak('Ciao!', { style: 'dialogue', gender: 'male', character: 'Marco di Salve', voice: 'Sulafat' });
  assert.ok(DIALOGUE_VOICES.female.includes(calls[0]), calls[0]);
  assert.ok(DIALOGUE_VOICES.male.includes(calls[1]), calls[1]);
  assert.equal(calls[0], dialogueVoiceFor('female', 'Giulia di Salve'));
  // Over many names each sex keeps to its own voices, and more than one of them is used.
  const women = new Set(); const men = new Set();
  for (let i = 0; i < 60; i += 1) { women.add(dialogueVoiceFor('female', `W${i}`)); men.add(dialogueVoiceFor('male', `M${i}`)); }
  assert.ok([...women].every((name) => DIALOGUE_VOICES.female.includes(name)) && women.size > 3);
  assert.ok([...men].every((name) => DIALOGUE_VOICES.male.includes(name)) && men.size > 2);
  assert.equal(DIALOGUE_VOICES.female.filter((name) => DIALOGUE_VOICES.male.includes(name)).length, 0);
  // Neither sex: any of them, still fixed by the name.
  assert.equal(dialogueVoiceFor(null, 'Hub'), dialogueVoiceFor('neither', 'Hub'));
});

// The owner (2026-12-05, from the hub card): with Absurdist off a road character is an ordinary person: a plain role
// of the unit, a description of the role alone, and a plain farewell. A request without the header plays as before.
test('with Absurdist off a road character has a plain role, description and farewell', async () => {
  const { describeActivity } = await import('../src/road/encounters.js');
  const { loadGameContent } = await import('../src/content-loader.js');
  const { curriculum } = loadGameContent({ language: 'it' });
  const greetings = curriculum.units.find((unit) => unit.id === 'greetings');
  assert.ok(greetings.plainRoles.length >= 3);
  for (const unit of curriculum.units) assert.notDeepEqual(unit.plainRoles, unit.roles, unit.id);
  for (let i = 0; i < 12; i += 1) {
    const at = { curriculum, seed: 4242, node: { i, j: i + 1 }, step: i, activity: { kind: 'unit', unitId: 'greetings', picks: [] }, currentUnitId: 'greetings' };
    const plain = describeActivity({ ...at, absurdist: false }).character;
    const absurd = describeActivity({ ...at, absurdist: true }).character;
    assert.ok(greetings.plainRoles.some((role) => role.title === plain.species), plain.species);
    assert.ok(greetings.roles.some((role) => role.title === absurd.species), absurd.species);
    assert.match(plain.appearance, new RegExp(`^${plain.name.split(' ')[0]}, an? [a-z]`));
    assert.doesNotMatch(plain.appearance, /cupboard|clipboard|regulation|teapot/);
    assert.match(plain.farewell, /waves you on|goes back to work|good journey|up the road/);
    assert.equal(plain.name, absurd.name);
    assert.deepEqual(describeActivity(at).character, absurd, 'no style: as before');
  }
});
