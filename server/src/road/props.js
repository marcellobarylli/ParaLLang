// The owner (2026-12-05): the thing a road character stands beside, chosen here and shown by the client (aesthetic
// src/scene/props.js, by the same id), so that the conversation and the scene agree. An audit of 100 opening
// conversations (docs/playtests/2026-12-05-scene-props/) found characters at tables, shop doors, gates and fires on
// sites that showed none of them. Each site of the road now has one prop: the role's own when it names one (a plain
// role "… | stall"), else one that suits the unit, else one drawn for the site. The model is told that the prop is the
// only made thing there, and that the conversation is out of doors.
import { hash } from './terrain.js';

/** The props, by id: `text` is how the model is told of it. */
export const PROPS = Object.freeze({
  bench: Object.freeze({ text: 'a wooden bench at the side of the way' }),
  table: Object.freeze({ text: 'a small round table with two chairs and two cups on it, set out in the open' }),
  stall: Object.freeze({ text: 'a market stall: a wooden counter under a striped awning, with crates of apples, pears and cabbages' }),
  cart: Object.freeze({ text: 'a wooden handcart with two sacks and a basket of apples in it' }),
  signpost: Object.freeze({ text: 'a wooden signpost with three arms pointing different ways' }),
  lantern: Object.freeze({ text: 'a lamp post with a lantern on it, lit' }),
  fire: Object.freeze({ text: 'a small fire in a ring of stones, with a log beside it' }),
  well: Object.freeze({ text: 'a stone well with a little roof, a windlass and a bucket' }),
  crates: Object.freeze({ text: 'a stack of wooden crates and a barrel' }),
  fence: Object.freeze({ text: 'a stretch of wooden fence with a gate in it' }),
});

// The props that suit a unit's subject, when the role names none.
const BY_UNIT = Object.freeze({
  cafe: ['table'], restaurant: ['table'], shopping: ['stall', 'cart'], numbers: ['stall', 'cart'], likes: ['bench', 'table'],
  family: ['bench'], courtesy: ['cart', 'crates', 'stall'], directions: ['signpost'], places: ['signpost', 'well'],
  travel: ['signpost', 'cart'], weather: ['fence', 'bench'], health: ['bench'], time: ['lantern', 'signpost'],
  routine: ['well', 'cart'], stories: ['fire', 'bench'], used_to: ['bench', 'well'], customs: ['fire', 'table'],
  invitations: ['table', 'bench'], persuading: ['stall'], problems: ['cart', 'signpost'], past_went: ['signpost', 'bench'],
});
const ANY = Object.freeze(['bench', 'signpost', 'fence', 'crates', 'cart', 'lantern', 'well', 'fire']);

/** The prop of a site: the role's own, else one for the unit, else one drawn for the site. */
export function propFor({ seed, node, step, role = null, unitId = null }) {
  if (role?.prop && Object.hasOwn(PROPS, role.prop)) return role.prop;
  const pool = BY_UNIT[unitId] ?? ANY;
  return pool[Math.floor(hash(node.i * 71 + step, node.j * 37 - step, seed + 909) * pool.length) % pool.length];
}

/**
 * What the model is told of the scene, beside the weather: where the conversation is and what is there. `town` is
 * the crossing's when the site is in a village or a town (its houses are then there too; settingOf tells them).
 */
export function propSetting(prop, first, { town = null } = {}) {
  const thing = PROPS[prop]?.text;
  if (!thing) return null;
  // The audit: lists, forms, ledgers and pencils came from the objectives' set-ups, which hand the character a thing to
  // show; the scene shows none, so a set-up is told in words.
  const hands = `${first}'s hands are empty: no list, form, ledger, pencil, book, cup or paper, whatever a set-up below says; a set-up is said, not shown with a thing.`;
  if (town) return `${first} stands beside ${thing}, at the corner, out of doors. ${hands}`;
  return `This conversation takes place out of doors, on the open road, at a site with nothing made by hands on it but ${thing}. ${first} stands beside it. There is no building, room, roof, shop, door, bridge or other furniture here, nothing is indoors, and ${first} does not go anywhere or fetch anything that is not here. ${hands} Mention only what is here.`;
}
