// Round 144: who stands at a site of Journathan Returns. There are no assets and no authored cast: a character is
// drawn from what the conversation is about. Its trade comes from the roles of the curriculum unit (content, so a
// unit about ordering is met by waiters and landladies), its name from the pack's names.yaml (2026-12-05, nameFor)
// and the rest (temperament, habits, looks, voice) from the pools below, in the style guide's voice: trades, guilds and paperwork taken seriously, the absurd treated as
// ordinary. Pure: the same seed, site, step and unit give the same character on every call.
//
// The owner asked for placeholders, "no assets needed, just descriptions": the sheet's `appearance` is the
// description, and the web client shows it in words beside a plain standing figure.

import { hash } from './terrain.js';

const FIRST = ['Barnaby', 'Ottoline', 'Mungo', 'Perpetua', 'Ignatius', 'Dorcas', 'Septimus', 'Eudora', 'Aloysius', 'Winifred', 'Horatio', 'Prudence', 'Cuthbert', 'Mafalda', 'Leopold', 'Hepzibah', 'Ambrose', 'Clementina', 'Tobias', 'Griselda', 'Erasmus', 'Philippa', 'Bartholomew', 'Sidonie', 'Fergus', 'Ludmilla', 'Osbert', 'Tabitha', 'Wilfred', 'Araminta', 'Gideon', 'Bettina', 'Thaddeus', 'Marigold', 'Lazlo', 'Henrietta', 'Wilhelmina', 'Euphemia', 'Lancelot', 'Ebenezer', 'Cordelia', 'Fitzroy', 'Jedediah', 'Lavinia', 'Montague', 'Ottilie', 'Peregrine', 'Rosamund', 'Silas', 'Theodora', 'Valentine', 'Zachariah', 'Beatrix', 'Cornelius', 'Drusilla', 'Ferdinand', 'Gwendolen'];
const LAST = ['Thrupp', 'Crumb', 'Wattle', 'Pennyfeather', 'Gristle', 'Tuffet', 'Quillfeather', 'Nettlebed', 'Marrow', 'Sprocket', 'Dimwiddy', 'Hobbleton', 'Fennel', 'Stoat', 'Underhedge', 'Bracket', 'Tallow', 'Mudlark', 'Pocket', 'Windlestraw', 'Clodpole', 'Garnish', 'Inkpen', 'Ladle', 'Thimble', 'Scuttle', 'Parsnip', 'Lintel', 'Oddfellow', 'Brisket', 'Wimple', 'Cobbett', 'Furrow', 'Saltmarsh', 'Hinge', 'Larder', 'Blotting', 'Cobblestone', 'Draper', 'Elderberry', 'Fiddlewick', 'Gumboot', 'Hatchment', 'Inkwell', 'Jumble', 'Kettleby', 'Lampwick', 'Muddle', 'Nutmeg', 'Oddsock', 'Puddingstone', 'Quibble', 'Rummage', 'Saltcellar', 'Vestry', 'Whitlow', 'Yarrow', 'Bobbin'];
const TONES = [
  'weary and exact, like a clerk at the end of a very long form',
  'cheerfully mistaken about nearly everything and generous with it',
  'pompous in a small way, as if promoted once, long ago, and never over it',
  'kindly and vague, with the air of someone who has put the point down somewhere',
  'brisk and practical, and faintly offended by anything that is not',
  'gloomy with great relish, a connoisseur of things going wrong',
  'literal-minded to a degree that has got them into trouble with poets',
  'conspiratorial, as though every remark were a secret they should not really be telling',
  'grandly formal, in a manner that the surroundings do nothing to support',
  'placid beyond reason, having decided some years ago to stop being surprised',
  'eager and slightly breathless, like someone who has waited all day for a customer',
  'suspicious on principle, though never of the right thing',
];
// Round 177: a quirk shows now and then; the playtest found quirks worded "at every opportunity" in every line.
const QUIRKS = [
  'Keeps a ledger of everything said to them, and once in a while checks an entry for accuracy',
  'Refers to the guild rulebook for matters the rulebook was never meant to cover',
  'Treats the weather as a personal acquaintance who has let them down',
  'Has a rubber stamp and is waiting for the one occasion that deserves it',
  'Measures distances in sandwiches, since that is what a walk costs',
  'Believes the road moves at night and has evidence, which is at home',
  'Is saving up for a hat, and the fund comes up once, at the least suitable moment',
  'Counts the people who pass and is disappointed when the total is even',
  'Explains a thing by comparing it with something far more complicated',
  'Has a cousin who did it better, whatever it is',
  'Considers the horizon to be badly managed and has written to someone about it',
  'Addresses their own equipment by name and apologises to it when things go wrong',
  'Has been told to smile more by the guild and is doing so, under protest',
  'Collects the last words of conversations and is one short of the set',
  'Regards silence as a form of paperwork that has not been filled in',
  'Offers a small biscuit as a mark of official approval and takes it back if things go badly',
  'Keeps strictly to opening hours that nobody else has ever seen written down',
  'Is certain they have met the player before and is polite about being wrong',
  'Thinks in lists, and once in a conversation cannot help numbering the points out loud',
  'Has a great respect for queues and forms one even when alone',
  'Is training a successor who has not turned up yet, and once leaves a pause for them',
  'Distrusts anything that was not in the original instructions, which are lost',
  'Narrates their own tidy habits as though dictating a manual',
  'Holds that everything was better before the last reorganisation, of which there have been nine',
];
const BUILDS = ['A tall, folded person', 'A small, square figure', 'A round and unhurried shape', 'A thin, anxious presence', 'A broad figure built like a cupboard', 'A stooped and careful soul', 'Someone of no particular height, which they regard as a professional asset', 'A long-limbed figure who has clearly been assembled in a hurry'];
const GARB = ['in a coat with more pockets than the law requires', 'under a hat that has seen service', 'in an apron stiff with official starch', 'wrapped in a scarf of regulation length', 'in boots that disagree with each other', 'wearing a waistcoat the colour of old tea', 'in a uniform that belongs to a different job', 'in a cloak patched with pieces of other cloaks'];
const PROPS = ['holding a clipboard like a shield', 'beside a folding table and a sign that is nearly spelled right', 'with a lantern that is lit in broad daylight, to be safe', 'leaning on a staff with notches cut for every complaint', 'carrying a bag that clinks in an administrative way', 'next to a small bell marked RING FOR ATTENTION and a larger one marked DO NOT', 'sitting on a trunk they will not discuss', 'guarding a teapot with their life'];
const FAREWELLS = [
  'stamps something, possibly you, and waves you on.',
  'declares the matter settled and returns to work with visible relief.',
  'makes a careful note, underlines it twice and steps out of your way.',
  'nods the nod of a professional whose day has, against expectation, gone well.',
  'shakes your hand for exactly the regulation time and points you up the road.',
  'announces that this will go in the report, and that the report will be favourable.',
  'hands you an invisible receipt and seems hurt when you do not check it.',
  'looks at the sky, then at you, and allows that things could be worse.',
];
// The owner (2026-12-05): with Absurdist off, ordinary farewells, and ordinary people for a review and a gate.
const PLAIN_FAREWELLS = ['smiles and waves you on.', 'says goodbye and goes back to work.', 'shakes your hand and wishes you a good journey.', 'nods, pleased, and points you up the road.'];
export const PLAIN_REVIEW_ROLES = [
  { title: 'Old Acquaintance', premise: 'met you earlier on the road, is resting by a bench, and is glad to talk again', prop: 'bench' },
  { title: 'Teacher', premise: 'is walking home from school, has stopped at the signpost, and likes to practise with learners', prop: 'signpost' },
  { title: 'Traveller', premise: 'is going the same way, warming up by a small fire, and passes the time talking', prop: 'fire' },
];
export const PLAIN_CHECKPOINT_ROLES = [
  { title: 'Examiner', premise: 'holds a short spoken test at a little table by the road for travellers who want to go on', prop: 'table' },
  { title: 'Gatekeeper', premise: 'keeps the gate in the fence across the road and lets through those who can hold a conversation', prop: 'fence' },
  { title: 'Guide', premise: 'waits at the signpost to take travellers on to the next part of the road once they have shown what they can say', prop: 'signpost' },
];
export const REVIEW_ROLES = [
  { title: 'Wandering Examiner', premise: 'asks travellers for things they already know, for the plain pleasure of being told them again' },
  { title: 'Rememberer', premise: 'is paid to remember things on behalf of other people and has mislaid a few of yours' },
  { title: 'Collector of Second Tellings', premise: 'holds that nothing is properly said until it has been said twice, some days apart' },
  { title: 'Inspector of Loose Ends', premise: 'follows the road behind people and tidies up whatever they learned and left lying about' },
  { title: 'Ferryman of the Short Way Back', premise: 'takes passengers a little way into last week and expects conversation for the fare' },
];
export const CHECKPOINT_ROLES = [
  { title: 'Gatekeeper of the Next Bit', premise: 'guards the part of the road that comes after this part, and takes the job at its word' },
  { title: 'Guild Assessor, Roads and Tongues', premise: 'fills in a form with a very sharp pencil from what travellers let slip in conversation, and would never be so crude as to read the questions out' },
  { title: 'Toll Collector of Proven Sentences', premise: 'charges travellers a toll for the road ahead, in coins or in things said correctly, and no change is given' },
  { title: 'Warden of the Milestone', premise: 'will not let the milestone be passed by anyone who cannot explain how they got this far' },
];

const PLACE_ADJECTIVES = ['Patient', 'Second', 'Reluctant', 'Windy', 'Lower', 'Upper', 'Crooked', 'Sensible', 'Lesser', 'Greater', 'Mislaid', 'Honest', 'Borrowed', 'Nearly', 'Quiet', 'Further', 'Hither', 'Leftover', 'Unlikely', 'Punctual',
  'Modest', 'Thoughtful', 'Sideways', 'Provisional', 'Tidy', 'Stubborn', 'Polite', 'Overdue', 'Middling', 'Dependable', 'Absent', 'Earnest', 'Third', 'Outer', 'Hopeful', 'Damp', 'Respectable', 'Forgotten', 'Occasional', 'Considerable'];
const PLACE_NOUNS = {
  shore: ['Landing', 'Strand', 'Jetty', 'Shallows', 'Reedbed', 'Ford', 'Mudflat', 'Slipway', 'Sandbar', 'Cove'],
  meadow: ['Meadow', 'Crossroads', 'Common', 'Stile', 'Pasture', 'Milestone', 'Green', 'Paddock', 'Hayfield', 'Signpost'],
  forest: ['Clearing', 'Copse', 'Hollow', 'Glade', 'Thicket', 'Stump', 'Spinney', 'Dell', 'Coppice', 'Windfall'],
  highland: ['Ridge', 'Shoulder', 'Cairn', 'Saddle', 'Outcrop', 'Ledge', 'Scree', 'Bluff', 'Tor', 'Knoll'],
  snow: ['Pass', 'Drift', 'Summit Hut', 'Col', 'Snowfield', 'Cornice', 'Shelter', 'Icefall'],
  water: ['Landing'],
};
// About two sites in five carry a qualifier, so that two sites near each other seldom share a name.
const PLACE_QUALIFIERS = ['by the Old Stone', 'under the Hill', 'of the Two Opinions', 'beyond the Hedge', 'on the Wrong Side', 'of the Last Inspection', 'past the Bend', 'by Appointment', 'of No Fixed Purpose', 'before the Rain', 'at the Usual Place', 'of the Seventh Draft', 'near Enough', 'behind the Times', 'of the Short Straw'];

// A stream of hashed numbers for one subject: draw(k) is in [0, 1) and differs for every k.
function drawer(seed, a, b) { return (k) => hash(a * 131 + k * 17, b * 137 - k * 29, seed + 500 + k); }
// Round 196: the ranges of a road character's voice, on the browser's speech scales (pitch 0 to 2, rate 1 is normal).
// Round 222 (the owner): no character speaks faster than normal, to keep the game's calm; the rate is 0.8 to 1 (it
// was 0.82 to 1.22).
export const VOICE_SPACE = Object.freeze({ pitch: Object.freeze([0.55, 1.65]), rate: Object.freeze([0.8, 1]) });
const pickFrom = (list, value) => list[Math.min(list.length - 1, Math.floor(value * list.length))];

/**
 * The name of a site: "The Patient Meadow". Fixed by the seed and the site. Round 246: a crossing of a village or a
 * town is named by its streets and its settlement: "Pudding Lane at Tallow Row, Nether Wattle".
 */
export function placeName(seed, node) {
  if (node.town) return `${node.town.place}, ${node.town.name}`;
  const draw = drawer(seed, node.i, node.j);
  const qualifier = draw(3) < 0.4 ? ` ${pickFrom(PLACE_QUALIFIERS, draw(4))}` : '';
  return `The ${pickFrom(PLACE_ADJECTIVES, draw(1))} ${pickFrom(PLACE_NOUNS[node.cover] ?? PLACE_NOUNS.meadow, draw(2))}${qualifier}`;
}

/**
 * The character of an activity at a site, as a character sheet (content-loader.js's characterSchema).
 *
 *   seed, node   the road's seed and the site ({ i, j })
 *   step         how many conversations the learner has finished: the same site holds someone new on a later pass
 *   role         { title, premise }: a role of the unit, a review role or a checkpoint role
 *   ratio        the stage's share of target language
 *   focus        { vocabulary, grammar }: what the conversation is about, for the sheet
 */
/**
 * The owner (2026-12-05): a character's name, simpler than round 144's: a first name of the language (the pack's
 * names.yaml, `first`) and, for the second, what the conversation is about (`of[unitId]`): "Giacomo di Salve" talks
 * about hello and goodbye. In the Absurdist and the plain manner alike. Without the pack's names, round 144's.
 */
export function nameFor(draw, names = null, unitId = null) {
  return drawName(draw, names, unitId).name;
}
// The name and, where the pack's names say it, the character's sex (2026-12-05: `female` or `male`, about one in two
// each), which the voice reading its lines follows (speech.js, the hosted voice). Without the pack's names, null.
export function drawName(draw, names = null, unitId = null) {
  const of = names && unitId ? names.of?.[unitId] : null;
  if (of && names.female?.length && names.male?.length) {
    const gender = draw(15) < 0.5 ? 'female' : 'male';
    return { name: `${pickFrom(names[gender], draw(1))} ${of}`, gender };
  }
  return { name: `${pickFrom(FIRST, draw(1))} ${pickFrom(LAST, draw(2))}`, gender: null };
}

// `beside` (2026-12-05): the site's prop as the model is told it (road/props.js), in place of a drawn one.
export function characterFor({ seed, node, step, role, ratio, focus, names = null, unitId = null, plain = false, beside = null }) {
  const draw = drawer(seed + step * 7919, node.i, node.j);
  const { name, gender } = drawName(draw, names, unitId);
  const quirkA = pickFrom(QUIRKS, draw(3));
  let quirkB = pickFrom(QUIRKS, draw(4));
  if (quirkB === quirkA) quirkB = QUIRKS[(QUIRKS.indexOf(quirkA) + 7) % QUIRKS.length];
  const premise = role.premise.charAt(0).toUpperCase() + role.premise.slice(1);
  // 2026-12-05: with Absurdist off (`plain`) the description is the role alone, without the drawn build, garb and prop.
  const appearance = plain ? `${name.split(' ')[0]}, ${/^[aeiou]/i.test(role.title) ? 'an' : 'a'} ${role.title.toLowerCase()}, ${role.premise}.`
    : `${pickFrom(BUILDS, draw(5))} ${pickFrom(GARB, draw(6))}, ${beside ? `beside ${beside}` : pickFrom(PROPS, draw(7))}. ${name.split(' ')[0]} is a ${role.title} and ${role.premise}.`;
  const kinds = ['female', 'male', 'creature', 'funny'];
  return {
    id: `road_${node.i}_${node.j}_${step}`,
    name,
    species: role.title,
    // The owner (2026-12-05): with Absurdist off only the role's premise is told; the two drawn quirks (distances in
    // sandwiches, a road that moves at night) are the Pratchett manner's (prompt-builder.js styleOf).
    personality: { tone: pickFrom(TONES, draw(8)), quirks: [premise, quirkA, quirkB], plain_quirks: [premise], humour_style: 'In the manner of the style guide: the narrator dry and fond, the character entirely in earnest' },
    appearance,
    combat_style: 'earnest conversation',
    difficulty: 1,
    language_profile: { base_target_ratio: ratio, vocabulary_focus: [focus.vocabulary], grammar_focus: [focus.grammar] },
    defeat_condition: { type: 'comprehension_and_response', description: focus.vocabulary },
    saveable: false,
    // Round 196: a point in the space of voices, each axis drawn on its own: `pick` is which of the device's voices of
    // the language (speech.js takes them in name order), with the pitch and the rate wide enough to be heard apart
    // and now and then to be funny. `kind` is what a client without `pick` falls back on.
    // 2026-12-05: a named woman or man has that kind and `gender`, which picks the hosted voice of the same sex.
    voice: { kind: gender ?? pickFrom(kinds, draw(9)), ...(gender ? { gender } : {}), pick: Math.round(draw(14) * 1000) / 1000, pitch: Math.round((VOICE_SPACE.pitch[0] + (VOICE_SPACE.pitch[1] - VOICE_SPACE.pitch[0]) * draw(10)) * 100) / 100, rate: Math.round((VOICE_SPACE.rate[0] + (VOICE_SPACE.rate[1] - VOICE_SPACE.rate[0]) * draw(11)) * 100) / 100 },
    farewell: `${name.split(' ')[0]} ${pickFrom(plain ? PLAIN_FAREWELLS : FAREWELLS, draw(12))}`,
    // A colour for the placeholder figure, as a hue in [0, 1).
    hue: Math.round(draw(13) * 100) / 100,
  };
}

/** A role by a hashed draw: `index` picks among the list so neighbouring sites differ. */
export function roleFor(seed, node, step, roles) {
  return pickFrom(roles, hash(node.i * 53 + step, node.j * 59 - step, seed + 601));
}

/**
 * Round 255: the meeting of a follower of the void. The stitching from A2 to B1 (`descent`) has the meeting marked
 * `descent` in void.yaml, whatever its pull's number; every other pull takes the others in order by its number, the
 * last for any pull beyond them. So a jump or a reset that makes A2 to B1 the first pull still meets the descent's.
 */
export function meetingFor(followers, { pull, descent = false, finale = false }) {
  const lead = followers.meetings.find((meeting) => meeting.descent);
  if (descent && lead) return lead;
  // Round 256: the B2 test's pull has the meeting marked `finale`, and no other pull has it.
  const last = followers.meetings.find((meeting) => meeting.finale);
  if (finale && last) return last;
  const others = followers.meetings.filter((meeting) => !meeting.descent && !meeting.finale);
  return others[Math.min(others.length, Math.max(1, pull)) - 1];
}

/**
 * Round 243: the follower of the void who comes up out of the ground after pull number `pull` (1 for the first), as a
 * character sheet. `followers` is content/world/void.yaml: the meeting of that pull, or the last one for a later
 * pull. There is no draw: a meeting is authored, and the same for every learner.
 */
export function followerFor({ followers, pull, descent = false, finale = false, part = null, node, step, ratio, focus }) {
  const meeting = meetingFor(followers, { pull, descent, finale });
  return {
    id: `road_void_${pull}${descent ? '_descent' : ''}${finale ? '_finale' : ''}_${node.i}_${node.j}_${step}`,
    name: meeting.name,
    species: meeting.role,
    personality: { tone: meeting.tone, quirks: [...meeting.quirks], humour_style: 'In the manner of the style guide: the narrator dry and sparing, the character calm, literal and entirely in earnest' },
    appearance: followers.figure,
    combat_style: 'calm conversation',
    difficulty: 1,
    language_profile: { base_target_ratio: ratio, vocabulary_focus: [focus.vocabulary], grammar_focus: [focus.grammar] },
    defeat_condition: { type: 'comprehension_and_response', description: focus.vocabulary },
    saveable: false,
    // Low and slow, the same at every meeting.
    voice: { kind: 'creature', pick: 0.5, pitch: VOICE_SPACE.pitch[0], rate: VOICE_SPACE.rate[0] },
    farewell: (part === 'hollow' ? meeting.hollow?.farewell : part === 'road' ? meeting.road?.farewell : null) ?? meeting.farewell, // round 255: below, its own; round 256: on the road at the end
    hue: 0,
    meeting,
  };
}

/**
 * Round 245: the follower of the boids (content/world/boids.yaml), a birdwatcher of the road's boids, at his meeting
 * `meeting` (1, then 2 ten hops later), as a character sheet. Authored, as the followers of the void are; his voice is
 * a man's, a little high and quick with excitement at the first meeting, lower and slower at the second.
 */
export function boidwatcherFor({ boidwatcher, meeting: number, node, step, ratio, focus }) {
  const meeting = boidwatcher.meetings[Math.min(boidwatcher.meetings.length, Math.max(1, number)) - 1];
  const sad = number >= 2;
  return {
    id: `road_boids_${number}_${node.i}_${node.j}_${step}`,
    name: meeting.name,
    species: meeting.role,
    personality: { tone: meeting.tone, quirks: [...meeting.quirks], humour_style: 'In the manner of the style guide: the narrator dry and sparing, the character a birdwatcher entirely in earnest about boids' },
    appearance: boidwatcher.figure,
    combat_style: 'hushed conversation, binoculars raised',
    difficulty: 1,
    language_profile: { base_target_ratio: ratio, vocabulary_focus: [focus.vocabulary], grammar_focus: [focus.grammar] },
    defeat_condition: { type: 'comprehension_and_response', description: focus.vocabulary },
    saveable: false,
    voice: { kind: 'male', gender: 'male', pick: 0.31, pitch: sad ? 0.9 : 1.2, rate: sad ? VOICE_SPACE.rate[0] : VOICE_SPACE.rate[1] },
    farewell: meeting.farewell,
    hue: 0.12, // khaki, for anything that draws him as a stand-in
    meeting,
  };
}
