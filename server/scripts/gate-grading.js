// Round 242: which answers cost a heart at a gate. Each case is one answer to a gate's conversation, graded by the
// live model with the gate's grader (prompts/language/grading_gate.txt) and then by the service's own rules
// (validateAssessment, gateMistakes), as a turn of the game is; no narration is written.
//
//   node scripts/gate-grading.js <cases.json> [--model sonnet] [--language it] [--jobs 4] [--out results.json]
//
// A case: { "unit": "greetings", "objective": "how_are_you", "answer": "Come stai?", "expect": "met" | "slip" | "heart" | "open", "why": "..." }
//   met    the objective closes, no heart (passed cleanly)
//   slip   the objective closes, no heart, with a correction or a forgiven typo shown
//   heart  a heart is lost and the objective stays open (a real mistake)
//   open   nothing tried for it: no heart, it stays open
// The answer is graded against all the objectives of that unit's gate conversation (composeGatePart), as in the game.
// It uses the claude CLI signed in on this machine (as scripts/playtest.js does); never for the game's server.

import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name, fallback = null) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const file = args.find((arg, index) => !arg.startsWith('--') && !(index > 0 && args[index - 1].startsWith('--')));
if (!file) { console.error('usage: gate-grading.js <cases.json> [--model sonnet] [--language it] [--jobs 4] [--out results.json]'); process.exit(2); }

const { loadGameContent } = await import('../src/content-loader.js');
const { LearningService, gateMistakes, mendsAccents, CORRECTION_MAX_LENGTH } = await import('../src/learning-service.js');
const { beginnerGradingResponseSchema } = await import('../src/llm/schemas.js');
const { buildGradingMessages } = await import('../src/llm/prompt-builder.js');
const { ClaudeCLIAdapter } = await import('../src/llm/adapters/claude-cli.js');
const { composeGatePart } = await import('../src/road/pacing.js');

const content = loadGameContent({ language: option('language', 'it') });
const curriculum = content.curriculum;
// As in scripts/playtest.js: the adapter's sign-in check is skipped, the CLI being signed in some other way.
class GateCheckAdapter extends ClaudeCLIAdapter {
  async preflight() { return { provider: this.providerName, authentication: 'gate check (not checked)', requestedModel: this.model }; }
}
const provider = new GateCheckAdapter({ model: option('model', 'sonnet'), timeoutMs: 180_000, childEnv: { ...process.env, NO_COLOR: '1', TERM: 'dumb' } });
// Only validateAssessment and the vocabulary lookup are used; no storage is touched.
const service = new LearningService({ provider, storage: { load: async () => null, save: async () => {} }, content });
const name = 'Vesna';
const objectivesOf = (unitId) => composeGatePart(curriculum, unitId).map(([lessonId, objectiveId]) => {
  const objective = curriculum.lessonsById.get(lessonId).lesson.objectives.find((candidate) => candidate.id === objectiveId);
  return { ...objective, prompt: objective.prompt.replaceAll('{name}', name) };
});

async function grade(item) {
  const objectives = objectivesOf(item.unit);
  const target = objectives.find((objective) => objective.id.endsWith(`__${item.objective}`));
  if (!target) throw new Error(`No objective ${item.objective} in the gate of ${item.unit}`);
  const raw = await provider.structuredChat(buildGradingMessages({
    language: content.language, objectives, vocabularyById: service.lookup, conversationContext: [item.context ?? `Ciao! Sono ${name}.`],
    playerInput: item.answer, ordered: false, beginner: true, gate: true,
  }), beginnerGradingResponseSchema, { schemaName: 'dialogue_assessment', temperature: 0.2 });
  const assessment = service.validateAssessment(raw, objectives, item.answer, beginnerGradingResponseSchema, curriculum.vocabulary.entries);
  const correction = typeof assessment.correction === 'string' ? assessment.correction.trim().replace(/\s+/g, ' ').slice(0, CORRECTION_MAX_LENGTH) : '';
  const trivial = correction !== '' && assessment.objective_results.some((result) => result.attempted || result.passed) && mendsAccents(correction, item.answer);
  const mistakes = gateMistakes(assessment, objectives, trivial);
  const result = assessment.objective_results.find((entry) => entry.objective_id === target.id);
  const closes = result.passed || result.understood === true || (trivial && result.attempted);
  const got = mistakes.some((objective) => objective.id === target.id) ? 'heart'
    : mistakes.length ? 'heart (another objective)'
      : closes ? (result.passed && !correction ? 'met' : 'slip') : 'open';
  const agree = got === item.expect || (item.expect === 'slip' && got === 'met') || (item.expect === 'met' && got === 'slip' && !result.understood);
  return { ...item, got, agree, passed: result.passed, understood: result.understood === true, attempted: result.attempted, trivial, correction: correction || null, feedback: result.feedback };
}

const cases = JSON.parse(readFileSync(file, 'utf8'));
const jobs = Number(option('jobs', 4));
const results = new Array(cases.length);
let next = 0;
await Promise.all(Array.from({ length: Math.min(jobs, cases.length) }, async () => {
  while (next < cases.length) {
    const index = next; next += 1;
    try { results[index] = await grade(cases[index]); } catch (error) { results[index] = { ...cases[index], got: `error: ${error.message}`, agree: false }; }
    const r = results[index];
    console.log(`${r.agree ? 'ok  ' : 'DIFF'} [${r.expect} -> ${r.got}] ${r.unit}/${r.objective}: ${JSON.stringify(r.answer)}${r.correction ? `  => ${r.correction}` : ''}${r.agree ? '' : `\n       ${r.feedback ?? ''}`}`);
  }
}));
const agreed = results.filter((r) => r.agree).length;
console.log(`\n${agreed} of ${results.length} as expected; hearts lost: ${results.filter((r) => String(r.got).startsWith('heart')).length}`);
if (option('out')) writeFileSync(option('out'), JSON.stringify(results, null, 2));
