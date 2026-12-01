// Round 243: a follower of the void's conversation against the live model. The road is brought to the pull by a
// scripted provider (a journey, the gates that end the stages, each pull watched), and from the moment the follower
// of pull N waits where the learner stands the live model writes: its greeting, and its answer to each reply given.
// The replies are sent as the game's default sends them (light mode: one reply reads the answer and answers it).
//
//   node scripts/void-talk.js [--pull 1] [--language it] [--model sonnet] [--out file.json] "reply" "reply" "reply"
//
// Round 255: at the descent's pull (the stitching from A2 to B1, pull 4 on a whole journey), the replies after a
// lone `/below` are given in the conversation under the ground, which goes on from the first once it is finished:
//
//   node scripts/void-talk.js --pull 4 "reply" "reply" "reply" /below "reply" "reply" "reply"
//
// It uses the claude CLI signed in on this machine (as scripts/playtest.js does); never for the game's server.
import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const args = process.argv.slice(2);
const option = (name, fallback = null) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const given = args.filter((arg, index) => !arg.startsWith('--') && !(index > 0 && args[index - 1].startsWith('--')));
const split = given.indexOf('/below');
const replies = split < 0 ? given : given.slice(0, split);
const belowReplies = split < 0 ? [] : given.slice(split + 1);
const pull = Number(option('pull', 1));
const language = option('language', 'it');

const { loadGameContent } = await import('../src/content-loader.js');
const { ClaudeCLIAdapter } = await import('../src/llm/adapters/claude-cli.js');
const { createRuntime, api } = await import('../test/helpers.js');
const { RoadProvider, moveTo, road, startHere, talkHere } = await import('../test/road-helpers.js');

class LiveAdapter extends ClaudeCLIAdapter {
  async preflight() { return { provider: this.providerName, authentication: 'void talk (not checked)', requestedModel: this.model }; }
}
const content = loadGameContent({ language });
const runtime = await createRuntime({ language, content, provider: new RoadProvider(content), clock: () => new Date(), serviceOptions: { seedSource: () => 4242, exchangeLimit: 3 } });
const live = new LiveAdapter({ model: option('model', 'sonnet'), timeoutMs: 180_000, childEnv: { ...process.env, NO_COLOR: '1', TERM: 'dumb' } });
const jump = (learnerId, body) => api(runtime, '/api/road/jump', { learnerId, method: 'POST', body });
const seen = (learnerId, number) => api(runtime, '/api/road/event', { learnerId, method: 'POST', body: { number } });
const out = { pull, language, model: live.model, lines: [] };
const say = (who, line) => { out.lines.push({ who, ...line }); console.log(`\n${who.toUpperCase()}${line.narrative ? `\n  (${line.narrative})` : ''}\n  ${line.text}${line.translation ? `\n  = ${line.translation}` : ''}${line.footnote ? `\n  * ${line.footnote}` : ''}`); };

try {
  const units = content.curriculum.units;
  const perStage = content.curriculum.stages.map((stage) => stage.units.length);
  const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
  await talkHere(runtime, learnerId);
  let last = -1;
  for (let number = 1; number <= pull; number += 1) {
    last += perStage[number - 1];
    const view = (await jump(learnerId, { unitId: units[last].id, gate: true })).data;
    await moveTo(runtime, learnerId, view.road.rails);
    const turn = await talkHere(runtime, learnerId);
    if (turn.roadResult.worldEvent?.number !== number) throw new Error(`pull ${number} did not come at the end of stage ${number}`);
    await seen(learnerId, number);
    if (number < pull) await talkHere(runtime, learnerId); // an earlier follower, by the script
  }
  const waiting = (await road(runtime, learnerId)).data.road.current;
  console.log(`The follower of pull ${pull}: ${waiting.character.name}, ${waiting.character.role} ("${waiting.title}"). Level ${(await road(runtime, learnerId)).data.curriculum.position.cefr}, ${content.language.name}.`);
  // From here on the live model writes.
  runtime.service.provider = live;
  const started = await startHere(runtime, learnerId);
  if (started.status !== 200) throw new Error(`the start failed: ${JSON.stringify(started.data.error)}`);
  let { encounter } = started.data;
  console.log(`Asked of the player: ${encounter.openObjectives.map((objective) => objective.prompt).join(' | ')}`);
  const lineOf = (entry) => ({ narrative: entry.narrative ?? null, text: entry.dialogue?.native ?? entry.native ?? entry.text ?? JSON.stringify(entry), translation: entry.dialogue?.translation ?? entry.translation ?? null, footnote: entry.footnote ?? null });
  // The line as the server holds it (the page is sent the translation of the current line only once it is asked for).
  const lastNpc = () => [...runtime.service.encounters.get(learnerId).transcript].reverse().find((entry) => entry.role === 'npc');
  say(waiting.character.name, lineOf(lastNpc()));
  const talk = async (list) => {
    for (const reply of list) {
      if (encounter.state === 'resolved' && belowReplies.length && list === replies) break; // round 255: on below
      say('player', { text: reply });
      const turn = await runtime.service.submitDialogue(learnerId, { encounterId: encounter.id, version: encounter.version, attemptId: randomUUID(), message: reply, ...(encounter.state === 'resolved' ? { chat: true } : { light: true }) });
      encounter = turn.encounter;
      say(waiting.character.name, lineOf(lastNpc()));
      if (turn.assessment?.player) console.log(`  [the player's line as it should be: ${turn.assessment.player.target ?? ''}]`);
      if (turn.roadResult?.descent) { out.descent = [...(out.descent ?? []), turn.roadResult.descent]; console.log(`  [the descent: ${turn.roadResult.descent}]`); }
    }
  };
  await talk(replies);
  out.state = encounter.state;
  console.log(`\nThe conversation is ${encounter.state}.`);
  // Round 255: under the ground, the conversation goes on.
  const below = belowReplies.length ? (await road(runtime, learnerId)).data.road.current : null;
  if (belowReplies.length && below?.part !== 'hollow') console.log('Nobody leads the player below (the surface conversation did not end, or this is not the descent\'s pull).');
  if (below?.part === 'hollow') {
    console.log('\n--- Under the ground ---');
    const startedBelow = await startHere(runtime, learnerId);
    if (startedBelow.status !== 200) throw new Error(`the start below failed: ${JSON.stringify(startedBelow.data.error)}`);
    ({ encounter } = startedBelow.data);
    console.log(`Asked of the player: ${encounter.openObjectives.map((objective) => objective.prompt).join(' | ')}`);
    say(below.character.name, lineOf(lastNpc()));
    out.lines.push({ who: '/below' });
    await talk(belowReplies);
    out.stateBelow = encounter.state;
    console.log(`\nThe conversation under the ground is ${encounter.state}.`);
  }
} finally {
  if (option('out')) writeFileSync(option('out'), `${JSON.stringify(out, null, 2)}\n`);
  await runtime.close();
}
