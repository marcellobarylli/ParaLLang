import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const promptRoot = resolve(import.meta.dirname, '..', '..', '..', 'prompts');
const templateCache = new Map();

export function loadTemplate(relativePath) {
  if (!templateCache.has(relativePath)) templateCache.set(relativePath, readFileSync(resolve(promptRoot, relativePath), 'utf8'));
  return templateCache.get(relativePath);
}

// Round 223: a pack written in Latin letters only (Japanese in rōmaji, Chinese in pinyin) says so in its `writing`;
// the rule goes after LANGUAGE RULES and into the grader's prompt. A pack without one leaves the prompts unchanged.
export function writingRule(language) {
  return language?.writing ? `\n- WRITING: ${language.writing}` : '';
}

// 2026-12-07 (the owner): `{{source}}` in a prompt (and in the style guide) is the player's own language, the one the
// narration, translations and feedback are written in: English unless the game is played from another
// (source-language.js). It is filled last, in the built messages, so it can sit inside any text a template carries.
export function sourceName(language) {
  return language?.source?.name ?? 'English';
}
function withSource(messages, language) {
  const name = sourceName(language);
  return messages.map((message) => (typeof message.content === 'string' && message.content.includes('{{source}}')
    ? { ...message, content: message.content.replaceAll('{{source}}', name) } : message));
}

export function fillTemplate(template, variables) {
  return template.replace(/\{\{([\w.]+)\}\}/g, (placeholder, path) => {
    const value = path.split('.').reduce((current, key) => current?.[key], variables);
    return value === undefined ? placeholder : String(value);
  });
}

// Round 010: the grading rubric also lists each target's authored surface forms (plurals, spellings), which the
// grader must find in the answer; the narration prompt keeps the canonical form only.
function targetData(objectives, vocabularyById, { forms = false } = {}) {
  return objectives.map((objective) => ({
    id: objective.id,
    intent: objective.intent,
    reference_meaning: objective.reference_meaning,
    targets: objective.target_vocabulary_ids.map((id) => {
      const entry = vocabularyById.get(id);
      return { id, target: entry.target, ...(forms ? { forms: entry.surface_variants } : {}), meanings: entry.accepted_translations };
    }),
    required_target_groups: objective.required_target_groups,
    grammar_constraints: objective.grammar_constraints,
    accepted_examples: objective.accepted_examples,
    negative_examples: objective.negative_examples,
  }));
}

// Round 177: the conversation rules for a CEFR level, after the playtest of 2026-11-24
// (docs/playtests/2026-11-24-conversations): one question a line, about the player and never about the character's own
// work, at every level; at A1 short lines kept to the conversation's words; from A2 a conversation about the player.
export const CONVERSATION_LEVELS = Object.freeze(['A1', 'A2', 'B1']);
export function conversationLevel(level) {
  const band = String(level ?? '').trim().toUpperCase().slice(0, 2);
  return CONVERSATION_LEVELS.includes(band) ? band : band.startsWith('B') || band.startsWith('C') ? 'B1' : 'A1';
}
// The owner (2026-12-05): `humour` is the style guide's humour line for the level ({ a1, other }), the Absurdist one
// unless the switch is off (styleOf below); filled in before the rest of the template.
export const ABSURD_HUMOUR = Object.freeze({
  a1: "- The dialogue stays simple, and it is still funny: most lines carry one short absurd touch of {{enemy.name}}'s own (their odd trade, a certainty, what they are wrong about) in plain words, as a statement.",
  other: 'This is where the absurd humour lives.',
});
export function conversationRules(level, variables, humour = ABSURD_HUMOUR) {
  const band = conversationLevel(level);
  const line = band === 'A1' ? humour.a1 : humour.other;
  const rules = [loadTemplate(`system/conversation_${band.toLowerCase()}.txt`), loadTemplate('system/conversation_shared.txt')]
    .map((text) => fillTemplate(text.replace('{{style.humour}}', () => line), variables).trimEnd()).join('\n');
  return { level: band, rules };
}

// The owner (2026-12-05): the player's switches (server/src/style.js) applied to the style guide. Absurdist (the
// default for a request without the switches) is the guide as it was; plain takes the guide's `plain` opening, tone,
// rules and humour, and adds its note to the quirks. Minimalist replaces the narrator's block and the narrative's
// language rules with the guide's `minimalist` ones: the narration is not shown, and the dialogue carries the scene.
export const ABSURD_OPENING = 'You narrate ParaLLang with dry, absurdist wit.';
export function styleOf(styleGuide, style = null) {
  const plain = style?.absurdist === false && styleGuide.plain ? styleGuide.plain : null;
  const minimalist = style?.minimalist === true && styleGuide.minimalist ? styleGuide.minimalist : null;
  return {
    opening: plain?.opening ?? styleGuide.opening ?? ABSURD_OPENING,
    tone: plain?.tone ?? styleGuide.tone,
    narratorVoice: styleGuide.narrator_voice,
    rules: plain?.rules ?? styleGuide.rules,
    humour: plain?.humour ?? styleGuide.humour ?? ABSURD_HUMOUR,
    quirksNote: plain?.quirks ?? null,
    plain: Boolean(plain),
    narrator: minimalist ? null : styleGuide.narrator ?? null,
    minimalist,
  };
}

// Round 019: an encounter's ambient vocabulary, as one extra line after the learning data; empty when it has none, so
// prompts without it stay byte-identical (Gerald's golden prompts).
function ambientLine(language, entries) {
  if (!entries.length) return '';
  const words = entries.map((entry) => ({
    target: entry.target, meanings: entry.accepted_translations, ...(entry.note ? { usage: entry.note } : {}),
  }));
  return `\nFREE VOCABULARY (authored ${language.name} you may use in any line, including the greeting; it is not the answer to any objective, and every rule above about open objectives still applies): ${JSON.stringify(words)}`;
}

export function buildNarrationMessages({
  language,
  character,
  styleGuide,
  locationName,
  objectives,
  vocabularyById,
  conversationHistory = [],
  // Round 254: the narratives of the conversation so far, so that the narrator does not repeat them. Listed in the
  // turn data of a reply (not the greeting); without them the turn data is byte for byte as before.
  earlierNarration = [],
  playerInput = null,
  targetRatio,
  decision = null,
  ambientEntries = [],
  // Round 144: a conversation of Journathan Returns names its own place and, for a lesson, carries a note that its
  // words are new. An authored encounter passes neither, and its prompts are unchanged.
  placeName = 'The Crumbling Market',
  teachingNote = null,
  // Round 146: on the road, the time of day and the weather ("It is dusk and a light rain is falling.").
  weather = null,
  // Round 246: on the road, where a conversation in a village or a town is, and that its character is at home there
  // (road/encounters.js `settingOf`). Without it the turn data is byte for byte as before.
  setting = null,
  // Round 148: true when the player chose a share that makes the lines wholly target language. The dialogue's rules
  // are then the full ones; otherwise they are the mixed ones, byte for byte as before.
  full = false,
  // Round 153: light mode's turn. The one reply reads the player's answer and answers it (encounter/light_turn.txt);
  // there is no decision to express. `objectives` are the ones still open before the answer.
  // Round 154: `light` is { turn, min, max, ending }: where this turn stands in the exchange and whether it may end.
  light = null,
  // Round 155: what the character knows of the world it lives in ({ global, region, noticed }), as one block after the
  // character's line (system/world.txt). Without it the prompt is byte for byte as before.
  world = null,
  // Round 177: the learner's CEFR level ('A1', 'A2', 'B1'), which picks the conversation rules (system/conversation_*.txt).
  // A conversation without one (the authored encounters of the market) is spoken at A1.
  level = 'A1',
  // Round 197: true for a reply after the conversation is complete (keep chatting), where the world shows.
  postscript = false,
  // Round 255: a conversation that goes on from an earlier one (the follower of the void's, under the ground):
  // { lines: [{ speaker, line, translation? }] }, said a moment before. Its opening carries on instead of greeting,
  // and every turn has the lines. Without it the prompt is byte for byte as before.
  continuation = null,
  // Round 258: true for the greeting of a run's first conversation on the road (road/encounters.js `opening`): it is
  // said plainly, without the wit or the character's quirks (encounter/first_greeting.txt). Only the greeting; the
  // replies after it are in character as before. Without it the prompt is byte for byte as before.
  opening = false,
  // The owner (2026-12-05): the player's Minimalist and Absurdist switches ({ minimalist, absurdist }, server/src/style.js).
  // Without them (null) the prompt is byte for byte as before.
  style = null,
  // 2026-12-05 (the owner): the encounter as a sword duel: what this exchange did ({ exchange, foe, player, ending },
  // encounter/duel.txt). Without it the prompt is byte for byte as before.
  duel = null,
}) {
  const voice = styleOf(styleGuide, style);
  const conversation = conversationRules(level, { enemy: { name: character.name }, language: { name: language.name } }, voice.humour);
  const dialogueRules = fillTemplate(loadTemplate(full ? 'system/dialogue_full.txt' : 'system/dialogue_mixed.txt'), {
    language: { name: language.name, targetRatio: Math.round(targetRatio * 100), wordsPer20: Math.round(targetRatio * 20) },
  }).trimEnd();
  // Round 243: a world that names its own template (`world.template`: the follower of the void's, system/void.txt)
  // is told with it; any other with system/world.txt, as before.
  const worldBlock = world ? fillTemplate(loadTemplate(world.template ?? 'system/world.txt'), { enemy: { name: character.name }, world }).trimEnd() : '';
  const system = fillTemplate(loadTemplate('system/base.txt'), {
    worldBlock,
    conversation,
    enemy: { name: character.name, species: character.species, tone: character.personality.tone, quirks: ((voice.plain && character.personality.plain_quirks) || character.personality.quirks).join('; ') + (voice.quirksNote ? `. ${voice.quirksNote}` : '') },
    style: {
      opening: voice.opening,
      tone: voice.tone, narratorVoice: voice.narratorVoice, rules: voice.rules.map((rule) => `- ${rule}`).join('\n'),
      // Round 156 (issue #6): the narrator's own rules and what it knows and never says; nothing for a style guide without them.
      narrator: voice.minimalist
        ? `\n\n${voice.minimalist.narrator}`
        : voice.narrator
        ? `\n\nTHE NARRATOR (the \`narrative\` field):\n${voice.narrator.rules.map((rule) => `- ${rule}`).join('\n')}\nWHAT THE NARRATOR KNOWS AND NEVER SAYS: ${voice.narrator.knows}.`
        : '',
    },
    language: {
      name: language.name,
      // The owner (2026-12-05): the narrative's language rules (system/narrative_language.txt), or minimalist's.
      narrativeRules: fillTemplate(voice.minimalist ? voice.minimalist.language : loadTemplate('system/narrative_language.txt'), {
        language: { name: language.name, narrativeRatio: Math.round(narrativeRatio(targetRatio) * 100), narrativePer20: Math.max(1, Math.round(narrativeRatio(targetRatio) * 20)) },
      }).trimEnd(),
      writingRule: writingRule(language),
      targetRatio: Math.round(targetRatio * 100),
      // Round 026 (backlog E1): a worked example beside the percentage, from the same ratio, so the two agree.
      wordsPer20: Math.round(targetRatio * 20),
      // Round 130: the narration's own share of target-language words, half the line's and at most 30%.
      narrativeRatio: Math.round(narrativeRatio(targetRatio) * 100),
      narrativePer20: Math.max(1, Math.round(narrativeRatio(targetRatio) * 20)), // round 254: the narration is about 20 words
      dialogueRules,
      learningData: JSON.stringify(targetData(objectives, vocabularyById)),
      ambientVocabulary: ambientLine(language, ambientEntries),
    },
  });
  const turnData = playerInput === null
    ? { task: 'greeting', scene: `The player approaches ${character.name} at ${locationName} in ${placeName}.${weather ? ` ${weather}` : ''}${setting ? ` ${setting}` : ''}`, ...(teachingNote ? { teaching_note: teachingNote } : {}) }
    : light
      ? { task: 'light_turn', exchange: light, player_answer: playerInput, open_objectives: objectives.map(({ id, intent, reference_meaning }) => ({ id, intent, reference_meaning })), ...(weather ? { weather } : {}), ...(setting ? { setting } : {}), ...(teachingNote ? { teaching_note: teachingNote } : {}) }
      : { task: 'react_to_player', player_answer: playerInput, authoritative_decision: decision, ...(weather ? { weather } : {}), ...(setting ? { setting } : {}), ...(teachingNote ? { teaching_note: teachingNote } : {}) };
  if (continuation && playerInput === null) {
    turnData.task = 'continuation';
    turnData.scene = `${character.name} and the player are at ${locationName} in ${placeName}.`;
  }
  if (continuation) turnData.earlier_conversation = continuation.lines;
  if (playerInput !== null && earlierNarration.length) turnData.earlier_narration = earlierNarration;
  // 2026-12-06 (the owner): a follower of the void's duel (`duel.void`): a black cloud for a sword, and no harm done.
  if (duel && playerInput !== null) turnData.duel = fillTemplate(loadTemplate(duel.void ? 'encounter/duel_void.txt' : 'encounter/duel.txt'), { enemy: { name: character.name }, language: { name: language.name }, ...duel }).trim();
  // Round 197: the world shows after the conversation is complete, in the replies of "keep chatting"
  // (encounter/world_postscript.txt); the conversation itself is about the player. Replaces round 189's world moment.
  if (postscript && playerInput !== null) turnData.world_postscript = fillTemplate(loadTemplate('encounter/world_postscript.txt'), { enemy: { name: character.name } }).trim();
  const turnTemplate = playerInput === null ? (continuation ? 'encounter/continuation.txt' : opening ? 'encounter/first_greeting.txt' : 'encounter/greeting.txt') : light ? 'encounter/light_turn.txt' : 'encounter/dialogue_turn.txt';

  return withSource([
    { role: 'system', content: system },
    ...conversationHistory,
    { role: 'user', content: fillTemplate(loadTemplate(turnTemplate), {
      language, enemy: { name: character.name }, location: { name: locationName }, turnData: JSON.stringify(turnData),
    }) },
  ], language);
}

// Round 051 (backlog H1): in an ordered encounter only the leading run of passes closes. With more than one ordered
// objective the grader is told so; otherwise the prompt is byte-identical to before (critique 1.5).
function orderLine(language, objectives, ordered) {
  if (!ordered || objectives.length < 2) return '';
  return `\n- ORDER: these objectives count only in the order given. An objective after one that does not pass stays open whatever its verdict: its feedback must not call it a success or say it will count later; say in {{source}} that the player must say it again once the earlier objective is met. Treat it as not passed for every rule above, in \`feedback\` and \`overall_feedback\`: never write an expression in ${language.name} that would satisfy it.`;
}

// Round 129: in beginner mode an objective the learner tried also counts, so only one neither passed nor tried holds
// the later ones back.
function beginnerOrderLine(objectives, ordered) {
  if (!ordered || objectives.length < 2) return '';
  return '\n- ORDER: these objectives are met in the order given. Mark each on its own. An objective after one that is neither passed nor attempted will be asked for again later: say so kindly in its feedback.';
}

// Round 130: the share of target-language words in the narration, from the share of the character's line.
export const NARRATIVE_SHARE = Object.freeze({ ofLine: 0.5, max: 0.3 });
export function narrativeRatio(targetRatio) {
  return Math.min(NARRATIVE_SHARE.max, Math.max(0, Number(targetRatio) || 0) * NARRATIVE_SHARE.ofLine);
}

// Round 242: `gate` marks a gate of the curriculum (the legacy dungeons' tests): always strict, with a heart lost for
// a real mistake and none for a small slip. Its grader answers in the beginner's schema.
export function buildGradingMessages({ language, objectives, vocabularyById, conversationContext, playerInput, ordered = false, beginner = false, gate = false, duel = false }) {
  const rubric = targetData(objectives, vocabularyById, { forms: true });
  // 2026-12-05 (the owner): the duel's judge: objectives met by meaning, the parry and the question (language/grading_duel.txt).
  const system = duel
    ? fillTemplate(loadTemplate('language/grading_duel.txt'), { language: { ...language, writingRule: writingRule(language) }, rubric: JSON.stringify(rubric) })
    : gate
    ? fillTemplate(loadTemplate('language/grading_gate.txt'), { language: { ...language, writingRule: writingRule(language) }, rubric: JSON.stringify(rubric), order: beginnerOrderLine(objectives, ordered) })
    : beginner
    ? fillTemplate(loadTemplate('language/grading_beginner.txt'), { language: { ...language, writingRule: writingRule(language) }, rubric: JSON.stringify(rubric), order: beginnerOrderLine(objectives, ordered) })
    : fillTemplate(loadTemplate('language/grading.txt'), { language: { ...language, writingRule: writingRule(language) }, rubric: JSON.stringify(rubric), order: orderLine(language, objectives, ordered) });
  return withSource([
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify({ conversation_context: conversationContext, player_answer: playerInput }) },
  ], language);
}

// Round 053 (backlog A10): one passing line of atmosphere for the current location, in English, from its static
// description and state. No learning data: the line teaches nothing and must hold no pack vocabulary.
// Round 068 (backlog A10b): `detail` is the kind of detail for this line (atmosphereDetail); old callers get a sound.
export function buildAtmosphereMessages({ language, styleGuide, location, state, partyNames, detail = 'a sound' }) {
  const system = fillTemplate(loadTemplate('world/atmosphere.txt'), {
    language,
    style: { tone: styleGuide.tone, narratorVoice: styleGuide.narrator_voice },
    location: { name: location.name, description: location.description.trim() },
    state,
    party: partyNames.length ? partyNames.join(', ') : 'nobody; the player walks alone',
    detail,
  });
  return withSource([
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify({ task: 'location_atmosphere', location_id: location.id }) },
  ], language);
}
