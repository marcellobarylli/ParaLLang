// 2026-12-05 (the owner): what the duel's judge makes of an answer. Each case is one answer to a road conversation,
// graded by the live model with the duel's judge (prompts/language/grading_duel.txt) and then by the duel's rules as
// duelTurn applies them: blocked (the line answered, in any language: no heart lost), primed (answered in the language,
// or an objective met: a critical is primed), asked (a question back: damage), askedInLanguage (asked in the language:
// the critical, if primed).
//
//   node scripts/duel-grading.js <cases.json> [--model sonnet] [--language it] [--jobs 4] [--out results.json]
//
// A case: { "unit": "greetings", "line": "Ciao! Come ti chiami?", "answer": "mi chiamo Ada e tu",
//           "expect": { "blocked": true, "primed": true, "asked": true, "askedInLanguage": true }, "why": "..." }
// The answer is graded against the objectives of that unit's gate conversation (composeGatePart).
// It uses the claude CLI signed in on this machine (as scripts/gate-grading.js does); never for the game's server.

import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name, fallback = null) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const file = args.find((arg, index) => !arg.startsWith('--') && !(index > 0 && args[index - 1].startsWith('--')));
if (!file) { console.error('usage: duel-grading.js <cases.json> [--model sonnet] [--language it] [--jobs 4] [--out results.json]'); process.exit(2); }

const { loadGameContent } = await import('../src/content-loader.js');
const { LearningService } = await import('../src/learning-service.js');
const { duelGradingResponseSchema } = await import('../src/llm/schemas.js');
const { buildGradingMessages } = await import('../src/llm/prompt-builder.js');
const { ClaudeCLIAdapter } = await import('../src/llm/adapters/claude-cli.js');
const { composeGatePart } = await import('../src/road/pacing.js');

const content = loadGameContent({ language: option('language', 'it') });
const curriculum = content.curriculum;
class DuelCheckAdapter extends ClaudeCLIAdapter {
  async preflight() { return { provider: this.providerName, authentication: 'duel check (not checked)', requestedModel: this.model }; }
}
const provider = new DuelCheckAdapter({ model: option('model', 'sonnet'), timeoutMs: 180_000, childEnv: { ...process.env, NO_COLOR: '1', TERM: 'dumb' } });
const service = new LearningService({ provider, storage: { load: async () => null, save: async () => {} }, content });
const name = 'Vesna';
const objectivesOf = (unitId) => composeGatePart(curriculum, unitId).map(([lessonId, objectiveId]) => {
  const objective = curriculum.lessonsById.get(lessonId).lesson.objectives.find((candidate) => candidate.id === objectiveId);
  return { ...objective, prompt: objective.prompt.replaceAll('{name}', name) };
});

async function grade(item) {
  const objectives = objectivesOf(item.unit);
  const raw = await provider.structuredChat(buildGradingMessages({
    language: content.language, objectives, vocabularyById: service.lookup, conversationContext: [item.line ?? `Ciao! Sono ${name}.`],
    playerInput: item.answer, duel: true,
  }), duelGradingResponseSchema, { schemaName: 'dialogue_assessment', temperature: 0.2 });
  const assessment = service.validateAssessment(raw, objectives, item.answer, duelGradingResponseSchema, curriculum.vocabulary.entries);
  const met = assessment.objective_results.filter((result) => result.passed || result.met || result.understood).map((result) => result.objective_id.split('__').at(-1));
  const primed = met.length > 0 || assessment.answered_in_language === true;
  const blocked = primed || assessment.answered_line === true;
  const asked = assessment.asked_question === true;
  const askedInLanguage = asked && assessment.question_in_language === true;
  const got = { blocked, primed, asked, askedInLanguage };
  const agree = Object.entries(item.expect).every(([key, value]) => got[key] === value);
  return { ...item, got, agree, met, answeredLine: assessment.answered_line, question: assessment.question, correction: assessment.correction, feedback: assessment.overall_feedback };
}

const cases = JSON.parse(readFileSync(file, 'utf8'));
const jobs = Number(option('jobs', 4));
const results = new Array(cases.length);
let next = 0;
const show = (value) => Object.entries(value).map(([key, v]) => `${key} ${v}`).join(', ');
await Promise.all(Array.from({ length: Math.min(jobs, cases.length) }, async () => {
  while (next < cases.length) {
    const index = next; next += 1;
    try { results[index] = await grade(cases[index]); } catch (error) { results[index] = { ...cases[index], got: { error: error.message }, agree: false }; }
    const r = results[index];
    console.log(`${r.agree ? 'ok  ' : 'DIFF'} [${show(r.expect)} -> ${show(r.got)}] ${r.unit}: ${JSON.stringify(r.answer)}  met: ${(r.met ?? []).join(' ') || '-'}${r.question ? `  asked: ${r.question}` : ''}${r.agree ? '' : `\n       ${r.feedback ?? ''}`}`);
  }
}));
console.log(`\n${results.filter((r) => r.agree).length} of ${results.length} as expected`);
if (option('out')) writeFileSync(option('out'), JSON.stringify(results, null, 2));
