import { createPS1Material } from '../ps1/material.js';
import { createRandom } from '../util/random.js';
import { createTrees } from './endless.js';

// 2026-12-05 (the owner): a legacy dungeon on the road takes the look of the country it stands in. Ta Prohm and
// Angkor Wat were made for the jungle; entered from a desert they stand on sand among cacti, from the snow on snow
// among firs. A skin changes what grows and what the ground is, and nothing of the plan: the walls, the heights, the
// sites and the camera's routes are the level's own.
//
// The host makes a skin from the road's biome (server/src/road/terrain.js BIOMES, handed in whole, as the endless
// level is handed its terrain) and the site's cover. In a skin:
//
//   key      the biome's key
//   ground   the ground's material where it is not the level's own ('sand', 'snow'), or null
//   tint     the ground's tint: over the level's own colours, or over `ground`'s texture where it names one
//   trees    [share, kind] pairs, as BIOMES has them: the road's trees (endless.js) in place of the jungle's
//   palms    whether Angkor Wat keeps the palms along its causeways and pools
//   bare     the jungle's own trees (the giants astride the galleries) stand bare, their leaves branches
//   leaves   the tint of what leaves the level keeps (bushes and the giants' crowns)
//   tuft     the tint of the grass tufts
//   moss     what creeps over the stone: [r, g, b]
//   shafts   the light shafts through the canopy
//   ice      the water is frozen

// The jungle's meadow tint (BIOMES.jungle.tint.meadow): the levels' own colours were made for it.
const JUNGLE_TINT = [0.8, 1.0, 0.62];
// A biome this dry (BIOMES[...].wet) or drier is arid: its giants are bare and its stone is dusty, not mossy.
const ARID = 0.66;
const DUST = [0.62, 0.52, 0.4];
const FROST = [0.86, 0.9, 0.96];
// The leaves the level keeps, by biome, where they are not the jungle's green.
const LEAVES = Object.freeze({
  redwood: [0.7, 0.82, 0.66], emberwood: [1.6, 0.8, 0.42], blossom: [1.5, 1.05, 1.3], woodland: [1, 1, 0.86],
  steppe: [1.1, 1.02, 0.66], savanna: [1.14, 1.04, 0.6], desert: [1.1, 1.0, 0.66], mesa: [1.1, 0.9, 0.6], peaks: [0.9, 1, 0.9],
});
// How tall a tree of the road stands in a level, as a share of the jungle tree it replaces.
const TREE_SIZE = Object.freeze({
  fir: 0.8, round: 0.65, palm: 0.75, broad: 0.8, shrub: 0.16, redwood: 1.5, ember: 0.65, blossom: 0.5, acacia: 0.6, cactus: 0.26,
});

const SNOW = Object.freeze({
  key: 'snow', ground: 'snow', tint: [1, 1, 1], trees: [[1, 'fir']], palms: false, bare: true,
  leaves: [0.9, 1, 0.9], tuft: [1.3, 1.3, 1.36], moss: FROST, shafts: false, ice: true,
});

/** The skin of a level entered from `key`'s country (`biome`, its BIOMES entry), or null for the jungle. */
export function levelSkin(key, biome, { cover = null } = {}) {
  if (cover === 'snow') return SNOW;
  if (!key || !biome || key === 'jungle') return null;
  const meadow = biome.tint?.meadow ?? JUNGLE_TINT;
  const ground = biome.ground?.meadow ?? null;
  const arid = biome.wet >= ARID;
  const relative = meadow.map((v, k) => v / JUNGLE_TINT[k]);
  return Object.freeze({
    key,
    ground,
    tint: ground ? meadow : relative,
    trees: biome.trees,
    palms: biome.trees.some(([, kind]) => kind === 'palm') || Object.values(biome.treesBy ?? {}).some((table) => table.some(([, kind]) => kind === 'palm')),
    bare: arid,
    leaves: LEAVES[key] ?? [1, 1, 1],
    tuft: arid ? [1.36, 1.14, 0.6] : relative,
    moss: arid ? DUST : undefined,
    shafts: !arid,
    ice: false,
  });
}

/** The skin's materials over the kit's: the leaves the level keeps, the tufts and, frozen, the water. */
export function skinMaterials(skin, uniforms, textures, materials) {
  const m = (options) => createPS1Material(uniforms, options);
  return {
    skinLeaves: materials.leaves, // the road's trees carry their colours in their vertices
    leaves: m({ name: 'leaves', map: textures.leaves, tint: skin.leaves }),
    tuft: m({ name: 'tuft', map: textures.tuft, alphaTest: 0.5, doubleSided: true, sway: 0.08, tint: skin.tuft }),
    ...(skin.ice ? { water: m({ name: 'ice', map: textures.snow, tint: [0.86, 0.94, 1.04] }) } : {}),
  };
}

/** The level's own ground colour under the skin's tint. */
export function skinGround(skin, color) {
  const t = skin.tint;
  if (!color) return () => t;
  return (x, y, z) => { const c = color(x, y, z); return [c[0] * t[0], c[1] * t[1], c[2] * t[2]]; };
}

/**
 * The road's trees at `spots` ([x, z, height], `height` the jungle tree's that stood there), drawn from the skin's
 * table, as one group in the level's materials.
 */
export function skinTrees(skin, materials, spots, heightAt, seed = 7) {
  const rng = createRandom(seed + 1700);
  const trees = spots.map(([x, z, height]) => {
    const draw = rng.next();
    const kind = (skin.trees.find(([share]) => draw < share) ?? skin.trees.at(-1))[1];
    return { x, z, y: heightAt(x, z), height: height * (TREE_SIZE[kind] ?? 0.7), kind, tint: rng.next() };
  });
  return createTrees(materials, trees);
}
