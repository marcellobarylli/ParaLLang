// Round 144: a conversation of Journathan Returns as the encounter engine plays it. An activity of the pacing
// (pacing.js: a lesson, a review, a repair or a checkpoint) and the character of the site (characters.js) are made
// into a definition of the same shape as an authored encounter's ({ encounter, character, narrationEntries,
// ambientEntries }), so starting, grading, hints, hearts, the Spellbook and spaced review all work unchanged.
// Pure: the same road, site, step and activity give the same definition, so one that a restart forgot is built again.

import { worldFor } from '../content-loader.js';
import { BIOMES, hash } from './terrain.js';
import { isAbsurdist } from '../style.js';
import { CHECKPOINT_ROLES, PLAIN_CHECKPOINT_ROLES, PLAIN_REVIEW_ROLES, REVIEW_ROLES, boidwatcherFor, characterFor, followerFor, placeName, roleFor } from './characters.js';
import { PACING, endsLevel } from './pacing.js';
import { PROPS, propFor, propSetting } from './props.js';

export { endsLevel };

export const ROAD_PLACE = Object.freeze({ id: 'the_long_way', name: 'Journathan Returns' });
// Round 255: where the conversation under the ground is, as the narrator is told it.
export const HOLLOW_SCENE = Object.freeze({ name: 'a crack in one of the great trees', place: 'the cave under the world' });
// Round 256: where the game's final conversation is held, after the B2 test: a broken piece of the road in the dark.
export const FINALE_SCENE = Object.freeze({ name: 'what is left of the road', place: 'the dark under where the journey began' });

const fill = (text, name) => String(text).replaceAll('{name}', name);

// Round 160 (issue #8): the legacy dungeons as nodes of the road. A unit of the curriculum ends at its gate, and the
// gate stands in one of the old dungeons: the site of the road where a gate is offered is a dungeon's node, and
// walking to it enters the dungeon. Which dungeon follows from the curriculum alone: the unit's place in it, taken
// round LEGACY_ORDER (the first unit's gate is Ta Prohm; since 2026-12-05 it takes the look of the biome it stands in). Nothing is drawn at random.
export const LEGACY_ORDER = Object.freeze(['ta_prohm', 'the_kiln', 'micromort_mountain']);
// Round 218: the gate that ends a level of the curriculum (A1 to A2, A2 to B1: the change that pulls the land, round
// 213) stands in Angkor Wat, whatever the turn of LEGACY_ORDER would give. The other gates go round LEGACY_ORDER as
// before, so none of them moves; Angkor Wat is in no turn.
export const LEVEL_GATE = 'angkor_wat';
// Round 251: endsLevel lives in pacing.js (the gate that ends a level has its own conversations there too).
const turnOf = (dungeons) => [...LEGACY_ORDER.filter((id) => dungeons?.has(id)), ...[...(dungeons?.keys() ?? [])].filter((id) => !LEGACY_ORDER.includes(id) && id !== LEVEL_GATE)];
const placed = (dungeon, site) => Object.freeze({ id: dungeon.id, name: dungeon.name, level: dungeon.level, site: Object.freeze({ id: site.id, name: site.name }) });
/** The dungeon a unit's gate stands in ({ id, name, level, site: { id, name } }, the site being its start), or null. */
export function legacyDungeonFor(dungeons, curriculum, unitId) {
  const known = turnOf(dungeons);
  const index = curriculum.units.findIndex((unit) => unit.id === unitId);
  if (!known.length || index < 0) return null;
  const dungeon = endsLevel(curriculum, index) && dungeons.has(LEVEL_GATE) ? dungeons.get(LEVEL_GATE) : dungeons.get(known[index % known.length]);
  const site = dungeon.sites.find((candidate) => candidate.id === dungeon.start) ?? dungeon.sites[0];
  return placed(dungeon, site);
}

/**
 * Round 185: the dungeon a gate of streamlined mode stands in, at the site of its `part`-th conversation (the start
 * first, then the dungeon's other sites in order), in the same shape as legacyDungeonFor's. The gates go round
 * LEGACY_ORDER as the units' gates do: the first gate (after units 1 to 3) is Ta Prohm's.
 * Round 251: Angkor Wat's file lists its five sites in the order of its route, so the level gate's five
 * conversations walk it from outside the moat to the Bakan's west door.
 */
export function legacyGateFor(dungeons, curriculum, gateId, part = 0) {
  const known = turnOf(dungeons);
  const index = curriculum.units.findIndex((unit) => unit.id === gateId);
  if (!known.length || index < 0) return null;
  const dungeon = endsLevel(curriculum, index) && dungeons.has(LEVEL_GATE) ? dungeons.get(LEVEL_GATE) : dungeons.get(known[Math.floor(index / PACING.gateEvery) % known.length]);
  const start = dungeon.sites.find((candidate) => candidate.id === dungeon.start) ?? dungeon.sites[0];
  const order = [start, ...dungeon.sites.filter((candidate) => candidate !== start)];
  const site = order[part % order.length];
  return placed(dungeon, site);
}

/**
 * Round 155 (issue #3): what the character of a site knows of the world. The road's region has two pools of things
 * noticed: ordinary people at the A levels, people who have seen more from B1 on. The draw is fixed by the seed, the
 * site and the step, like the character itself.
 */
export function roadWorld(knowledge, languageCode, { seed, node, step, cefr }) {
  const pools = knowledge?.regions[ROAD_PLACE.id]?.noticed;
  if (!pools) return null;
  const pool = /^A/i.test(cefr) ? pools.plain : pools.knowing;
  const noticed = pool[Math.min(pool.length - 1, Math.floor(hash(node.i * 71 + step * 3, node.j * 73 - step, seed + 909) * pool.length))];
  return worldFor(knowledge, languageCode, ROAD_PLACE.id, noticed);
}

/** The objectives an activity asks for, as the curriculum compiled them (with `{name}` still in their texts). */
export function objectivesOf(curriculum, activity) {
  if (activity.kind === 'lesson' || activity.kind === 'repair') return curriculum.lessonsById.get(activity.lessonId)?.lesson.objectives ?? [];
  return (activity.picks ?? []).map(([lessonId, objectiveId]) => curriculum.lessonsById.get(lessonId)?.lesson.objectives.find((objective) => objective.id === objectiveId)).filter(Boolean);
}

// The unit an activity belongs to: its own, or (a review) the unit the learner is in.
function unitOf(curriculum, activity, currentUnitId) {
  const byLesson = activity.lessonId ? curriculum.lessonsById.get(activity.lessonId)?.unit : null;
  return byLesson ?? curriculum.units.find((unit) => unit.id === (activity.unitId ?? currentUnitId)) ?? curriculum.units.at(-1);
}

// Round 251: a conversation of a level's gate asks over a run of units: their titles, joined.
const partTitle = (curriculum, activity, unit) => (activity.partUnitIds?.length
  ? activity.partUnitIds.map((id) => curriculum.units.find((candidate) => candidate.id === id)?.title).filter(Boolean).join(', ')
  : unit.title);

/**
 * Round 243: what the follower of the void of a `void` activity knows, as the narrator's prompt takes it
 * (prompts/system/void.txt): the people's beliefs, what this one knows, what it lets fall and what it keeps back.
 */
export function voidWorld(knowledge, followers, meeting, { part = null, closing = null } = {}) {
  // The owner: each meeting reveals a bit more. What the earlier meetings let fall is given as already said, so this
  // one builds on it; a meeting that is met again (a pull beyond the last) has all the others before it. Round 255: a
  // meeting's sayings under the ground count as said too, and under the ground its own surface sayings are earlier.
  const before = followers.meetings.slice(0, Math.max(0, followers.meetings.indexOf(meeting)));
  const said = (other) => [...other.says, ...(other.hollow?.says ?? []), ...(other.road?.says ?? [])].join(' ');
  const hollow = part === 'hollow' && meeting.hollow ? meeting.hollow : null;
  // Round 256: the game's final conversation, on what is left of the road (the finale's second part).
  const end = part === 'road' && meeting.road ? meeting.road : null;
  const below = hollow ?? end;
  const told = [...before.map((other) => `${other.name} said: ${said(other)}`), ...(below ? [`${meeting.name} itself, above ground a little earlier, said: ${meeting.says.join(' ')}`] : [])];
  const earlier = told.length
    ? told.join(' ')
    : 'Nothing. This is the first of them the foreigner has met, and it gives little away.';
  const name = meeting.name;
  // Round 255: where the conversation is (prompts/system/void.txt), and how the descent's two conversations end: the
  // game adds the follower's last words (the pack's `follower_lines`), so the model leads up to them and no goodbye.
  const arrival = end
    ? `${name} came up out of a black hole in the ground where the player stood and talked with them. Then, instead of going down, it rose into the air, and the player rose with it, high over the land. Side by side they flew back over the whole of the player's journey, over the dark it has left, to the place of the player's very first conversation, and went down there together, for a long time, through the dark. They have come down on a broken piece of the road, the first stretch of it the player ever walked, hanging in the dark with nothing under it. ${name} stands on it, facing the player.`
    : hollow
    ? `${name} came up out of a black hole in the ground where the player stood, talked with them, and then led them down it: down a long dark shaft and down the inside of one of the great trees under the world. They are halfway down the tree now, in its dark, at a tall crack in the trunk. ${name} stands in the crack, a black shape against the pale blue light of the cave beyond.`
    : `A little after the land sank, a black hole opened in the ground where the player stands, and ${name} came up out of it.`;
  const sight = end
    ? `the black that takes no light, the cap like a mushroom's, the white points that are the only thing telling it from the dark; the broken road under their feet with nothing beneath it, its broken ends, the tangled, broken roots floating round it, and the spores drifting past`
    : hollow
    ? `the black that takes no light, the cap like a mushroom's, the few white points, the stillness; the dark inside the tree, the crack, the pale blue haze of the cave beyond with its trees past counting and the roots along its roof, the spores drifting down, and the writing that covers everything down here`
    : 'the black that takes no light, the cap like a mushroom\'s, the few white points, the stillness, the hole it came out of and the sunken ground';
  // `closing` is the pack's own line ({ native, translation }): its register (informal, in most packs) is kept all through.
  const quoted = (words) => (closing ? `"${closing.native}" ("${words}")` : `"${words}"`);
  const register = closing ? ` ${name} speaks to the player all through this conversation in the same register as those words (as they address the player: familiar or formal).` : '';
  const last = (words, never) => `\n- HOW THIS CONVERSATION ENDS (this replaces the conversation rules' goodbye): in the reply that ends it, ${name} does not say goodbye and asks nothing. ${name} reacts to what the player said, then makes one short remark that leads towards ${never}. The game adds ${name}'s last words after that line: ${quoted(words)}. Never write them, nor anything that says the same.${register}`;
  const ending = meeting.finale
    ? (end ? last('Rest now. The road does nothing, and yet nothing is left undone.', 'resting, or the road, as the last thing said in the game') : last('Follow me.', 'going somewhere together, without saying where or how'))
    : !meeting.descent ? ''
      : hollow ? last('Do you wish to continue the stitching? Well, either way, you have no choice.', 'what the player will do next')
        : last('Follow me.', 'going below, without saying where');
  return Object.freeze({
    earlier,
    template: 'system/void.txt',
    global: knowledge?.global ?? 'The people of the road believe the roads were built long ago and that the place under the ground is hell.',
    figure: followers.figure,
    region: (below ?? meeting).knows,
    noticed: (below ?? meeting).says.map((line, index) => `(${index + 1}) ${line}`).join(' '),
    keeps: (below ?? meeting).keeps,
    arrival,
    sight,
    ending,
  });
}

/**
 * Round 246: where a conversation at a crossing of a village or a town is, as the narrator's prompt is told it, or
 * null for a site of the open road. `town` is the site's ({ kind, name, place, feature }: graph.js); `first` the
 * character's first name. It says only what stands there (towns.js lays it out) and that the character is at home.
 */
export function settingOf(town, biome, first, { visitor = false } = {}) {
  if (!town) return null;
  const country = BIOMES[biome]?.name ? ` in the ${BIOMES[biome].name.toLowerCase()}` : '';
  const what = town.kind === 'town'
    ? `${town.name} is a town${country}: stone and timber houses with tiled roofs on a grid of cobbled streets, a market, and a temple of the one faith with stone towers.`
    : `${town.name} is a village${country}: thatched cottages along a few lanes, fields round it, and a small shrine of the one faith.`;
  const here = {
    shrine: ' The village shrine stands at this corner.',
    well: ' The village well stands at this corner.',
    temple: ' The temple stands just off this corner, across its square.',
    market: ' The market stalls are set up at this corner.',
  }[town.feature] ?? '';
  const home = town.kind === 'town' ? 'a town' : 'a village';
  // The follower of the boids (round 245) is a person of the road who is met wherever the learner is: at a crossing
  // he knows where he is standing, but he is not of the place.
  const who = visitor
    ? `${first} does not live here: ${first} is passing through, knows this is ${home} and what stands in it, and speaks as someone standing in its street, not on an empty road.`
    : `${first} lives or works here, knows the streets, the neighbours and their business, and speaks as someone at home in ${home}, not as someone met on an empty road.`;
  return `This conversation takes place in the ${town.kind} of ${town.name}, at the corner where ${town.place.replace(' at ', ' meets ')}. ${what}${here} ${who}`;
}

/**
 * Round 245: what the follower of the boids knows at a meeting, as prompts/system/boids.txt takes it: the follower's
 * fields (voidWorld), told with his own template; at the first meeting nothing was said before.
 */
export function boidWorld(knowledge, boidwatcher, meeting) {
  const world = voidWorld(knowledge, boidwatcher, meeting);
  const first = boidwatcher.meetings.indexOf(meeting) <= 0;
  return Object.freeze({ ...world, template: 'system/boids.txt', earlier: first ? 'Nothing: this is the first time the foreigner has met him.' : world.earlier });
}

/** Round 255: whether a follower's activity is the descent's (its surface conversation, or the one under the ground). */
export const isDescent = (activity) => activity?.kind === 'void' && (activity.descent === true || activity.part === 'hollow');
/** Round 256: whether a follower's activity is the finale's (after the B2 test: its surface conversation, or the final one on the road). */
export const isFinale = (activity) => activity?.kind === 'void' && (activity.finale === true || activity.part === 'road');
/** Round 256: whether a follower leads the player away and is not to be left (the descent's or the finale's). */
export const isLed = (activity) => isDescent(activity) || isFinale(activity);

/** What the map and the site card say of an activity at a site, without building its conversation. */
// `absurdist` (2026-12-05): the Pratchett manner's roles and descriptions; off, ordinary people (the request's style by default).
export function describeActivity({ curriculum, seed, node, step, activity, currentUnitId, dungeons = null, followers = null, boidwatcher = null, absurdist = isAbsurdist() }) {
  const unit = unitOf(curriculum, activity, currentUnitId);
  const stage = curriculum.stages.find((candidate) => candidate.id === unit.stageId);
  // Round 243: after a pull, a follower of the void: an authored figure, not one of the road's drawn characters.
  if (activity.kind === 'void' && followers) {
    const character = followerFor({ followers, pull: activity.pull ?? 1, descent: isDescent(activity), finale: isFinale(activity), part: activity.part ?? null, node, step, ratio: stage.ratio, focus: { vocabulary: unit.title, grammar: unit.grammar } }); // round 255: the descent's own meeting
    return { unit, stage, lesson: null, role: { title: character.species, premise: '' }, title: character.meeting.title, character, dungeon: null };
  }
  // Round 245: the follower of the boids, by chance on the map and once more ten hops after.
  if (activity.kind === 'boids' && boidwatcher) {
    const character = boidwatcherFor({ boidwatcher, meeting: activity.meeting ?? 1, node, step, ratio: stage.ratio, focus: { vocabulary: unit.title, grammar: unit.grammar } });
    return { unit, stage, lesson: null, role: { title: character.species, premise: '' }, title: character.meeting.title, character, dungeon: null };
  }
  const lesson = activity.lessonId ? curriculum.lessonsById.get(activity.lessonId)?.lesson : null;
  const role = activity.kind === 'review' ? roleFor(seed, node, step, absurdist ? REVIEW_ROLES : PLAIN_REVIEW_ROLES)
    : activity.kind === 'checkpoint' || activity.kind === 'gate' ? roleFor(seed, node, step, absurdist ? CHECKPOINT_ROLES : PLAIN_CHECKPOINT_ROLES)
      : roleFor(seed, node, step, absurdist ? unit.roles : (unit.plainRoles ?? unit.roles));
  // Round 185: a gate of streamlined mode is legacyGateFor's dungeon, at the site of its conversation.
  const gateDungeon = activity.kind === 'gate' ? legacyGateFor(dungeons, curriculum, activity.gateId, activity.part) : null;
  const title = activity.kind === 'lesson' ? lesson.title
    : activity.kind === 'gate' ? `The ${activity.level ? `${activity.level} gate` : 'gate'}, ${(activity.part ?? 0) + 1} of ${activity.parts ?? activity.unitIds?.length ?? 1}: ${partTitle(curriculum, activity, unit)}`
    : activity.kind === 'unit' ? unit.title // round 173: streamlined mode, the whole unit at once
    : activity.kind === 'repair' ? `${lesson.title}, again`
      : activity.kind === 'checkpoint' ? `The gate: ${unit.title}` : 'Old words, mixed';
  // Round 160: a unit's gate stands in a legacy dungeon.
  const dungeon = activity.kind === 'checkpoint' ? legacyDungeonFor(dungeons, curriculum, unit.id) : gateDungeon;
  // The owner (2026-12-05): the thing the character stands beside (road/props.js); a gate in a legacy dungeon has the
  // dungeon's own scenery.
  const prop = dungeon ? null : propFor({ seed, node, step, role, unitId: unit.id });
  const character = characterFor({ seed, node, step, role, ratio: stage.ratio, focus: { vocabulary: unit.title, grammar: unit.grammar }, names: curriculum.names ?? null, unitId: unit.id, plain: !absurdist, beside: prop ? PROPS[prop].text : null }); // 2026-12-05: named for the unit
  return { unit, stage, lesson, role, title, character, dungeon, prop };
}

/**
 * The definition of the conversation of `activity` at `node`.
 *
 *   curriculum, language   the pack's curriculum and language
 *   seed, node, step       the road's seed, the site and the number of conversations finished before this one
 *   activity               { kind, lessonId?, unitId?, picks? }
 *   currentUnitId          the unit the learner is in (a review speaks at its stage's share of target language)
 */
export function buildRoadDefinition({ curriculum, language, seed, node, step, activity, currentUnitId, knowledge = null, dungeons = null, followers = null, boidwatcher = null, followerLines = null }) {
  const { unit, stage, lesson, title, character: described, dungeon, prop } = describeActivity({ curriculum, seed, node, step, activity, currentUnitId, dungeons, followers, boidwatcher });
  // Round 243: the follower's meeting is for the prompt (voidWorld), not part of the character's sheet.
  const { meeting = null, ...character } = described;
  // Round 255: the descent's conversations (isDescent): `hollow` the one under the ground; `closing` their last words.
  const hollow = activity.kind === 'void' && activity.part === 'hollow';
  const end = activity.kind === 'void' && activity.part === 'road'; // round 256: the game's final conversation
  const below = hollow || end;
  const closing = isDescent(activity) && meeting?.descent ? followerLines?.[hollow ? 'stitching' : 'follow'] ?? null
    : isFinale(activity) && meeting?.finale ? followerLines?.[end ? 'end' : 'follow'] ?? null : null;
  const first = character.name.split(' ')[0];
  const teaches = activity.kind === 'lesson' || activity.kind === 'repair' || activity.kind === 'unit';
  // 2026-12-06 (the owner): a follower of the void asks nothing of the curriculum: its conversation is lore only.
  const source = activity.kind === 'void' ? [] : objectivesOf(curriculum, activity);
  if (!source.length && activity.kind !== 'void') throw new Error(`The activity ${JSON.stringify(activity)} has no objectives in this curriculum.`);
  const byId = curriculum.vocabulary.byId;
  const objectives = source.map((objective, index) => {
    const forms = objective.target_vocabulary_ids.map((id) => `"${byId.get(id).target}"`).join(', ');
    const ask = fill(objective.ask, first);
    // Round 236: what the ask needs on the table first (the skeleton's setup, else its cue). An objective of a gate, a
    // checkpoint or a review comes without the earlier ones of its lesson, and without this the character asked about
    // nothing ("What number is it?").
    const scene = objective.setup ?? objective.cue;
    const setUp = scene ? ` Before asking for it, ${first} sets up what it needs, in ${first}'s own line or the narration: ${fill(scene, first).replace(/[.!?]+$/, '')}. The question then follows from that, so the player can answer it from what is in front of them.` : '';
    const recall = `${first} gives the player a natural reason to do this: ${ask}.${setUp} The player has met the words for it before. ${first} never says them (in dialogue or narration) before the player has, and does not tell the player what to say.`;
    return {
      id: objective.id,
      prompt: fill(objective.prompt, first),
      intent: teaches
        ? `${first} gives the player a natural reason to do this: ${ask}.${setUp} The words for it (${forms}) are new to the player, so ${first} uses one or two of them in ${first}'s own lines first, as part of what ${first} is saying about ${first}'s own situation, and then leaves room for the player to use them back. Never as an instruction, never as what someone says or should say (no "everyone says X", no "I answer X", no quoted reply), and never in the very line that asks for them.`
        : recall,
      // Round 177: a taught objective whose words the learner had met when the conversation began is asked for as a
      // review's is: the character does not say the words first (learning-service.js, voiced).
      ...(teaches ? { recall_intent: recall } : {}),
      target_vocabulary_ids: objective.target_vocabulary_ids,
      required_target_groups: objective.required_target_groups,
      grammar_constraints: objective.grammar_constraints.map((line) => fill(line, first)),
      accepted_examples: objective.accepted_examples,
      negative_examples: objective.negative_examples,
      reference_meaning: fill(objective.reference_meaning, first),
      hint_limit: PACING.hints[activity.kind],
      next_objective: teaches ? (source[index + 1]?.id ?? null) : null,
      assessment_reference_ids: objective.assessment_reference_ids,
    };
  });
  // The words a line of this conversation may show as chips: a lesson's whole unit, a review's own objectives.
  const chipIds = new Set(teaches
    ? unit.lessons.flatMap((other) => other.objectives.flatMap((objective) => objective.target_vocabulary_ids))
    : objectives.flatMap((objective) => objective.target_vocabulary_ids));
  for (const objective of objectives) for (const id of objective.target_vocabulary_ids) chipIds.add(id);
  // Round 160: a gate in a legacy dungeon is set at that dungeon's first site.
  const place = dungeon ? `${dungeon.site.name}, ${dungeon.name}` : placeName(seed, node);
  // Round 246: a conversation at a crossing of a village or a town is set there, and its character is at home there.
  // A gate is in its dungeon, and a follower of the void has come up from below: neither is of the settlement. The
  // follower of the boids is met in its street as a visitor.
  const town = !dungeon && (!meeting || activity.kind === 'boids') ? (node.town ?? null) : null;
  // The owner (2026-12-05): and the thing the character stands beside, the only made thing at a site of the open road.
  const setting = [settingOf(town, node.biome, first, { visitor: Boolean(meeting) }), meeting || below ? null : propSetting(prop, first, { town })].filter(Boolean).join(' ') || null;
  return Object.freeze({
    encounter: Object.freeze({
      id: `road_${activity.kind}_${activity.lessonId ?? activity.unitId ?? (activity.kind === 'void' ? activity.pull : null) ?? (activity.kind === 'boids' ? activity.meeting : null) ?? 'mixed'}${hollow ? '_hollow' : ''}${end ? '_road' : ''}`, // round 243: a follower's by its pull; round 245: the boidwatcher's by his meeting; round 255: under the ground apart
      character: 'generated',
      location: ROAD_PLACE.id,
      type: 'dialogue',
      initial_prompt_template: below ? 'encounter/continuation.txt' : 'encounter/greeting.txt', // round 255: under the ground, the conversation goes on
      turn_prompt_template: 'encounter/dialogue_turn.txt',
      defeat_condition: { type: 'comprehension_and_response', description: `${title} (${unit.title})` },
      max_turns: 20,
      escalation: { target_ratio_increase_per_turn: PACING.escalation },
      resolved_message: character.farewell,
      objectives,
      ...(teaches ? {} : { objectives_unordered: true }),
    }),
    character,
    narrationEntries: Object.freeze([...chipIds].map((id) => byId.get(id))),
    ambientEntries: Object.freeze([]),
    // What sets a road conversation apart from an authored one (learning-service.js reads these).
    scope: curriculum.vocabulary.entries,
    world: meeting ? (activity.kind === 'boids' ? boidWorld(knowledge, boidwatcher, meeting) : voidWorld(knowledge, followers, meeting, { part: activity.part ?? null, closing })) : roadWorld(knowledge, language.code, { seed, node, step, cefr: stage.cefr }), // round 155; round 243: the follower's
    // Round 255: under the ground there is no weather (no seed) and no village: the crack in the tree.
    scene: below ? Object.freeze({ name: (end ? FINALE_SCENE : HOLLOW_SCENE).name, place: (end ? FINALE_SCENE : HOLLOW_SCENE).place })
      : Object.freeze({ name: dungeon ? dungeon.site.name : town ? town.place : place, place: dungeon ? dungeon.name : town ? `the ${town.kind} of ${town.name}` : ROAD_PLACE.name, seed }), // the seed gives the scene its weather (round 146)
    ...(setting && !below ? { setting } : {}), // round 246
    // Round 255: the descent's two conversations end on the follower's authored last words (the pack's
    // `follower_lines`, added to the reply that ends them), and the one under the ground goes on from the one above.
    ...(closing ? { closingLine: Object.freeze({ ...closing }) } : {}),
    // Round 258: the run's first conversation (no conversation finished before it) greets the player plainly, so the
    // journey does not open on nonsense; the character's humour comes back with its first reply.
    ...(step === 0 && !meeting ? { opening: true } : {}),
    ...(below && activity.handoff?.lines?.length ? { continuation: Object.freeze({ lines: Object.freeze(activity.handoff.lines.map((line) => Object.freeze({ ...line }))) }) } : {}),
    teachingNote: teaches
      ? `This is a first lesson. The player has never seen the ${language.name} words the learning data asks for. Model each of them naturally in ${first}'s own lines before expecting it back, about ${first}'s own situation; for this conversation that replaces the rule against using the words of an answer. Never tell the player what to say, and never put the words in a quoted reply or in what "people say".`
      : null,
    road: Object.freeze({
      kind: activity.kind, title, unitId: unit.id, unitTitle: unit.title, stageId: stage.id, cefr: stage.cefr,
      lessonId: lesson?.id ?? null, place: hollow ? HOLLOW_SCENE.place : end ? FINALE_SCENE.place : place, role: character.species, description: character.appearance,
      ...(dungeon ? { dungeon: { id: dungeon.id, name: dungeon.name } } : {}),
      // Round 255: a follower's pull, and whether this is the descent's conversation and which of its two.
      ...(activity.kind === 'void' ? { pull: activity.pull ?? null, descent: isDescent(activity), finale: isFinale(activity), part: activity.part ?? null } : {}), // `finale`: round 256
    }),
  });
}
