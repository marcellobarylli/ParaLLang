import { z } from 'zod';

export const generatedWordSchema = z.object({
  word: z.string(),
  pos: z.string(),
  root: z.string().nullable().optional(),
  meaning: z.string(),
}).strict();

export const encounterResponseSchema = z.object({
  narrative: z.string().min(1).describe('Brief scene narration, one or two short sentences (about 20 words): English prose with a few target-language words dropped in'),
  // Round 130: the target-language words of the narrative with their meanings. The server keeps or drops each (keptNarrativeWords).
  narrative_words: z.array(z.object({ word: z.string(), meaning: z.string() }).strict()).optional().describe('Every target-language word or phrase used in the narrative, exactly as written there, with its English meaning'),
  dialogue: z.object({
    speaker: z.string().min(1),
    native: z.string().min(1),
    translation: z.string().min(1),
    words: z.array(generatedWordSchema),
  }).strict(),
  must_translate: z.boolean(),
  difficulty: z.number(),
  hints_available: z.boolean(),
  encounter_state: z.enum(['ongoing', 'resolved', 'failed']),
  // Round 081 (backlog B5): the narrator's footnote. The server keeps it or drops it (keptFootnote).
  footnote: z.string().nullable().optional().describe('An optional English narrator footnote, one dry aside; null on most replies'),
}).strict();

// Round 153: light mode. One reply holds what the player meant and the character's answer to it: `player` beside the
// narration's own fields. Nothing in it is checked against the answer; the server keeps only the ids it knows.
export const lightTurnSchema = encounterResponseSchema.extend({
  player: z.object({
    meant: z.string().min(1).describe('What the player meant, in plain English'),
    target: z.string().min(1).describe('The same in correct, simple target language'),
    clean: z.boolean().describe('True only when the player\'s own answer was already correct target language throughout'),
    objectives_met: z.array(z.string()).describe('The ids of the open objectives that the player\'s meaning fulfils'),
  }).strict(),
}).strict();

export const gradingResponseSchema = z.object({
  objective_results: z.array(z.object({
    objective_id: z.string().min(1),
    passed: z.boolean(),
    feedback: z.string().min(1),
    vocabulary_evidence: z.array(z.object({
      vocabulary_id: z.string().min(1),
      evidence: z.string().min(1),
      quality: z.number().int().min(0).max(5),
    }).strict()),
  }).strict()).min(1),
  overall_feedback: z.string().min(1),
}).strict();

// Round 129: beginner mode. The grader also says which objectives the learner tried, and gives the learner's answer
// in correct target language when anything in it is wrong. Every field is required (the CLIs' structured output).
export const beginnerGradingResponseSchema = z.object({
  objective_results: z.array(z.object({
    objective_id: z.string().min(1),
    passed: z.boolean(),
    attempted: z.boolean(),
    feedback: z.string().min(1),
    vocabulary_evidence: z.array(z.object({
      vocabulary_id: z.string().min(1),
      evidence: z.string().min(1),
      quality: z.number().int().min(0).max(5),
    }).strict()),
  }).strict()).min(1),
  overall_feedback: z.string().min(1),
  correction: z.string().nullable(),
  correction_translation: z.string().nullable(),
}).strict();

// 2026-12-05 (the owner): the duel's judge. Each objective is `met` by its meaning (slips allowed) besides the strict
// `passed`; `answered_line` is the parry (the character's line answered in the target language) and `asked_question`
// the player's attack, judged by the words, since dictation drops question marks. No objective is open once all are met.
export const duelGradingResponseSchema = z.object({
  objective_results: z.array(z.object({
    objective_id: z.string().min(1),
    met: z.boolean(),
    passed: z.boolean(),
    attempted: z.boolean(),
    feedback: z.string().min(1),
    vocabulary_evidence: z.array(z.object({
      vocabulary_id: z.string().min(1),
      evidence: z.string().min(1),
      quality: z.number().int().min(0).max(5),
    }).strict()),
  }).strict()),
  answered_line: z.boolean(),
  // 2026-12-05 (the owner): every point the character's line raised, and whether the answer addressed it. Optional, so
  // an assessment without it is judged as before (by `answered_line` alone).
  line_points: z.array(z.object({
    point: z.string().min(1),
    addressed: z.boolean(),
  }).strict()).optional(),
  answered_in_language: z.boolean(),
  asked_question: z.boolean(),
  question_in_language: z.boolean(),
  question: z.string().nullable(),
  overall_feedback: z.string().min(1),
  correction: z.string().nullable(),
  correction_translation: z.string().nullable(),
}).strict();

// The duel in light mode: the one reply also says whether the player asked a question (the attack).
export const lightDuelTurnSchema = encounterResponseSchema.extend({
  player: lightTurnSchema.shape.player.extend({
    asked_question: z.boolean().describe('True when the player asked the character a real question of their own in the target language, judged by the words, since dictation drops question marks'),
  }).strict(),
}).strict();

// Round 053 (backlog A10): the map card's atmosphere line. Length is checked by the service, not the schema.
export const locationAtmosphereSchema = z.object({
  atmosphere: z.string().min(1),
}).strict();
