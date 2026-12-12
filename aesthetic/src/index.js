// @parallang/aesthetic: the PS1 look and the dead-branch levels (Angkor Wat, Ta Prohm).
// Platform-neutral: nothing here touches the DOM. Hosts supply a three.js WebGLRenderer
// (a browser canvas, or an expo-gl context on iOS) and feed input to the camera rig.

export { createPS1Uniforms, createPS1Material, keptInView, setClearView } from './ps1/material.js';
export { createPS1Pipeline, internalResolution } from './ps1/pipeline.js';
export { ROAD_SURFACES, createTextures, roadTiles } from './ps1/textures.js';
export { createTempleWorld, createMaterials, createWorldKit, assembleWorld } from './scene/world.js';
export { createTaProhmWorld, createKilnWorld, createTaProhmRuin, TA_PROHM_RUIN, TA_PROHM, TA_PROHM_TOUR, taProhmHeightAt, isClear as taProhmIsClear } from './scene/taprohm.js';
export { createMicromortWorld, MICROMORT, MICROMORT_TOUR, micromortHeightAt } from './scene/micromort.js';
export { createWorld, WORLDS } from './worlds.js';
export { levelSkin } from './scene/skins.js';
// Round 144: the endless level is not one of WORLDS: it has no fixed size and takes its landscape from the host.
export { CELERY, createCeleryMan } from './scene/celery.js';
export { EFFECTS, ENDLESS, buildChunk, chunkHeightAt, createCairn, createEndlessWorld, createFollower, FOLLOWER_LOOKS, createHole, createLandmark, createMushrooms, createStandIn, createTrack, createRoadTrack, createWeatherEffects } from './scene/endless.js';
// The owner (2026-12-05): the road's characters as dressed mannequins, drawn from a wardrobe of handmade pieces.
export { HATS, LOWER_GARMENTS, SKIN_TONES, UPPER_GARMENTS, createMannequin, outfitFor, wardrobeSeed } from './scene/wardrobe.js';
// 2026-12-05 (the owner): the sword of the duels, held in first person and by the character.
export { INSCRIPTION, RUNES, SWORD, createSword } from './scene/sword.js';
// 2026-12-06 (the owner): the Ninja's shuriken, held in first person and thrown.
export { SHURIKEN, createShuriken, shurikenInto } from './scene/shuriken.js';
// 2026-12-05 (the owner): the painted signs of the 3D Word Pop.
export { SIGN, createSign, renderSignFaces, signLines } from './scene/sign.js';
// The owner (2026-12-05): the things a road character stands beside (server/src/road/props.js picks one per site).
export { PROPS, createProp } from './scene/props.js';
// Round 246: the villages and towns of the endless level.
export { TOWN_MATERIALS, buildSettlement } from './scene/town.js';
// Round 146: the endless level's sky and light at any time of day and in any weather.
export { ATMOSPHERE, atmosphereFor } from './scene/atmosphere.js';
// Round 244: flocks of boids over the endless level.
export { BOIDS, BOID_SHAPES, HUNTER, boidShape, createBoids, flockSize, pastel } from './scene/boids.js';
// Round 255: the spores of the way down into the Hollow (the Hollow itself is '@parallang/aesthetic/hollow', loaded apart).
export { SPORES, createSpores } from './scene/spores.js';
// Round 162: models pulled from outside, stamped into the endless level's near chunks.
export { MODEL_KINDS, MODEL_LIFT, loadModels, stampModel, templateFrom, templatesFrom } from './scene/models.js';
export { MeshBuilder } from './scene/geometry.js';
export { FIGURES, createFigure } from './scene/figures.js';
export { createCameraRig, TOUR } from './camera.js';
export { PRESETS } from './scene/presets.js';
export { LAYOUT } from './scene/layout.js';
export { PALETTE, hexToRgb } from './palette.js';
export { PS1_STYLE } from './style.js';
