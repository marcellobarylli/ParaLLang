import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import yaml from 'js-yaml';
import { z } from 'zod';
import { normalizeAnswer } from './language-engine.js';
import { loadCurriculum } from './road/curriculum.js';
import { truthIds } from './narration.js';
import { loadGlossary, rulesFor, sourceLanguage, sourcesForPack, swapDocument } from './source-language.js';

const defaultContentDir = resolve(import.meta.dirname, '..', '..', 'content');
export const DEFAULT_LANGUAGE = 'it';

const languageSchema = z.object({
  code: z.string().regex(/^[a-z]{2,3}$/),
  name: z.string().min(1),
  tag: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/),
  // Round 223: how the language is written in the game when that is not its own script (Japanese in rōmaji, Chinese
  // in pinyin). Every prompt that writes or grades the language carries it as a rule.
  writing: z.string().min(1).optional(),
  // 2026-12-07 (the owner): the language the pack's glosses and the lines shown beside the target are written in. A
  // pack without one is glossed in English; the English pack is glossed in German, and is played from German only.
  glosses: z.enum(['en', 'de']).optional(),
  default_encounter: z.string().min(1),
  // Round 255: the follower of the void's authored closing lines at the A2 to B1 stitching, in this language with an
  // English translation: `follow` ends the conversation on the surface, `stitching` the one under the ground.
  follower_lines: z.object({
    follow: z.object({ native: z.string().min(1), translation: z.string().min(1) }).strict(),
    stitching: z.object({ native: z.string().min(1), translation: z.string().min(1) }).strict(),
    // Round 256: the finale after the B2 test: the two lines said in flight, and the last words of the final
    // conversation, on the broken road in the dark.
    back: z.object({ native: z.string().min(1), translation: z.string().min(1) }).strict().optional(),
    began: z.object({ native: z.string().min(1), translation: z.string().min(1) }).strict().optional(),
    end: z.object({ native: z.string().min(1), translation: z.string().min(1) }).strict().optional(),
  }).strict().optional(),
}).strict();
const exampleSchema = z.object({ target: z.string().min(1), english: z.string().min(1) }).strict();
const vocabularyEntrySchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  kind: z.enum(['word', 'phrase']),
  target: z.string().min(1),
  part_of_speech: z.string().min(1),
  accepted_translations: z.array(z.string().min(1)).min(1),
  surface_variants: z.array(z.string().min(1)).min(1),
  accent_insensitive: z.boolean(),
  example: exampleSchema,
  note: z.string().min(1).optional(),
  reference_ids: z.array(z.string().min(1)).min(1),
}).strict();
const vocabularySchema = z.object({
  version: z.string().min(1),
  references: z.array(z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    url: z.string().url(),
  }).strict()).min(1),
  entries: z.array(vocabularyEntrySchema).min(1),
}).strict();

const objectiveSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  intent: z.string().min(1),
  target_vocabulary_ids: z.array(z.string()).min(1),
  required_target_groups: z.array(z.array(z.string()).min(1)).min(1),
  grammar_constraints: z.array(z.string().min(1)).min(1),
  accepted_examples: z.array(z.string().min(1)).min(1),
  negative_examples: z.array(z.object({ text: z.string().min(1), reason: z.string().min(1) }).strict()).min(1),
  reference_meaning: z.string().min(1),
  hint_limit: z.number().int().nonnegative(),
  next_objective: z.string().nullable(),
  assessment_reference_ids: z.array(z.string()).min(1),
}).strict();

const containmentFileSchema = z.object({
  designation: z.string().regex(/^CM-\d{3}$/),
  name: z.string().min(1),
  class: z.string().min(1),
  virulence: z.string().min(1),
  harm: z.string().min(1),
  incubation: z.string().min(1),
  vector: z.string().min(1),
  containment: z.string().min(1),
  notes: z.array(z.string().min(1)).min(1).max(3),
  // Round 111 (backlog B8): a passage the companion has redacted (LORE.md, Infohazards, "Gameplay hooks"). The
  // player may read it anyway, at a cost (one hint fewer per objective in the next conversation they finish).
  annex: z.object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    title: z.string().min(1),
    redaction: z.string().min(1),
    text: z.string().min(1),
    translation: z.string().min(1),
    glossary: z.array(z.object({ word: z.string().min(1), meaning: z.string().min(1) }).strict()).min(4).max(10),
    exposure_note: z.string().min(1),
  }).strict().optional(),
}).strict();

const encounterSchema = z.object({
  id: z.string().min(1),
  character: z.string().min(1),
  // Round 022: a party conversation names the location encounter whose character it continues (`party_of`) and has
  // no map location; every other encounter has a location.
  location: z.string().min(1).optional(),
  party_of: z.string().min(1).optional(),
  // Round 253: an encounter of the road only (a special character's, server/src/road/eggs.js, or a legacy dungeon's
  // site): it has no place on the market's map, and `place` names where it is set.
  road_only: z.literal(true).optional(),
  place: z.string().min(1).optional(),
  type: z.literal('dialogue'),
  initial_prompt_template: z.string().min(1),
  turn_prompt_template: z.string().min(1),
  defeat_condition: z.object({ type: z.string(), description: z.string().min(1) }).strict(),
  max_turns: z.number().int().positive(),
  escalation: z.object({ target_ratio_increase_per_turn: z.number().min(0) }).strict(),
  resolved_message: z.string().min(1).optional(),
  // Round 159 (issue #7): what the character utters when the encounter is completed: the narrator's line and the
  // passage, as one text in the form of a written passage (it may hold `{truth:<id>}`).
  revelation: z.object({ text: z.string().min(1) }).strict().optional(),
  // Round 009: static English lines in which the companion introduces the mechanics (the tutorial sets them).
  companion_briefing: z.array(z.string().min(1)).min(1).max(4).optional(),
  // Round 029 (backlog C1): before a first fight, every due Spellbook card among the objectives' targets is reviewed.
  drill_before: z.literal(true).optional(),
  // Round 028: the Spellbook's deadpan containment file for an infohazard (LORE.md); location encounters only.
  containment_file: containmentFileSchema.optional(),
  // Round 019: authored words the NPC may use in any line; never the target of one of the encounter's objectives.
  ambient_vocabulary_ids: z.array(z.string().min(1)).min(1).optional(),
  objectives: z.array(objectiveSchema).min(1),
  // Round 045 (backlog G3): objectives that may be met in any order; every passed one closes. Default: in order.
  objectives_unordered: z.boolean().optional(),
  // Round 047 (backlog G4): a deeper party conversation, offered once the member has finished this many
  // conversations (the first tier has none). Party conversations only.
  after_conversations: z.number().int().min(1).optional(),
}).strict().superRefine((encounter, context) => {
  if (encounter.after_conversations !== undefined && !encounter.party_of) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Only a party conversation can set after_conversations' });
  }
  if ([encounter.location, encounter.party_of, encounter.road_only].filter(Boolean).length !== 1) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'An encounter has exactly one of a location, party_of or road_only' });
  }
  if (Boolean(encounter.road_only) !== Boolean(encounter.place)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'A road_only encounter names its place, and only it does' });
  }
  if (encounter.party_of && encounter.drill_before) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'A party conversation cannot require a drill' });
  }
  if (encounter.party_of && encounter.containment_file) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'A party conversation cannot hold a containment file' });
  }
});

const characterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  species: z.string().min(1),
  personality: z.object({
    tone: z.string().min(1),
    quirks: z.array(z.string().min(1)).min(1),
    // The owner (2026-12-05): the quirks told with Absurdist off; without them, every quirk is.
    plain_quirks: z.array(z.string().min(1)).min(1).optional(),
    humour_style: z.string().min(1),
  }).strict(),
  appearance: z.string().min(1),
  combat_style: z.string().min(1),
  difficulty: z.number().min(1),
  language_profile: z.object({
    base_target_ratio: z.number().min(0).max(1),
    vocabulary_focus: z.array(z.string().min(1)).min(1),
    grammar_focus: z.array(z.string().min(1)).min(1),
  }).strict(),
  defeat_condition: z.object({ type: z.string().min(1), description: z.string().min(1) }).strict(),
  saveable: z.boolean(),
  // Round 155 (issue #3): the region whose lore the character knows and one thing it has noticed (world/knowledge.yaml).
  world: z.object({ region: z.string().min(1), noticed: z.string().min(1) }).strict().optional(),
  // Round 126: how the character sounds when the web client reads its lines aloud. `kind` picks a system voice;
  // `pitch` (0 to 2) and `rate` (0.5 to 2) are the browser's speech synthesis scales and override the kind's own.
  voice: z.object({
    kind: z.enum(['female', 'male', 'creature', 'funny']),
    pitch: z.number().min(0).max(2).optional(),
    rate: z.number().min(0.5).max(2).optional(),
    // Round 196: a point among the device's voices of the language (0 to 1, in name order), in place of the kind's.
    pick: z.number().min(0).max(1).optional(),
    // 2026-12-05: the character's sex where the kind does not say it (a creature who is a he or a she); the hosted
    // voice that reads its lines is of the same sex. A female or male kind says it already.
    gender: z.enum(['female', 'male']).optional(),
  }).strict().optional(),
}).strict();

// Round 155 (issue #3): what the people of the world know (content/world/knowledge.yaml, optional).
const knowledgeSchema = z.object({
  global: z.string().min(1),
  regions: z.record(z.object({
    lore: z.string().min(1),
    // A real region the model knows, by language code, that this one acts as. Nothing of that region is written here.
    acts_as: z.record(z.string().min(1)).optional(),
    noticed: z.object({ plain: z.array(z.string().min(1)).min(1), knowing: z.array(z.string().min(1)).min(1) }).strict().optional(),
  }).strict()),
}).strict();

// Round 243: the followers of the void (content/world/void.yaml, optional): the figure, and one meeting per pull.
const voidSchema = z.object({
  figure: z.string().min(1),
  meetings: z.array(z.object({
    name: z.string().min(1),
    role: z.string().min(1),
    title: z.string().min(1),
    tone: z.string().min(1),
    quirks: z.array(z.string().min(1)).min(1),
    knows: z.string().min(1),
    says: z.array(z.string().min(1)).min(1),
    keeps: z.string().min(1),
    farewell: z.string().min(1),
    // Round 255: the meeting of the A2 to B1 stitching, which leads the player down into the Hollow, and what it
    // knows, lets fall and keeps back there (the second conversation, under the ground).
    descent: z.literal(true).optional(),
    hollow: z.object({
      knows: z.string().min(1),
      says: z.array(z.string().min(1)).min(1),
      keeps: z.string().min(1),
      farewell: z.string().min(1).optional(), // what the narration says as the player leaves it below
    }).strict().optional(),
    // Round 256: the meeting after the B2 test, the last stitching, which flies the player back to where their journey
    // began and down to what is left of the road, and its part there (the game's final conversation).
    finale: z.literal(true).optional(),
    road: z.object({
      knows: z.string().min(1),
      says: z.array(z.string().min(1)).min(1),
      keeps: z.string().min(1),
      farewell: z.string().min(1).optional(), // what the narration says as the game ends
    }).strict().optional(),
  }).strict().refine((meeting) => Boolean(meeting.descent) === Boolean(meeting.hollow), 'A meeting with a descent has a hollow part, and only it.')
    .refine((meeting) => Boolean(meeting.finale) === Boolean(meeting.road), 'A meeting with a finale has a road part, and only it.')
    .refine((meeting) => !(meeting.finale && meeting.descent), 'One meeting cannot be both the descent and the finale.')).min(1)
    .refine((meetings) => meetings.filter((meeting) => meeting.descent).length <= 1, 'At most one meeting leads the player down.')
    .refine((meetings) => meetings.filter((meeting) => meeting.finale).length <= 1, 'At most one meeting is the finale.'),
}).strict();

/**
 * What a character of `regionId` knows, as the narrator's prompt takes it: { global, region, noticed }.
 * A region that acts as a real one says so, and that the real name is never spoken.
 */
export function worldFor(knowledge, languageCode, regionId, noticed) {
  const region = knowledge?.regions[regionId];
  if (!region || !noticed) return null;
  const real = region.acts_as?.[languageCode];
  const acts = real
    ? ` This region is this world's ${real}. You know ${real} well: its land, food, weather, towns and habits are this region's, as ordinary life. Never say "${real}" or name its country: nobody here has heard of either.`
    : '';
  return { global: knowledge.global, region: `${region.lore}${acts}`, noticed };
}

const styleGuideSchema = z.object({
  tone: z.string().min(1),
  narrator_voice: z.string().min(1),
  // Round 156 (issue #6): the rules of the narrative field and what the narrator knows and never says.
  narrator: z.object({ rules: z.array(z.string().min(1)).min(1), knows: z.string().min(1) }).strict().optional(),
  rules: z.array(z.string().min(1)).min(1),
  // The owner (2026-12-05): the Absurdist and Minimalist switches (server/src/style.js; prompt-builder.js).
  opening: z.string().min(1).optional(),
  humour: z.object({ a1: z.string().min(1), other: z.string().min(1) }).strict().optional(),
  plain: z.object({
    opening: z.string().min(1), tone: z.string().min(1), quirks: z.string().min(1), rules: z.array(z.string().min(1)).min(1),
    humour: z.object({ a1: z.string().min(1), other: z.string().min(1) }).strict(),
  }).strict().optional(),
  minimalist: z.object({ narrator: z.string().min(1), language: z.string().min(1) }).strict().optional(),
}).strict();

// Round 156 (issue #6): the narrator's written passages (content/narration/passages.yaml, optional; narration.js).
const passagesSchema = z.object({
  passages: z.array(z.object({
    id: z.string().regex(/^[a-z][a-z0-9_]*$/),
    when: z.object({ event: z.string().min(1) }).catchall(z.union([z.string(), z.number(), z.boolean()])),
    once: z.boolean().optional(),
    min_step: z.number().int().min(0).optional(), // round 158
    min_hops: z.number().int().min(0).optional(), // round 163
    text: z.string().min(1),
  }).strict()),
}).strict();

// Round 158 (issue #4): the pack's untranslatable texts (content/languages/<code>/lore/truths.yaml, optional). In the
// language being learned only: there is no field for a translation.
const truthsSchema = z.object({
  truths: z.array(z.object({
    id: z.string().regex(/^[a-z][a-z0-9_]*$/),
    level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
    text: z.string().min(1),
  }).strict()),
}).strict();

// Round 027: the philosophy statement shown once before the map (content/narration/onboarding.yaml).
const onboardingSchema = z.object({
  title: z.string().min(1),
  statement: z.string().min(1),
  notes: z.array(z.string().min(1)).min(1).max(4),
  begin_label: z.string().min(1),
}).strict();

// Round 030 (backlog A9): fragments of The Journey (content/languages/<code>/lore/fragments.yaml, optional).
const fragmentSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  title: z.string().min(1),
  found_after: z.string().min(1),
  // Round 032: unlocked by the found_after character's party conversations instead of the encounter's completion.
  after_conversations: z.number().int().min(1).optional(),
  found: z.string().min(1),
  text: z.string().min(1),
  translation: z.string().min(1),
  glossary: z.array(z.object({ word: z.string().min(1), meaning: z.string().min(1) }).strict()).min(1).max(10),
}).strict();
const fragmentsSchema = z.object({ fragments: z.array(fragmentSchema) }).strict();
// Round 082: inscriptions, lore hidden in plain sight at a location (content/languages/<code>/lore/inscriptions.yaml).
const inscriptionSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  location: z.string().min(1),
  where: z.string().min(1),
  text: z.string().min(1),
  translation: z.string().min(1),
  glossary: z.array(z.object({ word: z.string().min(1), meaning: z.string().min(1) }).strict()).min(1).max(8),
}).strict();
const inscriptionsSchema = z.object({ inscriptions: z.array(inscriptionSchema) }).strict();

const locationIdSchema = z.string().regex(/^[a-z][a-z0-9_]*$/);
const locationSchema = z.object({
  id: locationIdSchema,
  name: z.string().min(1),
  description: z.string().min(1),
  vocabulary_focus: z.array(z.string().min(1)).min(1),
  encounter: z.string().min(1).nullable(),
  // Round 014: a gated location (the Rift) opens once every listed encounter is complete.
  requires_completed: z.array(z.string().min(1)).default([]),
  map: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).strict(),
}).strict();
// Round 114: a dungeon, location encounters on one of the 3D levels in aesthetic/ (content/world/dungeons/).
// The level ids are aesthetic's WORLDS, listed here so the server need not import three.js.
// Round 119: a dungeon is a map: sites joined by paths (walked in either direction along [a.at, ...via, b.at]), a
// start, a goal, and seals (`requires`). server/src/dungeon.js holds its rules.
// Round 133: `kiln` is Ta Prohm's plan under the ember theme.
export const DUNGEON_LEVELS = Object.freeze(['angkor', 'taprohm', 'kiln', 'micromort']);
const pointSchema = z.tuple([z.number().finite(), z.number().finite()]);
const dungeonSchema = z.object({
  id: locationIdSchema,
  name: z.string().min(1),
  level: z.string().min(1),
  start: locationIdSchema,
  goal: locationIdSchema,
  entrance: z.array(pointSchema).min(1),
  sites: z.array(z.object({
    id: locationIdSchema, encounter: z.string().min(1), name: z.string().min(1), at: pointSchema,
    requires: z.array(locationIdSchema).min(1).optional(),
    requires_level: z.number().int().min(2).optional(), // round 121: the level that opens the site
    figure: z.string().regex(/^[a-z]+$/).optional(), // round 122: the character's 3D figure, by its name in the aesthetic package
    stand: pointSchema.optional(), // round 251: where the camera stands at the site, when not on its path short of it
    look_up: z.number().min(0).max(20).optional(), // round 251: how far above the character the camera looks there
  }).strict()).min(1),
  paths: z.array(z.object({ between: z.tuple([locationIdSchema, locationIdSchema]), via: z.array(pointSchema).default([]) }).strict()),
}).strict();
const connectionsSchema = z.object({
  start: locationIdSchema,
  paths: z.array(z.tuple([locationIdSchema, locationIdSchema])).min(1),
}).strict();

// 2026-12-07: while a game in another source language than English is loaded, the lines shown beside the target are
// swapped for that language's as each file is read (source-language.js). loadGameContent is synchronous, so the swap
// in force is kept here for the length of one load.
let swap = null;
function parseYaml(contentDir, relativePath) {
  const fullPath = resolve(contentDir, relativePath);
  let document;
  try {
    document = yaml.load(readFileSync(fullPath, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to load content/${relativePath}: ${error.message}`);
  }
  return swap ? swapDocument(document, rulesFor(relativePath, swap), swap.glossary) : document;
}

function unique(values, label) {
  const duplicates = values.filter((value, index) => values.indexOf(value) !== index);
  if (duplicates.length) throw new Error(`${label} contains duplicate IDs: ${[...new Set(duplicates)].join(', ')}`);
}

export function availableLanguages(contentDir = defaultContentDir) {
  const languagesDir = resolve(contentDir, 'languages');
  return readdirSync(languagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(resolve(languagesDir, entry.name, 'language.yaml')))
    .map((entry) => entry.name)
    .sort();
}

// A pack's language.yaml alone (its code, name, tag and `glosses`), without loading the pack.
export function readLanguage({ contentDir = defaultContentDir, language: code = DEFAULT_LANGUAGE } = {}) {
  return languageSchema.parse(parseYaml(contentDir, `languages/${code}/language.yaml`));
}

// 2026-12-07 (the owner): `source` is the player's own language (source-language.js): English by default, or the
// pack's own glossing language for a pack glossed in another (the English pack, in German). A source the pack cannot
// be played from is refused.
export function loadGameContent({ contentDir = defaultContentDir, language: code = DEFAULT_LANGUAGE, source: sourceCode = null } = {}) {
  const available = availableLanguages(contentDir);
  if (!available.includes(code)) {
    throw new Error(`Unknown target language: ${code}. Available: ${available.join(', ')}`);
  }
  const pack = `languages/${code}`;
  const declared = languageSchema.parse(parseYaml(contentDir, `${pack}/language.yaml`));
  const sources = sourcesForPack(declared);
  const chosen = sourceCode ?? sources[0];
  if (!sources.includes(chosen)) throw new Error(`The ${declared.name} pack cannot be played from ${sourceLanguage(chosen)?.name ?? chosen}. It is played from: ${sources.join(', ')}`);
  const glossary = loadGlossary(contentDir, chosen);
  const outer = swap;
  swap = glossary ? { source: chosen, glosses: declared.glosses ?? 'en', glossary } : null;
  try {
    return loadGameContentIn({ contentDir, code, pack, source: Object.freeze({ ...sourceLanguage(chosen) }), swapping: swap });
  } finally {
    swap = outer;
  }
}

function loadGameContentIn({ contentDir, code, pack, source, swapping }) {
  const { default_encounter: defaultEncounterId, follower_lines: followerLines = null, ...declared } = languageSchema.parse(parseYaml(contentDir, `${pack}/language.yaml`)); // round 255: `followerLines` apart
  if (declared.code !== code) throw new Error(`content/${pack}/language.yaml must declare code ${code}`);
  // The language object every prompt is given carries the player's own language (`source`) with it.
  const language = { ...declared, source };
  const styleGuide = styleGuideSchema.parse(parseYaml(contentDir, 'narration/style_guide.yaml'));
  const allPassages = existsSync(resolve(contentDir, 'narration/passages.yaml'))
    ? passagesSchema.parse(parseYaml(contentDir, 'narration/passages.yaml')).passages.map((passage) => Object.freeze(passage)) : [];
  unique(allPassages.map((passage) => passage.id), 'Narration passages');
  // A pack with untranslatable texts must have every one a passage names. A pack with none at all (no file) plays
  // without the passages that hold one.
  const hasTruths = existsSync(resolve(contentDir, `${pack}/lore/truths.yaml`));
  const truthList = hasTruths ? truthsSchema.parse(parseYaml(contentDir, `${pack}/lore/truths.yaml`)).truths : [];
  unique(truthList.map((truth) => truth.id), 'Untranslatable texts');
  const truths = new Map(truthList.map((truth) => [truth.id, Object.freeze(truth)]));
  if (hasTruths) {
    for (const { id, text } of allPassages) {
      for (const truthId of truthIds(text)) if (!truths.has(truthId)) throw new Error(`Narration ${id} names the untranslatable text ${truthId}, which the ${language.name} pack does not have`);
    }
  }
  const passages = Object.freeze(hasTruths ? allPassages : allPassages.filter((passage) => truthIds(passage.text).length === 0));
  const knowledge = existsSync(resolve(contentDir, 'world/knowledge.yaml')) ? Object.freeze(knowledgeSchema.parse(parseYaml(contentDir, 'world/knowledge.yaml'))) : null;
  const followers = existsSync(resolve(contentDir, 'world/void.yaml')) ? Object.freeze(voidSchema.parse(parseYaml(contentDir, 'world/void.yaml'))) : null; // round 243
  // Round 245: the follower of the boids (content/world/boids.yaml, optional): the figure and his two meetings.
  const boidwatcher = existsSync(resolve(contentDir, 'world/boids.yaml')) ? Object.freeze(voidSchema.parse(parseYaml(contentDir, 'world/boids.yaml'))) : null;
  const { begin_label: beginLabel, ...onboardingText } = onboardingSchema.parse(parseYaml(contentDir, 'narration/onboarding.yaml'));
  const onboarding = Object.freeze({ ...onboardingText, notes: Object.freeze(onboardingText.notes), beginLabel });

  // Round 006: every vocabulary file of the pack is merged; each entry keeps its own file's version.
  const vocabularyFiles = yamlFiles(contentDir, `${pack}/vocabulary`)
    .map((file) => vocabularySchema.parse(parseYaml(contentDir, file)));
  const vocabulary = Object.freeze({
    version: vocabularyFiles.map((file) => file.version).sort().join('+'),
    references: vocabularyFiles.flatMap((file) => file.references),
    entries: vocabularyFiles.flatMap((file) => file.entries),
  });
  const fileById = new Map(vocabularyFiles.flatMap((file) => file.entries.map((entry) => [entry.id, file])));
  const versionById = new Map([...fileById].map(([id, file]) => [id, file.version]));
  unique(vocabulary.entries.map((entry) => entry.id), 'Vocabulary');
  unique(vocabulary.references.map((reference) => reference.id), 'Vocabulary references');

  const vocabularyById = new Map(vocabulary.entries.map((entry) => [entry.id, Object.freeze(entry)]));
  const referenceIds = new Set(vocabulary.references.map((reference) => reference.id));

  for (const entry of vocabulary.entries) {
    if (!entry.surface_variants.some((form) => form.toLowerCase() === entry.target.toLowerCase())) {
      throw new Error(`Vocabulary ${entry.id} must include its canonical ${language.name} form in surface_variants`);
    }
    for (const referenceId of entry.reference_ids) {
      if (!referenceIds.has(referenceId)) throw new Error(`Vocabulary ${entry.id} references unknown source ${referenceId}`);
    }
  }

  const encounters = new Map();
  for (const file of yamlFiles(contentDir, `${pack}/encounters`)) {
    const encounter = encounterSchema.parse(parseYaml(contentDir, file));
    if (encounters.has(encounter.id)) throw new Error(`Encounter id ${encounter.id} is declared twice`);
    const character = characterSchema.parse(parseYaml(contentDir, encounter.character));
    for (const truthId of truthIds(encounter.revelation?.text ?? '')) {
      if (hasTruths && !truths.has(truthId)) throw new Error(`Encounter ${encounter.id}'s revelation names the untranslatable text ${truthId}, which the ${language.name} pack does not have`);
    }
    if (character.world && knowledge && !knowledge.regions[character.world.region]) throw new Error(`Character ${character.id} names the unknown region ${character.world.region}`);
    validateObjectives(encounter, vocabularyById, referenceIds);
    // Round 009: narration is matched only against the vocabulary files this encounter's objectives draw on (whole
    // files), so one encounter's words never appear as chips or Spellbook entries in another's lines.
    const ambientIds = encounter.ambient_vocabulary_ids ?? [];
    validateAmbientVocabulary(encounter, ambientIds, vocabularyById);
    const files = new Set(encounter.objectives.flatMap((objective) => objective.target_vocabulary_ids.map((id) => fileById.get(id))));
    const ambientEntries = Object.freeze(ambientIds.map((id) => vocabularyById.get(id)));
    // Round 019: ambient entries join one by one, not their whole file.
    const fileEntries = vocabularyFiles.filter((file) => files.has(file)).flatMap((file) => file.entries);
    const narrationEntries = Object.freeze([...fileEntries, ...ambientEntries.filter((entry) => !fileEntries.includes(entry))]);
    // Round 253: a road-only encounter's scene is its `place` (it has no location to name it).
    const scene = encounter.road_only ? { scene: Object.freeze({ name: encounter.place }) } : {};
    encounters.set(encounter.id, Object.freeze({ encounter, character, narrationEntries, ambientEntries, ...scene }));
  }
  validatePartyConversations(encounters);
  unique([...encounters.values()].flatMap(({ encounter: e }) => (e.containment_file ? [e.containment_file.designation] : [])), 'Containment file designations');
  // Round 111: annex ids are unique, and each glossary word occurs in its text (as for fragments).
  const annexes = [...encounters.values()].flatMap(({ encounter: e }) => (e.containment_file?.annex ? [e.containment_file.annex] : []));
  unique(annexes.map((annex) => annex.id), 'Containment file annexes');
  for (const annex of annexes) {
    const text = foldWords(annex.text);
    for (const { word } of annex.glossary) {
      if (!text.includes(foldWords(word))) throw new Error(`Annex ${annex.id} glosses "${word}", which is not in its text`);
    }
  }
  const defaultDefinition = encounters.get(defaultEncounterId);
  if (!defaultDefinition) throw new Error(`content/${pack}/language.yaml names unknown default_encounter ${defaultEncounterId}`);
  if (defaultDefinition.encounter.party_of) throw new Error(`content/${pack}/language.yaml default_encounter ${defaultEncounterId} is a party conversation`);
  const { encounter, character } = defaultDefinition;

  const world = loadWorld(contentDir, encounters);
  const dungeons = loadDungeons(contentDir, encounters, code);
  let curriculum; // round 144: see the getter below
  const fragments = loadFragments(contentDir, pack, encounters);
  const inscriptions = loadInscriptions(contentDir, pack, world);
  return Object.freeze({
    language, styleGuide, knowledge, followers, boidwatcher, truths, passages, passagesById: new Map(passages.map((passage) => [passage.id, passage])), onboarding, vocabulary, vocabularyById, world, dungeons, encounters, fragments,
    inscriptions, inscriptionsByLocation: new Map(inscriptions.map((inscription) => [inscription.location, inscription])),
    // Round 144: the curriculum of Journathan Returns (content/curriculum/ and the pack's curriculum/), with its own
    // vocabulary, kept apart from the pack's above. Null in a pack that has none. Read on first use: its vocabulary
    // is some hundreds of entries whose patterns take about a second to make, which a process that never sets foot
    // on the road (most of the tests) need not spend. server.js reads it at start, so a content error stops the
    // server there, as every other content error does.
    get curriculum() {
      if (curriculum === undefined) curriculum = loadCurriculum({ contentDir, language, swapping });
      return curriculum;
    },
    defaultEncounterId,
    source, // 2026-12-07: the player's own language ({ code, name, tag })
    followerLines: followerLines ? Object.freeze(followerLines) : null, // round 255
    // The default encounter, for callers that know only one (the web client's start, verify:cli).
    encounter, character,
    entryVersion: (id) => versionById.get(id),
  });
}

// Round 114: the dungeons, shared by every pack. Each site's encounter must be a location encounter in every pack (a
// dungeon file is shared, so a site missing from one pack would break that language's run). Round 119: the map's
// references must hold (start, goal, paths and seals name sites). That every site can be reached is shown by a walk
// through the real file in server/test/web-client.test.js.
function packEncounterKinds(contentDir, code) {
  const kinds = new Map();
  for (const file of yamlFiles(contentDir, `languages/${code}/encounters`)) {
    const value = parseYaml(contentDir, file);
    if (value && typeof value.id === 'string') kinds.set(value.id, value.party_of ? 'party' : 'location');
  }
  return kinds;
}

function loadDungeons(contentDir, encounters, code) {
  const relativeDir = 'world/dungeons';
  if (!existsSync(resolve(contentDir, relativeDir))) return new Map();
  const otherPacks = availableLanguages(contentDir).filter((other) => other !== code)
    .map((other) => [other, packEncounterKinds(contentDir, other)]);
  const dungeons = new Map();
  for (const file of yamlFiles(contentDir, relativeDir)) {
    const dungeon = dungeonSchema.parse(parseYaml(contentDir, file));
    if (`${relativeDir}/${dungeon.id}.yaml` !== file) throw new Error(`content/${file} must declare id ${file.slice(relativeDir.length + 1, -5)}`);
    if (!DUNGEON_LEVELS.includes(dungeon.level)) throw new Error(`Dungeon ${dungeon.id} names unknown level ${dungeon.level}. Known: ${DUNGEON_LEVELS.join(', ')}`);
    unique(dungeon.sites.map((site) => site.encounter), `Dungeon ${dungeon.id} sites`);
    unique(dungeon.sites.map((site) => site.id), `Dungeon ${dungeon.id} site ids`);
    const ids = new Set(dungeon.sites.map((site) => site.id));
    for (const key of ['start', 'goal']) if (!ids.has(dungeon[key])) throw new Error(`Dungeon ${dungeon.id} names unknown ${key} site ${dungeon[key]}`);
    for (const site of dungeon.sites) {
      const definition = encounters.get(site.encounter);
      if (!definition) throw new Error(`Dungeon ${dungeon.id} names unknown encounter ${site.encounter}`);
      if (definition.encounter.party_of) throw new Error(`Dungeon ${dungeon.id} site ${site.encounter} is a party conversation, not a location encounter`);
      for (const [other, kinds] of otherPacks) {
        if (!kinds.has(site.encounter)) throw new Error(`Dungeon ${dungeon.id} site ${site.encounter} is missing from the ${other} pack`);
        if (kinds.get(site.encounter) !== 'location') throw new Error(`Dungeon ${dungeon.id} site ${site.encounter} is a party conversation in the ${other} pack`);
      }
      for (const required of site.requires ?? []) {
        if (!ids.has(required) || required === site.id) throw new Error(`Dungeon ${dungeon.id} site ${site.id} requires ${required}, which is not another site`);
      }
    }
    for (const { between: [a, b] } of dungeon.paths) {
      if (!ids.has(a) || !ids.has(b) || a === b) throw new Error(`Dungeon ${dungeon.id} has a path between ${a} and ${b}, which are not two sites`);
    }
    unique(dungeon.paths.map(({ between }) => [...between].sort().join(' and ')), `Dungeon ${dungeon.id} paths`);
    dungeons.set(dungeon.id, deepFreeze(dungeon));
  }
  return dungeons;
}

function deepFreeze(value) {
  if (value && typeof value === 'object') { for (const item of Object.values(value)) deepFreeze(item); Object.freeze(value); }
  return value;
}

// Round 030: a fragment is found once its `found_after` location encounter is complete. Each glossary word must
// occur in the text (apostrophes split words, so "albero" is found in "all'albero").
export const foldWords = (text) => ` ${String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/gu, 'oe').replace(/æ/gu, 'ae').replace(/ß/gu, 'ss')
  .replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim()} `;
function loadFragments(contentDir, pack, encounters) {
  const relativePath = `${pack}/lore/fragments.yaml`;
  if (!existsSync(resolve(contentDir, relativePath))) return Object.freeze([]);
  const { fragments } = fragmentsSchema.parse(parseYaml(contentDir, relativePath));
  unique(fragments.map((fragment) => fragment.id), 'Lore fragments');
  for (const fragment of fragments) {
    const home = encounters.get(fragment.found_after);
    if (!home) throw new Error(`Lore fragment ${fragment.id} names unknown encounter ${fragment.found_after}`);
    if (home.encounter.party_of) throw new Error(`Lore fragment ${fragment.id} must follow a location encounter, not ${fragment.found_after}`);
    if (fragment.after_conversations !== undefined
      && ![...encounters.values()].some(({ encounter }) => encounter.party_of === fragment.found_after)) {
      throw new Error(`Lore fragment ${fragment.id} counts conversations, but ${fragment.found_after} has no party conversation`);
    }
    const text = foldWords(fragment.text);
    for (const { word } of fragment.glossary) {
      if (!text.includes(foldWords(word))) throw new Error(`Lore fragment ${fragment.id} glosses "${word}", which is not in its text`);
    }
  }
  return Object.freeze(fragments.map((fragment) => Object.freeze({ ...fragment, glossary: Object.freeze(fragment.glossary.map((g) => Object.freeze({ ...g }))) })));
}

// Round 082: one inscription at most per world location, found by visiting it. Each glossary word occurs in the text.
function loadInscriptions(contentDir, pack, world) {
  const relativePath = `${pack}/lore/inscriptions.yaml`;
  if (!existsSync(resolve(contentDir, relativePath))) return Object.freeze([]);
  const { inscriptions } = inscriptionsSchema.parse(parseYaml(contentDir, relativePath));
  unique(inscriptions.map((inscription) => inscription.id), 'Inscriptions');
  const places = new Set();
  for (const inscription of inscriptions) {
    if (!world.locationsById.has(inscription.location)) throw new Error(`Inscription ${inscription.id} names unknown location ${inscription.location}`);
    if (places.has(inscription.location)) throw new Error(`Inscription ${inscription.id}: ${inscription.location} already has an inscription`);
    places.add(inscription.location);
    const text = foldWords(inscription.text);
    for (const { word } of inscription.glossary) {
      if (!text.includes(foldWords(word))) throw new Error(`Inscription ${inscription.id} glosses "${word}", which is not in its text`);
    }
  }
  return Object.freeze(inscriptions.map((inscription) => Object.freeze({ ...inscription, glossary: Object.freeze(inscription.glossary.map((g) => Object.freeze({ ...g }))) })));
}

// Round 022: a party conversation continues a saveable character's location encounter, with the same character file.
function validatePartyConversations(encounters) {
  const homes = new Set();
  for (const { encounter, character } of encounters.values()) {
    if (!encounter.party_of) continue;
    // Round 047: one first tier per home (no after_conversations) and distinct thresholds for the deeper ones.
    const key = `${encounter.party_of}:${encounter.after_conversations ?? 0}`;
    if (homes.has(key)) {
      throw new Error(encounter.after_conversations === undefined
        ? `Encounter ${encounter.party_of} has more than one party conversation without after_conversations`
        : `Encounter ${encounter.party_of} has more than one party conversation at after_conversations ${encounter.after_conversations}`);
    }
    homes.add(key);
    const home = encounters.get(encounter.party_of);
    if (!home) throw new Error(`Party conversation ${encounter.id} names unknown encounter ${encounter.party_of}`);
    if (home.encounter.party_of) throw new Error(`Party conversation ${encounter.id} must name a location encounter, not ${encounter.party_of}`);
    if (home.encounter.character !== encounter.character) {
      throw new Error(`Party conversation ${encounter.id} must use the character of ${encounter.party_of} (${home.encounter.character})`);
    }
    if (character.saveable !== true) throw new Error(`Party conversation ${encounter.id} needs a saveable character; ${character.name} is not`);
  }
  for (const key of homes) {
    const [homeId, tier] = key.split(':');
    if (tier !== '0' && !homes.has(`${homeId}:0`)) throw new Error(`Encounter ${homeId} has a deeper party conversation but no first one`);
  }
}

function yamlFiles(contentDir, relativeDir) {
  return readdirSync(resolve(contentDir, relativeDir)).filter((name) => name.endsWith('.yaml')).sort()
    .map((name) => `${relativeDir}/${name}`);
}

function validateAmbientVocabulary(encounter, ambientIds, vocabularyById) {
  unique(ambientIds, `Encounter ${encounter.id} ambient vocabulary`);
  const targets = new Set(encounter.objectives.flatMap((objective) => objective.target_vocabulary_ids));
  const fold = (form) => normalizeAnswer(form, { stripAccents: true });
  const targetForms = [...targets].flatMap((id) => vocabularyById.get(id)?.surface_variants ?? []).map(fold);
  for (const id of ambientIds) {
    if (!vocabularyById.has(id)) throw new Error(`Encounter ${encounter.id} names unknown ambient vocabulary ${id}`);
    if (targets.has(id)) throw new Error(`Encounter ${encounter.id} ambient vocabulary ${id} is an objective target`);
    // No ambient form may be, or contain as a whole word, a form of an objective target (it would give it away).
    for (const form of vocabularyById.get(id).surface_variants.map(fold)) {
      const words = ` ${form} `;
      const clash = targetForms.find((target) => words.includes(` ${target} `) || ` ${target} `.includes(words));
      if (clash) throw new Error(`Encounter ${encounter.id} ambient vocabulary ${id} overlaps the objective target form "${clash}"`);
    }
  }
}

function validateObjectives(encounter, vocabularyById, referenceIds) {
  unique(encounter.objectives.map((objective) => objective.id), `Encounter ${encounter.id} objectives`);
  const objectiveIds = new Set(encounter.objectives.map((objective) => objective.id));
  encounter.objectives.forEach((objective, index) => {
    for (const id of objective.target_vocabulary_ids) {
      if (!vocabularyById.has(id)) throw new Error(`Objective ${objective.id} references unknown vocabulary ${id}`);
    }
    for (const group of objective.required_target_groups) {
      for (const id of group) {
        if (!objective.target_vocabulary_ids.includes(id)) {
          throw new Error(`Objective ${objective.id} required target ${id} is not an assessment target`);
        }
      }
    }
    for (const id of objective.assessment_reference_ids) {
      if (!referenceIds.has(id)) throw new Error(`Objective ${objective.id} references unknown source ${id}`);
    }
    const expectedNext = encounter.objectives[index + 1]?.id ?? null;
    if (objective.next_objective !== expectedNext || (objective.next_objective && !objectiveIds.has(objective.next_objective))) {
      throw new Error(`Objective ${objective.id} must point to the next ordered objective (${expectedNext ?? 'none'})`);
    }
  });
}

// The world is shared by every language pack: locations in content/world/locations/, paths in connections.yaml.
export function loadWorld(contentDir, encounters) {
  const locationsDir = resolve(contentDir, 'world', 'locations');
  const locations = readdirSync(locationsDir)
    .filter((name) => name.endsWith('.yaml'))
    .sort()
    .map((name) => {
      const location = locationSchema.parse(parseYaml(contentDir, `world/locations/${name}`));
      if (`${location.id}.yaml` !== name) throw new Error(`content/world/locations/${name} must declare id ${name.slice(0, -5)}`);
      return Object.freeze(location);
    });
  const connections = connectionsSchema.parse(parseYaml(contentDir, 'world/connections.yaml'));
  const byId = new Map(locations.map((location) => [location.id, location]));
  if (!byId.has(connections.start)) throw new Error(`World start ${connections.start} is not a known location`);

  const neighbours = new Map(locations.map((location) => [location.id, new Set()]));
  for (const [a, b] of connections.paths) {
    for (const id of [a, b]) if (!byId.has(id)) throw new Error(`World path ${a}–${b} names unknown location ${id}`);
    if (a === b) throw new Error(`World path ${a}–${b} joins a location to itself`);
    neighbours.get(a).add(b);
    neighbours.get(b).add(a);
  }
  const reached = new Set([connections.start]);
  const queue = [connections.start];
  while (queue.length) for (const next of neighbours.get(queue.shift())) if (!reached.has(next)) { reached.add(next); queue.push(next); }
  const unreachable = locations.filter((location) => !reached.has(location.id)).map((location) => location.id);
  if (unreachable.length) throw new Error(`World locations unreachable from ${connections.start}: ${unreachable.join(', ')}`);

  // Each encounter sits at exactly one place: the location it names, which names it back.
  for (const location of locations.filter((candidate) => candidate.encounter !== null)) {
    const definition = encounters.get(location.encounter);
    if (!definition) throw new Error(`Location ${location.id} names unknown encounter ${location.encounter}`);
    if (definition.encounter.location !== location.id) {
      throw new Error(`Location ${location.id} names encounter ${location.encounter}, which is set at ${definition.encounter.location}`);
    }
  }
  for (const { encounter } of encounters.values()) {
    if (encounter.party_of || encounter.road_only) continue; // round 022: party conversations are not on the map; round 253: nor the road's own
    if (byId.get(encounter.location)?.encounter !== encounter.id) {
      throw new Error(`Encounter ${encounter.id} must be held by its location ${encounter.location}`);
    }
  }

  for (const location of locations) {
    const required = location.requires_completed;
    if (new Set(required).size !== required.length) throw new Error(`Location ${location.id} lists an encounter twice in requires_completed`);
    for (const id of required) {
      if (!encounters.has(id)) throw new Error(`Location ${location.id} requires unknown encounter ${id}`);
      if (encounters.get(id).encounter.party_of) throw new Error(`Location ${location.id} requires party conversation ${id}, which never completes on the map`);
      if (id === location.encounter) throw new Error(`Location ${location.id} requires its own encounter ${id}`);
    }
  }

  return Object.freeze({
    start: connections.start,
    locations,
    locationsById: byId,
    paths: connections.paths.map(([a, b]) => Object.freeze([a, b])),
    neighbours: new Map([...neighbours].map(([id, set]) => [id, Object.freeze([...set].sort())])),
  });
}

// Narrow compatibility helpers for scripts which used the Phase 1 loader.
export function loadCharacter() { return loadGameContent().character; }
export function loadEncounter() { return loadGameContent().encounter; }
export function loadStyleGuide() { return loadGameContent().styleGuide; }
