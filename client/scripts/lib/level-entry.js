// Round 246: the road's level by itself in a page, for pictures: the endless world on the land of a seed, a camera
// put where the script says, and a weather held still. No game, no server. Bundled by level-shots.mjs.
import { PerspectiveCamera, WebGLRenderer } from 'three';
import { ENDLESS, atmosphereFor, createEndlessWorld, createPS1Pipeline, createWeatherEffects } from '@parallang/aesthetic';
import { createTerrain } from '../../../server/src/road/terrain.js';
import { createGraph } from '../../../server/src/road/graph.js';
import { weatherOf } from '../../../server/src/road/weather.js';
import { withPulls } from '../../../server/src/road/pulls.js';
import { clearOfWays } from '../../src/scene/wayClearance.js';

const canvas = document.querySelector('canvas');
const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
const camera = new PerspectiveCamera(60, 1, 0.3, 900);
let level = null;

/** Builds the level of `seed`. */
window.openLevel = (seed, pulled = []) => {
  const plain = createTerrain(seed);
  // The land with a save's pulls, if any are given ([{ step, depth, sites }]: server/src/road/pulls.js).
  const { terrain, graph } = withPulls(plain, createGraph(plain), pulled);
  const world = createEndlessWorld({ terrain: clearOfWays(terrain, graph, ENDLESS.chunk), seed: 7 });
  const pipeline = createPS1Pipeline(renderer, { uniforms: world.uniforms, grade: { soft: 1, green: 0.45, warm: 0.5 } });
  const effects = createWeatherEffects(world, { terrain });
  level = { terrain, graph, world, pipeline, effects };
  return true;
};

/**
 * Puts the camera `up` metres over the ground at `from` ([x, z]), looking at the ground at `to` ([x, z]) plus `lift`,
 * builds the ground round it, and draws. `weather` is { phase, rain, cloud, wind }. Returns what the level holds.
 */
window.shoot = ({ from, to, up = 1.7, lift = 1.6, weather = { phase: 0.3, rain: 0, cloud: 0.2, wind: 0.2 }, fog = null }) => {
  const { terrain, world, pipeline, effects } = level;
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  pipeline.resize();
  camera.position.set(from[0], terrain.surfaceAt(from[0], from[1]) + up, from[1]);
  camera.lookAt(to[0], terrain.surfaceAt(to[0], to[1]) + lift, to[1]);
  while (world.streamTo(from[0], from[1], 12) > 0);
  const now = weatherOf(weather);
  const light = atmosphereFor(now);
  world.setAtmosphere(light);
  effects.setAtmosphere(light);
  world.uniforms.uFogNear.value = fog?.near ?? light.fogNear;
  world.uniforms.uFogFar.value = fog?.far ?? light.fogFar;
  for (let n = 0; n < 3; n += 1) { effects.update(now, 0.016, camera); world.update(0.016, camera); pipeline.render(world.scene, camera); }
  return { chunks: world.chunkCount, triangles: world.triangleCount };
};
/** The land's own functions, for the script to find places with. */
window.land = () => level;
