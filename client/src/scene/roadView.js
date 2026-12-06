// Round 144: the three.js host of Journathan Returns. It owns the renderer, the endless level from
// @parallang/aesthetic and the PS1 pipeline, keeps the ground around the camera built (and nothing else), shows who
// stands at the sites near the player as plain stand-ins, lays a track along the ways, and moves the camera as the
// road's director says. Loaded lazily, as the dungeon's host is.
//
// The landscape and its graph are the server's own functions (server/src/road/terrain.js and graph.js), bundled
// here: the seed the server sends, and from round 213 the pulls (pulls.js), are all the client needs to stand on the
// same ground.
import { clearSight } from './clearSight.js';
import { createDuel, fallenPose } from './duel.js';
import { createWordThrow } from './wordThrow.js';
import { createWordSlash } from './wordSlash.js';
import { CircleGeometry, Color, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { ENDLESS, atmosphereFor, chunkHeightAt, createEndlessWorld, createCeleryMan, createFollower, createHole, createLandmark, createMushrooms, createProp, createPS1Pipeline, keptInView, createStandIn, createTrack, createTaProhmRuin, createWeatherEffects, createFigure, createMannequin, loadModels, wardrobeSeed, renderSignFaces } from '@parallang/aesthetic';
import { RUINS_SHOWN, RUIN_SITE, ruinSite, withRuins } from './ruinSite.js';
import { linesFor } from './lines.js';
import { landOf } from '../land.js';
import { clearOfWays } from './wayClearance.js';
import { currentWeather, onWeatherPin, pinWeather } from './weatherClock.js';
import { createRoadDirector, titleDistance } from './roadDirector.js';
import { freeRect } from './insets.js';
import { createFarLand } from './farLand.js';
import { travelLine } from './roadPath.js';
import { createBoids, createSpores } from '@parallang/aesthetic'; // round 244; round 255: the spores of the way down
import { FINALE_PATH, createFinalePath } from './finalePath.js';

const FOV = 60;
// Round 175: how the view stands back with a high camera. `distance` is the camera's from what it looks at.
const HIGH = Object.freeze({ fogNear: 0.75, fogFar: 2.4, clipFar: 3.5, clipNear: 1 / 400, from: 150, full: 700 });
const smooth01 = (value) => { const u = Math.min(1, Math.max(0, value)); return u * u * (3 - 2 * u); };
const FIGURE = { near: 1.4, far: 2.3, bob: 0.02, hop: 0.16 };
// Round 211: a character whose conversation is complete sinks into the ground before the camera walks on.
const SINK = { seconds: 3.2, depth: 2.4 };
// Round 243 (the owner): a black hole opens in the ground under the character first, and closes after it. A follower
// of the void comes the other way: the hole opens where the player stands and is watched, with nothing else on the
// screen, until `watch` seconds have passed; then the follower rises out of it as the others go down.
const HOLE = { open: 0.8, close: 0.7, watch: 5 };
const easeTo = (current, target, dt, tau) => current + (target - current) * (1 - Math.exp(-dt / tau));
// Round 255: the descent into the Hollow after the stitching from A2 to B1, and the rise back (seconds and metres).
// The follower goes down a wider hole that stays open; the camera moves over it, looks straight down and sinks into
// it; the black shaft with its spores lasts at least `shaft` seconds and until the Hollow is built; black fog clears
// on the inside of a world tree, the camera comes down it and tilts up to the crack. The rise is the same backwards,
// out of the hole into the day. The Hollow is loaded and built only here ('@parallang/aesthetic/hollow').
export const DESCENT = Object.freeze({
  hole: 2.5, sink: 0.8, over: [1.5, 5.5], down: [5.5, 10], above: 7, cut: 0.9,
  shaft: 6, shaftSpeed: 7, clear: 3, trunk: 9, tilt: 3.5, sway: 0.006,
  reveal: 3, untilt: 3, rise: 7, riseBy: 80, shaftUp: 4, emerge: 4,
});
const loadHollow = () => import('@parallang/aesthetic/hollow');
// Round 256: the finale after the B2 test (seconds, metres, radians). The follower rises from its site in the T-pose
// (`lift`) and the camera after it (`join`), 50 m over the ground there (Codex critique 2, finding 6), and climb to the
// flight's height (50 m over the land as it was) at `climb` metres a second once they fly; both turn round to the way they came
// (`turn`), "Time to go back to the beginning" (`back`); they fly back over the journey side by side (finalePath.js);
// over its first site the camera looks down (`look`), "This is where your journey began" (`began`); they go down
// together for `sink` seconds, through the land's dark into black (the land is left `dark` seconds before the end of
// its part), spores streaming up; the narrator; the broken road comes up out of the dark (`land`) and the follower
// lands on it. `side` is where the follower flies beside the camera: ahead, to the right, below.
export const FINALE = Object.freeze({
  lift: 9, join: 7, turn: 6, back: 5, blend: 3, climb: 5, look: 4, began: 5,
  sink: 60, worldFall: Object.freeze([8, 26]), dark: 3, shaftSpeed: 6, land: 10, landFrom: 24, reveal: 3, fade: 3,
  side: Object.freeze([7.5, 1.1, -1.1]), pitch: -0.32, lookDown: -0.95, // `side`: inside a phone's narrow view (about 15 degrees either way)
  fog: Object.freeze({ near: 260, far: 1500 }), far: 3000, sway: 0.006,
});
const loadVoidRoad = () => import('@parallang/aesthetic/voidRoad');
// A camera's orientation for a heading (dx, dz) and a pitch (radians; negative looks down).
const headingQuaternion = (dx, dz, pitch) => new Quaternion().setFromEuler(new Euler(pitch, Math.atan2(-dx, -dz), 0, 'YXZ'));
const quaternionLooking = (eye, target, up) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, target, up));
// The owner (2026-12-01): 2.5 by default; the developer's setting (`parallang.hollowSpreadPick`: 1, 2 or 2.5; 2026-12-05: round 255's
// `parallang.hollowSpread` is no longer read) overrides it.
export const HOLLOW_SPREAD = 2.5;
// The owner (2026-12-05): with "Trees under the sites" (`parallang.hollowUnder`) the graph carries the spread, so the
// Hollow is built at 1x and every trunk stands exactly below its site. On by default (only '0' is off), and only on a
// graph wider than 1x: a road still at 1x keeps the Hollow's own spread.
const hollowSpread = (spacing = 1) => {
  try {
    if (globalThis.localStorage?.getItem('parallang.hollowUnder') !== '0' && spacing > 1) return 1;
    const value = Number(globalThis.localStorage?.getItem('parallang.hollowSpreadPick'));
    return [1, 2, 2.5].includes(value) ? value : HOLLOW_SPREAD;
  } catch { return HOLLOW_SPREAD; }
};

/**
 * Starts rendering the road of `seed` into `canvas`. Throws if WebGL is not available.
 *
 *   setRoad(road)        the server's view of the road ({ at, trail, cleared, frontier, current }): the markers follow
 *   show({ at, from, mode })  where the camera should be: 'arrive' (from the sky), 'travel' (from `from` to `at`),
 *                        'stand' (at once)
 *   setTalking(on)       whether somebody is being talked to at the site (else the camera wanders round it)
 *   setEncounter(...)    the conversation's progress, as the dungeon's host takes it
 *   setVeiled(on)        round 243: whether the figure at the player's site is hidden (a follower of the void who has
 *                        not come up yet)
 *   appear()             round 243: a hole opens at the player's site, is watched, and the figure there rises out of
 *                        it; `onRisen` is called once the hole has closed (at once when nobody is there)
 *   setTitle(at)         round 175: the title screen: the camera far over the site `at` (an id; the landscape's start
 *                        if it is not one), above the clouds, turning slowly. The next show({ mode: 'arrive' }) is the
 *                        zoom down from there. While the camera is high the fog and the clip planes stand back with
 *                        it, the ground is built round the site, not under the camera, and a coarse sheet of the
 *                        landscape (farLand.js) fills the view beyond the built ground; once the camera is down
 *                        that sheet is thrown away.
 */
export function createRoadView(canvas, { seed, spacing = 1, pulled = [], ruins: ruinsAtStart = [], onArrive = () => {}, onRisen = () => {}, onThunder = () => {}, onDescended = () => {}, onAscended = () => {}, onFinaleLine = () => {}, onFinaleLanded = () => {}, onFinaleEnded = () => {}, onWound = () => {}, onDuelSound = () => {}, reducedMotion = false, cloaks: cloaksAtStart = false, now = () => Date.now() } = {}) {
  // Round 213 (issue #23): the land with the pulls the learner has watched; a new pull is a new view.
  const land = landOf(seed, pulled, spacing); // round 255: the graph's spacing
  const { terrain, graph } = land;
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  // Round 192: the level's trees and undergrowth keep off the ways (wayClearance.js); the graph and the camera keep the terrain as it is.
  // Round 259: the ground flattened under the ruins in the land (ruinSite.js), filled in below before any is built.
  const ruinSites = [];
  const world = createEndlessWorld({ terrain: withRuins(clearOfWays(terrain, graph, ENDLESS.chunk), ruinSites), seed: 7 });
  // Round 162 (issue #11): the trees' models (client/public/models/, see ASSETS.md there), one small file asked for
  // when the view is made. Round 195: always; there is no setting. Until the file is here, and if it never comes,
  // and on the chunks beyond the nearest five (the triangle budget), the level's own simple trees stand.
  loadModels(`${import.meta.env?.BASE_URL ?? '/'}models/nature.glb`)
    .then((loaded) => { if (!disposed) world.setModels(loaded); })
    .catch((error) => { console.warn('The trees\' models could not be loaded; the simple trees stay:', error?.message ?? error); });
  const camera = new PerspectiveCamera(FOV, 1, 0.3, 900);
  // Round 219: the road is graded soft: tamer greens, gentler contrast, and warmth that follows the daylight.
  const GRADE = { soft: 1, green: 0.45, warm: 0.7 };
  const pipeline = createPS1Pipeline(renderer, { uniforms: world.uniforms, grade: { ...GRADE, warm: 0 } });
  // Round 243: what stands or lies on the land is on its surface: the ground, or the water over drowned ground (lower
  // where the sea bends into the abyss, and gone in it). The camera keeps over the same.
  const surface = (x, z) => terrain.surfaceAt(x, z);
  const director = createRoadDirector({ heightAt: surface, waterY: -Infinity, spacing: graph.spacing }); // round 255: longer walks on a wider graph
  const markers = new Group();
  markers.name = 'road-markers';
  world.scene.add(markers);
  // Round 239: the fairy rings that came up after the pulls (server/src/road/mushrooms.js). They stay for good.
  const rings = createMushrooms(world.materials, land.mushrooms, terrain.heightAt);
  world.scene.add(rings.group);
  // Round 259 (the owner): a legacy dungeon whose gate is passed stands in the land near the gate's site, in the
  // widest space between the ways there (ruinSite.js). Ta Prohm only. Built with the view, before its first frame,
  // or (the gate passed while the view is up) at once, its ground rebuilt flat; never seen to pop in near the camera.
  const ruins = new Map(); // dungeon id -> { group, site }
  function placeRuin({ dungeon, node }) {
    if (!RUINS_SHOWN || dungeon !== 'ta_prohm' || ruins.has(dungeon) || !graph.node(node)) return; // off for now (ruinSite.js)
    const made = createTaProhmRuin(world.materials, { seed });
    const site = ruinSite({ graph, terrain, nodeId: node, radius: made.radius, ground: made.ground, avoid: land.mushrooms.map((m) => ({ x: m.x, z: m.z, reach: (m.cap ?? 4) + 4 })) });
    if (!site) { made.group.traverse((object) => object.geometry?.dispose?.()); ruins.set(dungeon, null); return; }
    made.group.position.set(site.x, site.y, site.z);
    made.group.rotation.y = site.yaw;
    made.group.scale.setScalar(site.scale);
    ruinSites.push(site);
    world.scene.add(made.group);
    ruins.set(dungeon, { group: made.group, site });
    world.rebuildNear(site.x, site.z, site.flat + site.blend + site.reach);
  }
  for (const entry of ruinsAtStart ?? []) placeRuin(entry);
  // Round 146: the time of day and the weather (server/src/road/weather.js: the same clock and seed give the server
  // the same sky). The light is set a few times a second; the rain, the stars and the rest every frame.
  const effects = createWeatherEffects(world, { terrain, reducedMotion });
  // Round 244: flocks of boids, slow, round the camera; they keep off the ground, the trees and the mushrooms.
  // 2026-12-05 (the owner): the duel: the player's sword in first person and the character's in its hand (duel.js).
  const fightMaterials = keptInView(world.materials); // 2026-12-06: what is fought with is seen when the view is cleared (clearSight.js)
  const duel = createDuel({ scene: world.scene, camera, materials: fightMaterials, frame: () => ({ ...freeRect(insets, size.width, size.height), viewWidth: size.width, viewHeight: size.height }), onWound: () => onWound(), onSound: (kind, delay) => onDuelSound(kind, delay) });
  // 2026-12-05 (the owner): the 3D Word Pop, played at the character talked to while a reply is on its way.
  const wordThrow = createWordThrow({ scene: world.scene, camera, materials: fightMaterials, duel, canvasRect: () => canvas.getBoundingClientRect() });
  // 2026-12-05 (the owner): Word Slash: a tap on the right word strikes the character, a wrong one lets its blow through.
  const wordSlash = createWordSlash({ materials: fightMaterials, duel });
  const duelWanted = { on: false, active: false, beatId: null, down: false, weapon: null, pending: false, void: false }; // `void`: 2026-12-06, a follower of the void's cloud
  // 2026-12-06 (the owner): the menu's Minigames. A 3D game practised is played at the character at the player's site;
  // where nobody stands there, at a figure made for it (`sparring`, a mannequin dressed at random), dropped after.
  const practice = { on: false, weapon: null };
  let heldPlay = null; // 2026-12-06: an exchange asked for while the Ninja is leapt back, played once it has landed
  let sparring = null; // { group, x, z, ground, height }
  const dropSparring = () => {
    if (!sparring) return;
    world.scene.remove(sparring.group);
    sparring.group.traverse((object) => object.geometry?.dispose?.());
    sparring = null;
  };
  const sparFigure = () => {
    if (sparring?.site === at) return sparring;
    dropSparring();
    const node = graph.node(at);
    if (!node) return null;
    const made = createMannequin(world.materials, { seed: 1 + Math.floor(Math.random() * 1e6) });
    made.group.position.set(node.x, node.y, node.z);
    world.scene.add(made.group);
    sparring = { group: made.group, site: at, x: node.x, z: node.z, ground: node.y, height: made.height ?? 1.85 };
    return sparring;
  };
  const boids = createBoids(world, { obstacles: land.mushrooms, seed: Math.floor(Math.random() * 0x7fffffff) }); // new flocks each view
  let weather = currentWeather(seed, now());
  let sinceLight = Infinity;
  const unpin = onWeatherPin(() => { sinceLight = Infinity; }); // a weather held still (weatherClock.js) shows at once

  const size = { width: 1, height: 1 };
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const insetTarget = { ...insets };
  let insetsSet = false;
  let figures = new Map(); // site id -> { group, x, z, ground, hop, kind }
  let tracks = [];
  let roadKey = '';
  let at = null;
  let talking = false;
  let notified = true;
  let clock = 0;
  let raf = 0;
  let last = null;
  let disposed = false;
  let fog = { near: 46, far: 186 }; // the sky's own, as last set
  let farLand = null; // round 175: the land beyond the built ground, while the camera is high
  let high = 0; // round 175: 0 on the ground to 1 far up
  const groundGroup = world.scene.getObjectByName('endless-ground') ?? { visible: true };
  const talk = { beatId: null };
  // Round 211: the character of the site the player is at ({ site, hue }), still shown once its conversation is
  // complete; the figure sinking as the player walks on ({ group, site, ground, t }); and the walk that waits for it
  // ({ points, node }). Round 259: no cairn is left where a conversation was finished; the character went down a hole.
  let kept = null;
  let sinking = null;
  let leftProps = []; // the props of the sinking figure, left standing
  let waiting = null;
  // Round 243: the hole a character goes down through lies on the ground as the chunk's mesh has it, or on the water
  // over it. `rising` is a follower of the void coming up at the player's site ({ site, t, hole }), and
  // `veiled` hides the figure there until it has.
  const lieOn = (x, z) => Math.max(chunkHeightAt(terrain, x, z), terrain.waterAt?.(x, z) ?? terrain.waterY);
  const openHole = (node) => { const hole = createHole(world.materials, node.x, node.z, lieOn); hole.group.scale.set(0.001, 1, 0.001); world.scene.add(hole.group); return hole; };
  const dropHole = (hole) => { if (!hole) return; world.scene.remove(hole.group); hole.group.traverse((object) => object.geometry?.dispose?.()); };
  // How far open a hole is, `t` seconds in, when what passes through it takes from `from` to `to`.
  const holeShare = (t, to) => Math.min(smooth01(t / HOLE.open), 1 - smooth01((t - to) / HOLE.close));
  // Round 245: the follower of the boids is the follower's figure dressed for a safari. A special character with a
  // `look` of its own has its own figure (2026-12-01: Celery Man's, the owner's word).
  // Round 259: any other `look` is a figure of the legacy dungeons' (aesthetic figures.js) by name, as Bambieshart's
  // 'wanderer': those face +z, the road's +x, so it is turned a quarter inside a group of its own.
  const LOOKS = { celery: () => createCeleryMan(world.materials) };
  const dungeonFigure = (name) => {
    const made = name ? createFigure(name, world.materials, { seed: 7 }) : null;
    if (!made) return null;
    const group = new Group();
    made.group.rotation.y = Math.PI / 2;
    group.add(made.group);
    return { group, focus: made.focus, height: made.height, triangles: made.triangles };
  };
  // The owner (2026-12-05): any other character is a mannequin dressed from the wardrobe by its name (the same name, the same
  // clothes, ahead and at the site), or with `cloaks` on (Settings, off by default) round 144's cloaked stand-in.
  let cloaks = cloaksAtStart === true;
  const plainFigure = (who) => (cloaks || !who.name ? createStandIn(world.materials, { hue: who.hue }) : createMannequin(world.materials, { seed: wardrobeSeed(who.name) }));
  const bareFigure = (who) => (who.kind === 'void' ? createFollower(world.materials) : who.kind === 'boids' ? createFollower(world.materials, { look: 'safari' })
    : LOOKS[who.look]?.() ?? dungeonFigure(who.look) ?? plainFigure(who));
  // The owner (2026-12-05): the thing the character stands beside (`prop`, server/src/road/props.js; aesthetic
  // props.js), in the figure's group: on its left (-z; the duel's sword is in its right hand), turning with it to the
  // camera, so both are seen. The duel's rig leaves it out (duel.js).
  const figureOf = (who) => {
    const made = bareFigure(who);
    const prop = who.prop ? createProp(fightMaterials, who.prop) : null;
    if (prop) { made.group.add(prop.group); made.prop = who.prop; made.triangles = (made.triangles ?? 0) + prop.triangles; }
    return made;
  };
  let rising = null;
  let veiled = false;
  const anchor = new Vector3();
  // Round 255: the descent and the rise (`cine`: { stage, t, ... }), the scene of the black shaft (its spores, and the
  // disc of daylight on the way up), and the Hollow once it is built.
  let cine = null;
  let hollow = null;
  let hollowWanted = null; // the promise of the Hollow being built
  let lastRoad = null;
  const spores = createSpores();
  const shaftScene = new Scene();
  shaftScene.background = new Color(0, 0, 0);
  const daylight = new Mesh(new CircleGeometry(DESCENT.hole, 24), new MeshBasicMaterial({ color: 0xffffff, fog: false }));
  daylight.visible = false;
  shaftScene.add(daylight);
  const BELOW = new Set(['shaft', 'trunk', 'tilt', 'hold', 'load', 'reveal', 'untilt', 'rise', 'shaftUp']);
  const UP = new Vector3(0, 1, 0);
  // Round 256: the finale (`fin`: { stage, t, ... }), its broken road once built, and a black sheet before the camera
  // for the fades. Its stages over the land, and those in the dark (the road is paused there, as under the Hollow).
  let fin = null;
  let voidRoad = null;
  let placed = false; // whether a frame has put the camera anywhere yet
  const FIN_BELOW = new Set(['shaft', 'land', 'still', 'reveal', 'fade', 'gone']);
  const blackSheet = new Mesh(new PlaneGeometry(4, 4), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  blackSheet.renderOrder = 9999;
  blackSheet.frustumCulled = false;
  blackSheet.visible = false;
  const sheetOver = (scene, opacity) => {
    if (blackSheet.parent !== scene) { blackSheet.parent?.remove(blackSheet); scene.add(blackSheet); }
    blackSheet.visible = opacity > 0.001;
    blackSheet.material.opacity = Math.min(1, opacity);
    blackSheet.position.copy(camera.position).add(new Vector3(0, 0, -0.5).applyQuaternion(camera.quaternion));
    blackSheet.quaternion.copy(camera.quaternion);
  };

  function resize() {
    const width = Math.max(1, canvas.clientWidth || canvas.width || 1);
    const height = Math.max(1, canvas.clientHeight || canvas.height || 1);
    if (width === size.width && height === size.height) return;
    Object.assign(size, { width, height });
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    pipeline.setLines(linesFor(width, height)); // finer on a larger screen (lines.js); resizes the target
    if (director.mode === 'title') director.setTitleDistance(titleDistance(camera.aspect, FOV));
  }

  function applyView(dt) {
    for (const side of Object.keys(insets)) insets[side] = dt === null ? insetTarget[side] : easeTo(insets[side], insetTarget[side], dt, 0.35);
    const free = freeRect(insets, size.width, size.height);
    camera.setViewOffset(size.width, size.height, size.width / 2 - free.centreX, size.height / 2 - free.centreY, size.width, size.height);
  }

  const dropMarkers = () => {
    for (const child of [...markers.children]) {
      if (child === sinking?.group || child === cine?.figure?.group || leftProps.includes(child)) continue; // round 255: nor the descent's follower
      markers.remove(child);
      child.traverse((object) => object.geometry?.dispose?.());
    }
    figures = new Map();
    tracks = [];
  };

  // The markers of the sites the server names: a stand-in where somebody waits (the site the player is at, while its
  // conversation is open, and every site of the frontier) and a track along each way of the trail and to each site
  // ahead. Round 259: and along every way out of the site the player is at, from the moment they land there (before,
  // a new game had no road at all until its first conversation was finished): only the tracks, no figures. A track
  // has the surface of each end's neighbourhood (graph.clusterOf), changing half way along.
  function setRoad(road) {
    if (!road) return;
    lastRoad = road;
    for (const entry of road.ruins ?? []) placeRuin(entry); // round 259
    const key = JSON.stringify([road.at, road.step, Boolean(road.current), road.frontier.map((site) => site.id), road.trail.length]);
    const previousAt = at;
    at = road.at;
    if (key === roadKey) return;
    roadKey = key;
    // Round 211: moving on from a site whose conversation was completed keeps its figure, to sink before the walk.
    if (kept && kept.site !== road.at) {
      const left = figures.get(kept.site);
      if (left?.kind === 'figure' && kept.site === previousAt && road.cleared.includes(kept.site) && !reducedMotion && !sinking) {
        sinking = { group: left.group, site: kept.site, ground: left.ground, beaten: left.beaten === true, t: 0, hole: openHole(graph.node(kept.site)) };
        // The prop is left standing where it was: only the figure sinks (it stays in `markers` until the markers are dropped).
        for (const child of [...left.group.children]) if (child.name?.startsWith('prop:')) { markers.attach(child); leftProps.push(child); }
      }
      kept = null;
    }
    if (road.current) kept = road.current.part === 'hollow' ? null : { site: road.at, hue: road.current.character.hue, name: road.current.character.name, kind: road.current.kind, look: road.current.character.look, prop: road.current.prop ?? null }; // round 255: the follower below is not left standing up here
    else if (kept && !road.cleared.includes(kept.site)) kept = null;
    dropMarkers();
    const place = (id, made, kind) => {
      const node = graph.node(id);
      if (!node || figures.has(id)) return;
      made.group.position.set(node.x, node.y, node.z);
      markers.add(made.group);
      figures.set(id, { ...made, x: node.x, z: node.z, ground: node.y, hop: 0, kind });
    };
    // Round 243: a follower of the void (a conversation of kind 'void') is its own figure, not a stand-in.
    if (road.current) place(road.at, figureOf({ kind: road.current.kind, hue: road.current.character.hue, name: road.current.character.name, look: road.current.character.look, prop: road.current.prop ?? null }), 'figure');
    else if (kept) place(kept.site, figureOf(kept), 'figure'); // round 211: complete, still there
    // Round 160: a site ahead that is a legacy dungeon's node shows the dungeon's gate, not a figure.
    for (const site of road.frontier) place(site.id, site.offer.dungeon ? createLandmark(world.materials) : figureOf({ kind: site.offer.kind === 'boids' ? 'boids' : 'figure', hue: site.offer.character.hue, name: site.offer.character.name, look: site.offer.character.look, prop: site.offer.prop ?? null }), site.offer.dungeon ? 'landmark' : 'figure');
    const laid = new Set();
    const lay = (a, b) => {
      const pair = a < b ? `${a}|${b}` : `${b}|${a}`;
      const points = graph.pathPoints(a, b);
      if (laid.has(pair) || !points) return;
      laid.add(pair);
      if (graph.edge(a, b)?.kind === 'street') return; // round 246: a street of a village or town is laid with its chunk
      const mesh = createTrack(world.materials, points, surface, { waterY: -Infinity });
      markers.add(mesh);
      tracks.push(mesh);
    };
    for (let n = 1; n < road.trail.length; n += 1) lay(road.trail[n - 1], road.trail[n]);
    for (const site of road.frontier) lay(site.from, site.id);
    for (const id of graph.neighbours(road.at)) lay(road.at, id); // round 259: the 1-hop ways
  }

  // Round 194: where the phone's tilt comes from (setLook), or null, as the dungeon's host has it.
  let lookSource = null;

  // Round 211: the sunk figure is thrown away and a walk that waited for it set off.
  function endSink() {
    if (!sinking) return;
    markers.remove(sinking.group);
    for (const prop of leftProps) { markers.remove(prop); prop.traverse((object) => object.geometry?.dispose?.()); }
    leftProps = [];
    sinking.group.traverse((object) => object.geometry?.dispose?.());
    dropHole(sinking.hole);
    sinking = null;
    if (waiting) { director.travel(waiting.points, waiting.node); notified = false; waiting = null; }
  }

  function show({ at: siteId, from = null, mode = 'stand' }) {
    lookSource?.recentre?.(); // the way the phone is held on arriving is "straight ahead"
    const node = graph.node(siteId);
    if (!node) return;
    if (sinking && !(mode === 'travel' && sinking.site === from)) { waiting = null; endSink(); }
    const previous = from ? graph.node(from) : null;
    if (mode === 'travel' && previous && !reducedMotion) {
      // Round 176: along the shortest walk over the ways, smoothed (roadPath.js); straight over the country only when
      // no walk is found.
      const points = travelLine(graph, from, siteId)?.points ?? [[previous.x, previous.z], [node.x, node.z]];
      // Round 211: the camera stays on a completed site's character while it sinks, and walks on after.
      if (sinking?.site === from) { waiting = { points, node }; notified = true; return; }
      director.travel(points, node);
      notified = false;
    } else if (mode === 'arrive' && !reducedMotion) {
      director.arrive(node, previous ? [previous.x, previous.z] : null);
      notified = false;
    } else {
      director.stand(node, previous ? [previous.x, previous.z] : null);
      notified = false;
    }
  }

  // Round 255: which way the crack faces: away from the journey (from the sites walked before towards this one).
  function facingAway() {
    const node = graph.node(at);
    const before = (lastRoad?.trail ?? []).filter((id) => id !== at).slice(-8).map((id) => graph.node(id)).filter(Boolean);
    if (!node || !before.length) return [1, 0];
    const [mx, mz] = [before.reduce((sum, other) => sum + other.x, 0) / before.length, before.reduce((sum, other) => sum + other.z, 0) / before.length];
    const [dx, dz] = [node.x - mx, node.z - mz];
    return Math.hypot(dx, dz) > 1 ? [dx, dz] : [1, 0];
  }

  // Round 255: the Hollow, loaded and built once for a descent (in the dark of the shaft), or null if it failed.
  function ensureHollow() {
    if (hollowWanted) return hollowWanted;
    const { site, facing } = cine;
    hollowWanted = loadHollow()
      .then(({ createHollow }) => new Promise((resolve) => { setTimeout(() => resolve(disposed ? null : createHollow({ graph, at: site, facing, uniforms: world.uniforms, spread: hollowSpread(graph.spacing) })), 0); }))
      .then((made) => { hollow = made; if (cine) cine.ready = true; return made; })
      .catch((error) => { console.warn('The Hollow could not be built:', error?.message ?? error); if (cine) { cine.ready = true; cine.failed = true; } return null; });
    return hollowWanted;
  }

  function dropHollow() {
    hollow?.dispose();
    hollow = null;
    hollowWanted = null;
    spores.object.parent?.remove(spores.object);
    daylight.visible = false;
  }

  // Round 255: the camera on the surface while the follower leads the player down, or while the player comes back up.
  function surfacePose(dt, pose) {
    cine.t += dt;
    const { t, x, z, ground } = cine;
    if (cine.stage === 'follow') {
      const open = Math.max(0.001, smooth01(t / HOLE.open));
      cine.hole.group.scale.set(open, 1, open);
      const down = smooth01((t - DESCENT.sink) / SINK.seconds);
      cine.figure.group.position.set(x, ground - SINK.depth * down, z);
      cine.figure.group.visible = down < 1;
      cine.figure.group.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z) - Math.PI / 2;
      const over = smooth01((t - DESCENT.over[0]) / (DESCENT.over[1] - DESCENT.over[0]));
      const sink = smooth01((t - DESCENT.down[0]) / (DESCENT.down[1] - DESCENT.down[0]));
      const above = new Vector3(x, ground + 0.2 + DESCENT.above - (DESCENT.above - DESCENT.cut) * sink, z);
      const position = cine.p0.clone().lerp(above, over);
      const quaternion = cine.q0.clone().slerp(cine.qDown, over);
      if (t >= DESCENT.down[1]) {
        // The hole fills the frame: the cut into the shaft, whose screen is black already.
        cine.figure.group.visible = false;
        Object.assign(cine, { stage: 'shaft', t: 0 });
        camera.position.set(0, 0, 0);
        camera.quaternion.copy(cine.qBelowDown);
        ensureHollow();
        return null;
      }
      return { position, quaternion };
    }
    // 'emerge': out of the hole, into the director's view of the site; the hole closes behind.
    const share = smooth01(t / DESCENT.emerge);
    const target = new Vector3(...pose.position);
    const quaternion = cine.qUp.clone().slerp(quaternionLooking(target, new Vector3(...pose.target), UP), share);
    const close = 1 - smooth01((t - (DESCENT.emerge - HOLE.close)) / HOLE.close);
    cine.hole.group.scale.set(Math.max(0.001, close), 1, Math.max(0.001, close));
    const position = new Vector3(x, ground + 0.5, z).lerp(target, share);
    if (t >= DESCENT.emerge) {
      dropHole(cine.hole);
      cine = null;
      onAscended();
    }
    return { position, quaternion };
  }

  // Round 255: under the ground: the shaft and the Hollow, drawn instead of the road (which is paused meanwhile).
  // 2026-12-06 (the owner): the duel under the ground, in `below` (the Hollow's scene), or null to bring it back up.
  let dueledBelow = false;
  function duelBelow(below, dt) {
    if (!below) {
      if (!dueledBelow) return;
      dueledBelow = false;
      duel.setOpponent(null);
      duel.setActive(false);
      wordThrow.stop?.();
      wordSlash.stop?.();
      duel.setScene(world.scene);
      wordThrow.setScene(world.scene);
      return;
    }
    if (!dueledBelow) { duel.setScene(below); wordThrow.setScene(below); dueledBelow = true; }
    duel.setOpponent(hollow.figure.group, { facing: 'x', height: hollow.figure.height, cloud: duelWanted.void });
    duel.setActive(duelWanted.active);
    duel.setLowered(wordThrow.playing);
    if (heldPlay && !wordThrow.playing) { duel.play(heldPlay); heldPlay = null; }
    duel.update(dt);
    wordThrow.update(dt);
    wordSlash.update(dt);
  }

  function belowStep(dt) {
    clearSight(world.uniforms, { camera }); // nobody leaps back down here: the camera stands at the crack
    cine.t += dt;
    const { t } = cine;
    const before = camera.position.y;
    const shot = hollow?.shot;
    let scene = hollow?.scene ?? shaftScene;
    const veil = (black, blue) => hollow?.veil(black, blue);
    if (cine.stage === 'shaft' || cine.stage === 'load') {
      scene = shaftScene;
      camera.position.y -= (cine.stage === 'shaft' ? DESCENT.shaftSpeed : 1) * dt;
      camera.quaternion.copy(cine.qBelowDown);
      if (cine.ready && (cine.stage === 'load' || t >= DESCENT.shaft)) {
        if (!hollow) { Object.assign(cine, { stage: 'hold', t: 0 }); onDescended(); } // the Hollow failed: the talk goes on in the dark
        else {
          Object.assign(cine, { stage: cine.stage === 'load' ? 'reveal' : 'trunk', t: 0 });
          camera.position.copy(cine.stage === 'reveal' ? hollow.shot.eye : hollow.shot.top);
          cine.qCrack = quaternionLooking(hollow.shot.eye, hollow.shot.look, UP);
          veil(0, 0);
        }
      }
    } else if (cine.stage === 'trunk') {
      const share = 1 - (1 - Math.min(1, t / DESCENT.trunk)) ** 2;
      camera.position.copy(shot.top).lerp(shot.eye, share);
      camera.quaternion.copy(cine.qBelowDown);
      veil(smooth01(t / DESCENT.clear), 0);
      if (t >= DESCENT.trunk) Object.assign(cine, { stage: 'tilt', t: 0 });
    } else if (cine.stage === 'tilt') {
      camera.position.copy(shot.eye);
      camera.quaternion.copy(cine.qBelowDown).slerp(cine.qCrack, smooth01(t / DESCENT.tilt));
      veil(1, smooth01((t / DESCENT.tilt - 0.15) / 0.85));
      if (t >= DESCENT.tilt) { Object.assign(cine, { stage: 'hold', t: 0 }); onDescended(); }
    } else if (cine.stage === 'reveal') {
      camera.position.copy(shot.eye);
      camera.quaternion.copy(cine.qCrack);
      veil(smooth01((t / DESCENT.reveal) * 1.6), smooth01((t / DESCENT.reveal - 0.3) / 0.7));
      if (t >= DESCENT.reveal) { Object.assign(cine, { stage: 'hold', t: 0 }); onDescended(); }
    } else if (cine.stage === 'hold') {
      if (shot && cine.peek) { camera.position.copy(cine.peek.eye); camera.lookAt(cine.peek.look); veil(1, 1); } // the console's look round
      else if (shot) {
        camera.position.copy(shot.eye);
        const sway = new Quaternion().setFromAxisAngle(UP, Math.sin(clock * 0.21) * DESCENT.sway).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.sin(clock * 0.17 + 1) * DESCENT.sway * 0.6));
        camera.quaternion.copy(cine.qCrack).multiply(sway);
        veil(1, 1);
      } else { scene = shaftScene; camera.position.y -= 0.6 * dt; }
    } else if (cine.stage === 'untilt') {
      camera.quaternion.copy(cine.qFrom).slerp(cine.qBelowUp, smooth01(t / DESCENT.untilt));
      veil(1, 1 - 0.4 * smooth01(t / DESCENT.untilt));
      if (t >= DESCENT.untilt) Object.assign(cine, { stage: 'rise', t: 0, y0: camera.position.y });
    } else if (cine.stage === 'rise') {
      camera.position.y = cine.y0 + DESCENT.riseBy * (t / DESCENT.rise) ** 2;
      camera.quaternion.copy(cine.qBelowUp);
      veil(1 - smooth01((t - 3) / 3), 0.6 * (1 - smooth01(t / 3)));
      if (t >= DESCENT.rise) { Object.assign(cine, { stage: 'shaftUp', t: 0 }); hollow && veil(0, 0); }
    } else if (cine.stage === 'shaftUp') {
      scene = shaftScene;
      camera.position.y += DESCENT.shaftSpeed * dt;
      camera.quaternion.copy(cine.qBelowUp);
      daylight.visible = true;
      daylight.material.color.copy(cine.sky);
      daylight.position.set(camera.position.x, camera.position.y + 300 - (300 - DESCENT.cut * 0.8) * smooth01(t / DESCENT.shaftUp), camera.position.z);
      daylight.rotation.set(Math.PI / 2, 0, 0);
      if (t >= DESCENT.shaftUp) {
        // Out into the day: the Hollow is thrown away, and the road comes back as it was left.
        dropHollow();
        const node = graph.node(cine.site);
        director.stand(node, null);
        const [fx, fz] = cine.facing;
        const from = new Vector3(cine.x, cine.ground + 0.5, cine.z);
        cine.qUp = quaternionLooking(from, from.clone().add(UP), new Vector3(-fx, 0, -fz).normalize());
        Object.assign(cine, { stage: 'emerge', t: 0 });
        sinceLight = Infinity;
        return;
      }
    }
    // 2026-12-06 (the owner): the follower of the void in the Hollow is fought as on the road: the class's game and the
    // exchange, against its black cloud, while the conversation down here is on.
    duelBelow(cine.stage === 'hold' && hollow?.figure && duelWanted.on && !cine.peek ? scene : null, dt);
    const velocity = dt > 0 ? (camera.position.y - before) / dt : 0;
    if (spores.object.parent !== scene) { spores.object.parent?.remove(spores.object); scene.add(spores.object); }
    spores.update(dt, camera, velocity);
    if (camera.near !== 0.3 || camera.far !== 4000) { Object.assign(camera, { near: 0.3, far: 4000 }); camera.updateProjectionMatrix(); }
    pipeline.render(scene, camera);
  }

  // Round 256: the finale. Where the follower flies beside the camera for a heading (dx, dz).
  const besideAt = (position, dx, dz) => new Vector3(position.x + dx * FINALE.side[0] - dz * FINALE.side[1], position.y + FINALE.side[2], position.z + dz * FINALE.side[0] + dx * FINALE.side[1]);
  const facingOf = (dx, dz) => Math.atan2(dx, dz) - Math.PI / 2; // a figure's front (+x) along (dx, dz)
  const dropFigure = (figure) => { if (!figure) return; figure.group.parent?.remove(figure.group); figure.group.traverse((object) => object.geometry?.dispose?.()); };
  // The broken road, loaded and built once for a finale (in the dark), or null if it failed.
  function ensureVoidRoad() {
    if (fin.roadWanted) return fin.roadWanted;
    const walk = fin.walk;
    const shape = walk.length >= 2 ? graph.pathPoints(walk[0], walk[1]) : null;
    fin.roadWanted = loadVoidRoad()
      .then(({ createVoidRoad }) => (disposed ? null : createVoidRoad({ uniforms: world.uniforms, shape })))
      .then((made) => { voidRoad = made; return made; })
      .catch((error) => { console.warn('The broken road could not be built:', error?.message ?? error); return null; });
    return fin.roadWanted;
  }

  // Round 256: over the land: the rise, the turn, the flight back and the start of the way down. Returns the camera's
  // pose for this frame, or null once the camera has gone into the dark (drawn by finaleBelow from the next frame).
  function finaleSurface(dt) {
    fin.t += dt;
    const { t } = fin;
    const figure = fin.figure;
    let position;
    let quaternion;
    if (fin.stage === 'lift') {
      const up = smooth01(t / FINALE.lift);
      const across = smooth01(t / (FINALE.lift * 0.6)); // out from under a cap first, then up
      figure.group.position.set(fin.x + fin.aside.x * across, fin.ground + (fin.top.y - fin.ground) * up, fin.z + fin.aside.z * across);
      figure.group.rotation.y = facingOf(fin.away[0], fin.away[1]);
      position = fin.p0.clone();
      const look = figure.group.position.clone().add(new Vector3(0, 1.2, 0));
      quaternion = fin.q0.clone().slerp(quaternionLooking(position, look, UP), smooth01(t / 1.5));
      if (t >= FINALE.lift) Object.assign(fin, { stage: 'join', t: 0, qLift: quaternion.clone() });
    } else if (fin.stage === 'join') {
      const share = smooth01(t / FINALE.join);
      position = fin.p0.clone().lerp(fin.joined, share);
      const look = fin.top.clone().add(new Vector3(0, 1.2, 0));
      quaternion = quaternionLooking(position, look, UP).slerp(headingQuaternion(fin.away[0], fin.away[1], FINALE.pitch), share);
      figure.group.position.copy(fin.top);
      if (t >= FINALE.join) Object.assign(fin, { stage: 'turn', t: 0 });
    } else if (fin.stage === 'turn' || fin.stage === 'back') {
      // Both turn round together, the follower swinging round the camera, to face the way they came.
      const share = fin.stage === 'turn' ? smooth01(t / FINALE.turn) : 1;
      const angle = fin.turnFrom + fin.turnBy * share;
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      position = fin.joined.clone();
      quaternion = headingQuaternion(dx, dz, FINALE.pitch);
      figure.group.position.copy(besideAt(position, dx, dz)).add(new Vector3(0, 0.15 * Math.sin(clock * 0.8), 0));
      figure.group.rotation.y = facingOf(dx, dz);
      if (fin.stage === 'turn' && t >= FINALE.turn) { Object.assign(fin, { stage: 'back', t: 0 }); onFinaleLine('back'); }
      else if (fin.stage === 'back' && t >= FINALE.back) Object.assign(fin, { stage: 'fly', t: 0, heading: Math.atan2(fin.path.at(0).dz, fin.path.at(0).dx) });
    } else if (fin.stage === 'fly') {
      const at = fin.path.at(t);
      // The heading eases after the path's, so the turns are gentle.
      const wanted = Math.atan2(at.dz, at.dx);
      fin.heading += Math.atan2(Math.sin(wanted - fin.heading), Math.cos(wanted - fin.heading)) * (1 - Math.exp(-dt / 1.2));
      const [dx, dz] = [Math.cos(fin.heading), Math.sin(fin.heading)];
      position = new Vector3(at.x, at.y, at.z).lerp(fin.joined, 1 - smooth01(t / FINALE.blend));
      position.y = Math.max(fin.joined.y + (at.y - fin.joined.y) * smooth01(t / fin.climb), lieOn(position.x, position.z) + 12);
      quaternion = headingQuaternion(dx, dz, FINALE.pitch);
      figure.group.position.copy(besideAt(position, dx, dz)).add(new Vector3(0, 0.15 * Math.sin(clock * 0.8), 0));
      figure.group.rotation.y = facingOf(dx, dz);
      if (t >= fin.path.duration) Object.assign(fin, { stage: 'look', t: 0, end: position.clone(), endHeading: [dx, dz] });
    } else if (fin.stage === 'look' || fin.stage === 'began') {
      const [dx, dz] = fin.endHeading;
      position = fin.end.clone();
      quaternion = headingQuaternion(dx, dz, FINALE.pitch + (FINALE.lookDown - FINALE.pitch) * (fin.stage === 'look' ? smooth01(t / FINALE.look) : 1));
      figure.group.position.copy(besideAt(position, dx, dz)).add(new Vector3(0, 0.15 * Math.sin(clock * 0.8), 0));
      if (fin.stage === 'look' && t >= FINALE.look) { Object.assign(fin, { stage: 'began', t: 0 }); onFinaleLine('began'); }
      else if (fin.stage === 'began' && t >= FINALE.began) {
        const ground = lieOn(fin.start.x, fin.start.z);
        const fall = Math.max(10, fin.end.y - ground - 4);
        Object.assign(fin, { stage: 'sink', t: 0, fall, worldFall: Math.min(FINALE.worldFall[1], Math.max(FINALE.worldFall[0], fall / 9)) });
        onFinaleLine(null);
        ensureVoidRoad();
      }
    } else if (fin.stage === 'sink') {
      // Down together through the land's dark; it fades to black before the ground, and the rest is the shaft.
      const [dx, dz] = fin.endHeading;
      const share = Math.min(1, t / fin.worldFall);
      position = fin.end.clone().add(new Vector3(0, -fin.fall * (share * share * (2 - share) * 0.5 + share * 0.5), 0));
      quaternion = headingQuaternion(dx, dz, FINALE.lookDown + (-0.3 - FINALE.lookDown) * smooth01(t / 6));
      figure.group.position.copy(besideAt(position, dx, dz));
      fin.veil = smooth01((t - (fin.worldFall - FINALE.dark)) / FINALE.dark);
      if (t >= fin.worldFall) {
        // Into the black: the land is left; the follower goes on beside the camera, its spores all that show.
        dropFigure(fin.figure);
        fin.figure = createFollower(world.materials, { pose: 'T' });
        shaftScene.add(fin.figure.group);
        camera.position.set(0, 0, 0);
        camera.quaternion.copy(headingQuaternion(dx, dz, -0.3));
        Object.assign(fin, { stage: 'shaft', t: 0, shaftFor: Math.max(8, FINALE.sink - fin.worldFall) });
        sheetOver(world.scene, 0);
        return null;
      }
    }
    fin.camera = { position, quaternion };
    return fin.camera;
  }

  // Round 256: in the dark: the rest of the minute down, the broken road coming up out of the dark, the follower landing
  // on it, the final conversation, and the fade at the end. The road over the ground is paused meanwhile.
  function finaleBelow(dt) {
    fin.t += dt;
    const { t } = fin;
    const [dx, dz] = fin.endHeading ?? [1, 0];
    const before = camera.position.y;
    let scene = shaftScene;
    if (fin.stage === 'shaft') {
      camera.position.y -= FINALE.shaftSpeed * dt;
      camera.quaternion.copy(headingQuaternion(dx, dz, -0.3));
      fin.figure.group.position.copy(besideAt(camera.position, dx, dz));
      fin.figure.group.rotation.y = facingOf(dx, dz);
      if (t >= fin.shaftFor && (voidRoad || fin.roadFailed)) {
        dropFigure(fin.figure);
        fin.figure = null;
        if (!voidRoad) { Object.assign(fin, { stage: 'still', t: 0 }); onFinaleLine('road'); onFinaleLanded(); }
        else {
          Object.assign(fin, { stage: 'land', t: 0 });
          voidRoad.flying.group.visible = true;
          voidRoad.standing.group.visible = false;
          onFinaleLine('road');
        }
      } else if (t >= fin.shaftFor && !fin.roadWanted) ensureVoidRoad();
      if (t >= fin.shaftFor && fin.roadWanted && !voidRoad && !fin.waiting) { fin.waiting = true; fin.roadWanted.then((made) => { if (!made && fin) fin.roadFailed = true; }); }
    } else if (fin.stage === 'land') {
      scene = voidRoad.scene;
      const { shot } = voidRoad;
      const share = 1 - (1 - Math.min(1, t / FINALE.land)) ** 3; // fast at first, settling
      camera.position.copy(shot.eye).add(new Vector3(0, FINALE.landFrom * (1 - share), 0));
      const look = shot.look.clone().add(new Vector3(0, FINALE.landFrom * (1 - share) * 0.6, 0));
      camera.quaternion.copy(quaternionLooking(camera.position, look, UP));
      // The follower comes down ahead of the camera and lands a little before it; then it stands, arms down.
      const landed = Math.min(1, t / (FINALE.land * 0.85));
      const drop = FINALE.landFrom * (1 - landed) ** 3;
      voidRoad.flying.group.position.copy(shot.follower).add(new Vector3(0, drop, 0));
      if (landed >= 1 && voidRoad.flying.group.visible) { voidRoad.flying.group.visible = false; voidRoad.standing.group.visible = true; }
      voidRoad.veil(Math.min(1, t / (FINALE.land * 0.5)));
      if (t >= FINALE.land) { Object.assign(fin, { stage: 'still', t: 0 }); onFinaleLanded(); }
    } else if (fin.stage === 'reveal') {
      // After a reload: the road out of black, the follower already there.
      if (!voidRoad) { ensureVoidRoad(); if (fin.roadWanted && !fin.waiting) { fin.waiting = true; fin.roadWanted.then((made) => { if (fin) { fin.t = 0; if (!made) { fin.stage = 'still'; onFinaleLanded(); } } }); } }
      else {
        scene = voidRoad.scene;
        camera.position.copy(voidRoad.shot.eye);
        camera.quaternion.copy(quaternionLooking(voidRoad.shot.eye, voidRoad.shot.look, UP));
        voidRoad.veil(smooth01(t / FINALE.reveal));
        if (t >= FINALE.reveal) { Object.assign(fin, { stage: 'still', t: 0 }); onFinaleLanded(); }
      }
    } else if (fin.stage === 'still' || fin.stage === 'fade' || fin.stage === 'gone') {
      if (voidRoad) {
        scene = voidRoad.scene;
        const sway = new Quaternion().setFromAxisAngle(UP, Math.sin(clock * 0.21) * FINALE.sway).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.sin(clock * 0.17 + 1) * FINALE.sway * 0.6));
        camera.position.copy(voidRoad.shot.eye);
        camera.quaternion.copy(quaternionLooking(voidRoad.shot.eye, voidRoad.shot.look, UP)).multiply(sway);
        voidRoad.veil(1);
      } else camera.position.y -= 0.4 * dt;
      if (fin.stage === 'fade' && t >= FINALE.fade) { Object.assign(fin, { stage: 'gone', t: 0 }); onFinaleEnded(); }
    }
    voidRoad?.update(dt);
    // 2026-12-06 (the owner): the follower of the void in the Hollow is fought as on the road: the class's game and the
    // exchange, against its black cloud, while the conversation down here is on.
    duelBelow(cine.stage === 'hold' && hollow?.figure && duelWanted.on && !cine.peek ? scene : null, dt);
    const velocity = dt > 0 ? (camera.position.y - before) / dt : 0;
    if (spores.object.parent !== scene) { spores.object.parent?.remove(spores.object); scene.add(spores.object); }
    spores.update(dt, camera, velocity);
    if (camera.near !== 0.1 || camera.far !== 600) { Object.assign(camera, { near: 0.1, far: 600 }); camera.updateProjectionMatrix(); }
    sheetOver(scene, fin.stage === 'fade' ? smooth01(t / FINALE.fade) : fin.stage === 'gone' ? 1 : fin.stage === 'shaft' ? 1 - smooth01(t / 1.5) : 0);
    pipeline.render(scene, camera);
  }

  // Round 256: the finale is over: the broken road thrown away and the road over the ground as it was left.
  function endFinale() {
    if (!fin) return;
    dropFigure(fin.figure);
    fin.flightLand?.dispose();
    voidRoad?.dispose();
    voidRoad = null;
    spores.object.parent?.remove(spores.object);
    blackSheet.parent?.remove(blackSheet);
    const node = graph.node(fin.site);
    fin = null;
    if (node) director.stand(node, null);
    notified = true;
    sinceLight = Infinity;
  }

  function step(dt) {
    clock += dt;
    resize();
    applyView(dt);
    if (cine && BELOW.has(cine.stage)) { belowStep(dt); return; } // round 255: under the ground the road is paused
    if (fin && FIN_BELOW.has(fin.stage)) { finaleBelow(dt); return; } // round 256: and in the dark of the finale
    const engaged = talking || practice.on || Boolean(sinking) || Boolean(rising) || Boolean(cine) || Boolean(fin); // round 211: the camera stays on a sinking figure
    if (!engaged && director.arrived && director.mode === 'hold' && !reducedMotion) director.wander();
    if (engaged && director.mode === 'wander') director.face();
    director.look(lookSource?.look); // round 194: tilt to look, at a hold
    // Round 247: the default view holds the figure, its ground and the sky in what no panel covers.
    director.frame({ share: freeRect(insets, size.width, size.height).height / size.height, tilt: Boolean(lookSource) && !lookSource.idle }); // round 259: a mouse's look sways until dragged
    // 2026-12-06 (the owner): in a fight (Word Slash, the 3D Word Pop, an exchange played) the camera steps in.
    // 2026-12-06 (the owner): the 3D Word Pop (the Ninja's game) leaps back instead (leap.js); an exchange waits until it has landed.
    director.fight((duelWanted.on || practice.on) && !cine && !fin && (wordSlash.playing || wordThrow.playing || Boolean(duel.state.exchange) || (duelWanted.on && duelWanted.pending)), { back: wordThrow.playing });
    if (heldPlay && director.back === 0 && !wordThrow.playing) { duel.play(heldPlay); heldPlay = null; }
    const pose = director.update(dt);
    // Round 255: on the surface the descent's and the rise's camera has the shot.
    const scripted = cine ? surfacePose(dt, pose) : fin ? finaleSurface(dt) : null; // round 256: the finale's too
    if (cine && BELOW.has(cine.stage)) return; // the cut into the shaft: drawn from the next frame on
    if (fin && FIN_BELOW.has(fin.stage)) return; // round 256: the same into the finale's dark
    if (scripted) { camera.position.copy(scripted.position); camera.quaternion.copy(scripted.quaternion); }
    else { camera.position.set(...pose.position); camera.lookAt(...pose.target); }
    placed = true;
    // Round 175: how high the camera is over what it looks at, and how far from it: the fog and the clip planes
    // stand back with it (on the ground the sky's own fog is the farther, so nothing changes in play).
    const distance = Math.hypot(pose.position[0] - pose.target[0], pose.position[1] - pose.target[1], pose.position[2] - pose.target[2]);
    high = smooth01((pose.position[1] - terrain.heightAt(pose.target[0], pose.target[2]) - HIGH.from) / (HIGH.full - HIGH.from));
    const [near, far] = [Math.max(0.3, distance * HIGH.clipNear), Math.max(900, distance * HIGH.clipFar)];
    if (camera.near !== near || camera.far !== far) Object.assign(camera, { near, far });
    // Only the ground around the camera exists, or, with a high camera, round what it looks at. A few chunks a frame
    // keep a glide ahead of the fog.
    const [sx, sz] = fin ? [camera.position.x, camera.position.z] : high > 0.02 ? [pose.target[0], pose.target[2]] : [pose.position[0], pose.position[2]]; // round 256: under the flight
    world.streamTo(sx, sz, world.chunkCount < 9 ? 6 : 2);
    // Round 259: a ruin is drawn while it is inside the fog's reach of the camera.
    for (const ruin of ruins.values()) if (ruin) ruin.group.visible = Math.hypot(ruin.site.x - camera.position.x, ruin.site.z - camera.position.z) < ENDLESS.fog.far + ruin.site.reach + RUIN_SITE.tree;
    // From high up the built ground would show as a tile of another texture in the middle of the far land: it is
    // built all the same (the world is loading) and shown once the camera is low enough to be over it.
    groundGroup.visible = high < 0.35;
    if (high > 0.02) {
      farLand ??= (() => { const made = createFarLand(terrain, world.uniforms, { x: pose.target[0], z: pose.target[2] }); world.scene.add(made.group); return made; })();
      farLand.build(2);
      farLand.setShown(true);
    } else if (farLand && director.arrived) { farLand.dispose(); farLand = null; }
    else farLand?.setShown(false);
    sinceLight += dt;
    if (sinceLight > 0.25) {
      sinceLight = 0;
      weather = currentWeather(seed, now());
      const light = atmosphereFor(weather);
      world.setAtmosphere(light);
      pipeline.setGrade({ warm: GRADE.warm * weather.daylight * (1 - 0.6 * Math.max(0, weather.cloud - 0.35)) });
      effects.setAtmosphere(light); // the clouds take their colours from the same sky
      fog = { near: light.fogNear, far: light.fogFar };
    }
    world.uniforms.uFogNear.value = Math.max(fog.near, distance * HIGH.fogNear);
    world.uniforms.uFogFar.value = Math.max(fog.far, distance * HIGH.fogFar);
    // Round 256: from the flight the land is seen far off: the fog stands back, and a coarse sheet of the land (round
    // 175's far land, built once round the whole way back) lies beyond the built ground.
    if (fin) {
      const out = smooth01(['join', 'turn', 'back', 'fly', 'look', 'began'].includes(fin.stage) ? (fin.stage === 'join' ? fin.t / FINALE.join : 1) : fin.stage === 'sink' ? 1 - fin.t / fin.worldFall : 0);
      world.uniforms.uFogNear.value = fog.near + (FINALE.fog.near - fog.near) * out;
      world.uniforms.uFogFar.value = fog.far + (FINALE.fog.far - fog.far) * out;
      if (out > 0 && !fin.flightLand) {
        const xs = fin.path.samples.map((sample) => sample.x);
        const zs = fin.path.samples.map((sample) => sample.z);
        const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
        const radius = Math.min(4800, Math.max(2000, Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 1600));
        fin.flightLand = createFarLand(terrain, world.uniforms, centre, { radius });
        world.scene.add(fin.flightLand.group);
      }
      fin.flightLand?.build(2);
      fin.flightLand?.setShown(out > 0);
      groundGroup.visible = true;
      if (camera.far !== FINALE.far) { Object.assign(camera, { near: 0.3, far: FINALE.far }); camera.updateProjectionMatrix(); }
      if (fin.stage === 'sink') sheetOver(world.scene, fin.veil ?? 0);
    }
    if (effects.update(weather, dt, camera).flash) onThunder();
    for (const [id, figure] of figures) {
      const away = Math.hypot(pose.position[0] - figure.x, pose.position[2] - figure.z);
      figure.group.visible = away < ENDLESS.fog.far + 20;
      // Round 243: a follower who has not come up yet is not there; one coming up is moved below.
      if (id === at && figure.kind === 'figure' && (veiled || rising?.site === id || cine || fin)) { figure.group.visible = false; continue; } // round 255: the descent's own figure stands in; round 256: the finale's
      if (!figure.group.visible || figure.kind !== 'figure') continue;
      // A figure shrinks away as the camera passes through the place where it stands (a glide onwards starts there).
      const whole = Math.min(1, Math.max(0, (away - FIGURE.near) / (FIGURE.far - FIGURE.near)));
      figure.group.scale.setScalar(Math.max(0.001, whole * whole * (3 - 2 * whole)));
      figure.group.rotation.y = Math.atan2(pose.position[0] - figure.x, pose.position[2] - figure.z) - Math.PI / 2;
      figure.hop = easeTo(figure.hop, 0, dt, 0.3);
      figure.group.position.y = figure.ground + (reducedMotion ? 0 : FIGURE.bob * Math.sin(clock * 1.3 + figure.x) + (id === at ? FIGURE.hop * Math.sin(Math.PI * figure.hop) : 0));
    }
    if (sinking) {
      // Round 211: down through the ground, slowly at first; it turns no more and does not bob. Round 243: through a
      // black hole that opens under it first and closes over it after.
      sinking.t += dt;
      const down = smooth01((sinking.t - HOLE.open) / SINK.seconds);
      const open = Math.max(0.001, holeShare(sinking.t, HOLE.open + SINK.seconds));
      sinking.hole?.group.scale.set(open, 1, open);
      sinking.group.position.y = sinking.ground - SINK.depth * down;
      sinking.group.visible = down < 1;
      if (sinking.t >= HOLE.open + SINK.seconds + HOLE.close) endSink();
    }
    if (rising) {
      // Round 243: the hole alone until HOLE.watch; then up out of it, as the others go down; then the hole closes.
      rising.t += dt;
      const up = smooth01((rising.t - HOLE.watch) / SINK.seconds);
      const open = Math.max(0.001, holeShare(rising.t, HOLE.watch + SINK.seconds));
      rising.hole.group.scale.set(open, 1, open);
      const figure = figures.get(rising.site);
      if (figure) {
        figure.group.visible = rising.t > HOLE.watch;
        figure.group.scale.setScalar(1);
        figure.group.rotation.y = Math.atan2(pose.position[0] - figure.x, pose.position[2] - figure.z) - Math.PI / 2;
        figure.group.position.y = figure.ground - SINK.depth * (1 - up);
      }
      if (rising.t >= HOLE.watch + SINK.seconds + HOLE.close) {
        dropHole(rising.hole);
        rising = null;
        veiled = false;
        onRisen();
      }
    }
    // 2026-12-05: the duel with the character at the player's site, while its conversation is up (not in a cutscene).
    // 2026-12-06 (the owner): and in a practised 3D game (the menu's Minigames), with a figure made for it where nobody stands.
    const practising = practice.on && !cine && !fin;
    if ((duelWanted.on || practising) && !cine && !fin) {
      const standing = figures.get(at);
      const figure = standing?.kind === 'figure' && standing.group.visible ? standing : practising ? sparFigure() : null;
      if (figure !== sparring) dropSparring();
      duel.setOpponent(figure?.group ?? null, { facing: 'x', height: figure?.height ?? 1.85, cloud: duelWanted.on && duelWanted.void && !practising });
    } else { duel.setOpponent(null); dropSparring(); }
    if (sparring) {
      sparring.group.rotation.y = Math.atan2(pose.position[0] - sparring.x, pose.position[2] - sparring.z) - Math.PI / 2;
      sparring.group.position.y = sparring.ground + (reducedMotion ? 0 : FIGURE.bob * Math.sin(clock * 1.3 + sparring.x));
    }
    duel.setActive((duelWanted.on && duelWanted.active || practising) && !cine && !fin);
    duel.setLowered(wordThrow.playing); // the player's sword lowered while words are thrown
    duel.setNear(director.close); // 2026-12-06: and held nearer the eye in a fight
    if (duelWanted.on && duelWanted.down && duel.state.opponent && duel.state.down === null && !duel.state.exchange) duel.play({ down: true });
    duel.update(dt);
    // 2026-12-06 (the owner): a beaten character keeps its slump (down on its knees, bowed) once the duel lets go of it,
    // through the whole of its sinking into the ground; the duel's own reset would stand it up. The sinking figure is
    // no longer among `figures` (setRoad made the markers again).
    for (const figure of [...figures.values(), ...(sinking ? [sinking] : [])]) {
      if (duel.foe?.group === figure.group) { if (duel.state.down !== null) figure.beaten = true; continue; }
      const anim = figure.beaten ? figure.group.userData.duelRig?.anim : null;
      if (!anim) continue;
      const slump = fallenPose(1);
      anim.position.set(slump.x, slump.y, 0);
      anim.rotation.set(0, slump.twist, slump.lean);
    }
    wordThrow.update(dt);
    wordSlash.update(dt);
    clearSight(world.uniforms, { back: cine || fin ? 0 : director.back, foe: duel.foe, camera, heightAt: surface });
    boids.update(dt, camera);
    world.update(dt, camera);
    pipeline.render(world.scene, camera);
    renderSignFaces(renderer, world.scene, camera); // the words on signs, sharp, over the 240-line frame (aesthetic sign.js)
    if (director.arrived && !notified && director.mode !== 'title') {
      notified = true;
      onArrive(director.mode);
    }
  }

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    step(dt);
  }

  const onContextLost = (event) => event.preventDefault();
  canvas.addEventListener('webglcontextlost', onContextLost);
  resize();
  applyView(null);
  raf = requestAnimationFrame(frame);

  return {
    director, camera, world, graph, terrain,
    mushrooms: land.mushrooms, // round 239: the fairy rings standing in this level
    get size() { return { ...size }; },
    setRoad,
    show,
    setTalking(on) { talking = Boolean(on); },
    /** Round 243: whether the figure at the player's site is hidden: a follower of the void who has not come up yet. */
    setVeiled(on) { veiled = Boolean(on); },
    /** The owner (2026-12-05): the cloaked stand-ins (on) or the dressed mannequins (off); the figures standing are made again. */
    setCloaks(on) {
      if ((on === true) === cloaks) return;
      cloaks = on === true;
      roadKey = '';
      if (lastRoad) setRoad(lastRoad);
    },
    /** Round 243: the hole opens at the player's site, is watched, and the figure there rises out of it; then `onRisen`. */
    appear() {
      if (rising) return;
      const [figure, node] = [figures.get(at), graph.node(at)];
      if (!figure || figure.kind !== 'figure' || !node || reducedMotion) { veiled = false; onRisen(); return; }
      rising = { site: at, t: 0, hole: openHole(node) };
    },
    /**
     * Round 255: the descent into the Hollow. The follower at the player's site goes down a hole that stays open and
     * the camera follows it; `skip` (a reload while the conversation below waits) opens on the crack out of black.
     * `onDescended` once the camera holds on the crack.
     */
    descend({ skip = false } = {}) {
      if (cine) return;
      const node = graph.node(at);
      if (!node) { onDescended(); return; }
      const facing = facingAway();
      const [fx, fz] = [facing[0] / Math.hypot(...facing), facing[1] / Math.hypot(...facing)];
      const base = {
        t: 0, site: at, facing, x: node.x, z: node.z, ground: lieOn(node.x, node.z), ready: false,
        qBelowDown: quaternionLooking(new Vector3(), new Vector3(0, -1, 0), new Vector3(fx, 0, fz)),
        qBelowUp: quaternionLooking(new Vector3(), new Vector3(0, 1, 0), new Vector3(-fx, 0, -fz)),
        sky: new Color(...world.uniforms.uFogColor.value.toArray()),
      };
      if (skip) { cine = { ...base, stage: 'load' }; camera.position.set(0, 0, 0); ensureHollow(); return; }
      const ahead = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const forward = Math.hypot(ahead.x, ahead.z) > 0.01 ? new Vector3(ahead.x, 0, ahead.z).normalize() : new Vector3(fx, 0, fz);
      const above = new Vector3(node.x, base.ground + DESCENT.above, node.z);
      const hole = createHole(world.materials, node.x, node.z, lieOn, { radius: DESCENT.hole });
      hole.group.scale.set(0.001, 1, 0.001);
      world.scene.add(hole.group);
      const figure = createFollower(world.materials);
      figure.group.position.set(node.x, base.ground, node.z);
      markers.add(figure.group);
      cine = { ...base, stage: 'follow', hole, figure, p0: camera.position.clone(), q0: camera.quaternion.clone(), qDown: quaternionLooking(above, new Vector3(node.x, base.ground, node.z), forward) };
      loadHollow().catch(() => {});
    },
    /** Round 255: back up from the crack, through the dark, out of the hole into the day; then `onAscended`. */
    ascend() {
      if (!cine || !BELOW.has(cine.stage)) { onAscended(); return; }
      if (cine.figure) { markers.remove(cine.figure.group); cine.figure.group.traverse((object) => object.geometry?.dispose?.()); cine.figure = null; }
      Object.assign(cine, { stage: hollow ? 'untilt' : 'shaftUp', t: 0, qFrom: camera.quaternion.clone() });
      if (!cine.hole) {
        // After a reload the hole was never opened up here: it is, for the way out.
        const hole = createHole(world.materials, cine.x, cine.z, lieOn, { radius: DESCENT.hole });
        world.scene.add(hole.group);
        cine.hole = hole;
      }
    },
    /**
     * Round 256: the finale after the B2 test. The follower at the player's site rises in the T-pose, the camera after
     * it; they turn to the way they came, fly back over `walk` (the journey's site ids, its start first) and go down
     * together into the dark to the broken road. `onFinaleLine` with 'back', 'began', null and 'road' (the narrator) as
     * they come; `onFinaleLanded` once the camera holds on the road. `skip` (a reload during the final conversation)
     * opens on the road out of black.
     */
    finale({ walk = [], skip = false } = {}) {
      if (fin || cine) return;
      const node = graph.node(at);
      const ids = walk.filter((id) => graph.node(id));
      if (!node) { onFinaleLanded(); return; }
      const route = [...(ids.at(-1) === at ? ids : [...ids, at])].reverse();
      const plain = land.plain.terrain;
      // The height flown over: the land as it was, and over a fairy ring's mushroom (taller than the flight's 50 m) its
      // cap, so the flight passes over them.
      const caps = land.mushrooms.map((m) => ({ x: m.x, z: m.z, reach: m.cap + 12, top: terrain.heightAt(m.x, m.z) + m.height + 8 - FINALE_PATH.height }));
      const clearOf = (x, z) => caps.reduce((most, m) => (Math.hypot(x - m.x, z - m.z) < m.reach ? Math.max(most, m.top) : most), -Infinity);
      const path = createFinalePath(route.map((id) => { const site = graph.node(id); return [site.x, site.z]; }), { heightAt: (x, z) => Math.max(plain.heightAt(x, z), plain.waterY, clearOf(x, z)) });
      const first = path.at(0);
      const start = graph.node(route.at(-1)) ?? node;
      fin = { stage: skip ? 'reveal' : 'lift', t: 0, site: at, walk: ids.length ? ids : [at], path, start, x: node.x, z: node.z, ground: lieOn(node.x, node.z), endHeading: [first.dx, first.dz] };
      if (skip) { camera.position.set(0, 0, 0); ensureVoidRoad(); return; }
      // Where they stand once risen: the camera on the path's first point, the follower beside it, both looking away
      // from the way they came (the turn brings them round to it).
      const away = [-first.dx, -first.dz];
      const joined = new Vector3(first.x, first.y, first.z);
      const top = besideAt(joined, away[0], away[1]);
      const turnFrom = Math.atan2(away[1], away[0]);
      // The camera as the player last saw it; if no frame has placed it yet, where the director has it.
      if (!placed) { const pose = director.update(0); camera.position.set(...pose.position); camera.lookAt(...pose.target); }
      fin = { ...fin, away, joined, top, turnFrom, turnBy: Math.PI, p0: camera.position.clone(), q0: camera.quaternion.clone() };
      // The follower rises where it stood, stepping aside from under any mushroom's cap on the way; the camera joins it
      // beside it there.
      const aside = new Vector3();
      for (const m of caps) { const [ox, oz] = [node.x - m.x, node.z - m.z]; const d = Math.hypot(ox, oz); const reach = m.reach - 4; if (d < reach) aside.add(new Vector3((ox / (d || 1)) * (reach - d), 0, (oz / (d || 1)) * (reach - d))); }
      fin.aside = aside;
      // 50 m over the ground there; the flight climbs from it to its own height.
      const rise = fin.ground + FINALE_PATH.height;
      fin.top = new Vector3(node.x + aside.x, rise + top.y - joined.y, node.z + aside.z);
      fin.joined = fin.top.clone().sub(besideAt(new Vector3(), away[0], away[1]));
      fin.climb = Math.max(FINALE.blend, Math.abs(first.y - rise) / FINALE.climb);
      fin.figure = createFollower(world.materials, { pose: 'T' });
      fin.figure.group.position.set(node.x, fin.ground, node.z);
      markers.add(fin.figure.group);
      loadVoidRoad().catch(() => {});
    },
    /** Round 256: after the final conversation's last words: the road fades to black, then `onFinaleEnded`. */
    finaleFade() { if (fin && ['still', 'reveal', 'land'].includes(fin.stage)) Object.assign(fin, { stage: 'fade', t: 0 }); else if (!fin) onFinaleEnded(); },
    /** Round 256: the game is over: back on the road over the ground, at the site, as it was left. */
    finaleHome() { endFinale(); },
    /** Round 256: where the finale is: its stage and seconds in, or null. */
    get finaleStage() { return fin ? { stage: fin.stage, t: fin.t, duration: fin.path?.duration ?? null, length: fin.path?.length ?? null, centroids: fin.path?.controls?.length ?? null, road: Boolean(voidRoad) } : null; },
    /** Round 256: for the console: jump the finale to a stage (to look at it). */
    finaleJump(stage, t = 0) { if (fin) Object.assign(fin, { stage, t }); },
    /** Round 255: for the console and the check script: the camera at `eye` looking at `look` while it holds below (null: the crack shot). */
    peek(eye = null, look = null) { if (cine) cine.peek = eye && look ? { eye: new Vector3(...eye), look: new Vector3(...look) } : null; return hollow?.shot ?? null; },
    /** Round 255: the Hollow's module, fetched ahead (while the follower that leads down is talking). */
    prefetchHollow() { loadHollow().catch(() => {}); },
    /** Round 255: where the descent is: its stage, or null. */
    get below() { return cine ? { stage: cine.stage, t: cine.t, hollow: hollow ? hollow.stats.trees : null } : null; },
    /** Round 194: the source of the tilt (tilt.js's createTilt), or null. */
    setLook(source) { lookSource = source ?? null; },
    /** Round 175: the title screen, far over the site `siteId` (or the landscape's start). */
    setTitle(siteId) {
      const node = graph.node(siteId) ?? graph.node(graph.start);
      if (!node) return;
      director.title(node, { distance: titleDistance(camera.aspect, FOV) });
      // The land under a site the title moved to is another: the sheet is made again round it.
      if (farLand && Math.hypot(farLand.centre.x - node.x, farLand.centre.z - node.z) > 400) { farLand.dispose(); farLand = null; }
    },
    /** Round 175: 0 with the camera on the ground, 1 far over it. */
    get high() { return high; },
    setEncounter({ closed = 0, resolved = false, beatId = null, beatKind = null } = {}) {
      director.engage(resolved ? 1 : Math.min(0.7, closed * 0.35));
      if (beatId !== null && beatId !== talk.beatId) {
        if (!reducedMotion) director.beat(beatKind);
        const figure = figures.get(at);
        if (figure && beatKind !== 'fail' && !reducedMotion) figure.hop = 1;
      }
      talk.beatId = beatId;
    },
    /**
     * 2026-12-05 (the owner): the duel. `on` while the conversation at the player's site is up, `active` while it goes
     * on (the swords drawn); a new `beatId` plays one exchange ({ deflected, struck, won }); `down` shows the character
     * beaten (a duel won before the view was made).
     */
    setDuel({ on = false, active = false, beatId = null, deflected = true, struck = false, won = false, critical = false, primed = false, down = false, weapon = null, pending = false, void: voidFoe = false } = {}) {
      if (weapon) duelWanted.weapon = weapon;
      if (weapon && !practice.on) duel.setWeapon(weapon); // 2026-12-06 (the owner): the class's weapon, the sword or the shuriken
      const fresh = beatId !== null && beatId !== duelWanted.beatId;
      Object.assign(duelWanted, { on: Boolean(on), active: Boolean(active), beatId, down: Boolean(down), pending: Boolean(pending), void: Boolean(voidFoe) }); // pending (2026-12-06): an exchange to come, the camera kept in
      if (on && fresh) {
        const outcome = { deflected, struck, won, critical };
        if (director.back > 0 || wordThrow.playing) heldPlay = outcome; // the dodge after the landing
        else duel.play(outcome);
      }
      if (!on) heldPlay = null;
      duel.setPrimed(on && primed);
    },
    get duel() { return duel.state; },
    /**
     * 2026-12-06 (the owner): a 3D game practised from the menu's Minigames: `on`, with the game's `weapon` (the sword
     * for Word Slash, the shuriken for the 3D Word Pop). The character at the player's site is the opponent, or a figure
     * made for it. Off, the duel's own weapon is back.
     */
    setPractice({ on = false, weapon = null } = {}) {
      Object.assign(practice, { on: Boolean(on), weapon });
      if (on && weapon) duel.setWeapon(weapon);
      else if (!on && duelWanted.weapon) duel.setWeapon(duelWanted.weapon);
    },
    /** Whether a 3D game can be practised here now: the camera stands at a site (not over the title, not in a cutscene). */
    get canPractise() { return Boolean(at) && !cine && !fin && director.arrived && (director.mode === 'hold' || director.mode === 'wander'); },
    get sparring() { return sparring ? { x: sparring.x, z: sparring.z, height: sparring.height } : null; },
    get wordThrow() { return wordThrow; },
    get wordSlash() { return wordSlash; },
    setInsets(next) {
      for (const side of Object.keys(insetTarget)) insetTarget[side] = Math.max(0, Number(next?.[side]) || 0);
      if (!insetsSet) Object.assign(insets, insetTarget);
      insetsSet = true;
    },
    /** Where a site is on the screen, in CSS pixels, or null when it is behind the camera. */
    project(siteId) {
      const node = graph.node(siteId);
      if (!node) return null;
      anchor.set(node.x, node.y + 2.4, node.z).project(camera);
      return anchor.z > -1 && anchor.z < 1 ? [((anchor.x + 1) / 2) * size.width, ((1 - anchor.y) / 2) * size.height] : null;
    },
    /** Round 146: the weather showing now, and a way to hold one still ({ phase, rain, cloud, wind }, or null for the clock's). */
    get weather() { return weather; },
    pinWeather,
    get effects() { return { ...effects.state }; },
    /** Round 244: the flocks ({ size, shape, hue, colour }) and every boid's place, for the playthrough script. */
    get flocks() { return boids.flocks; },
    get boids() { return boids.boids; },
    get boidStats() { return boids.stats; },
    get hunters() { return boids.hunters; }, // round 248
    /** What the scene holds now, for the playthrough script. */
    get stats() { return { frame: { ...director.framing, free: freeRect(insets, size.width, size.height), close: director.close }, mushrooms: rings.triangles, sinking: sinking ? Math.min(1, sinking.t / (HOLE.open + SINK.seconds + HOLE.close)) : null,
      // Round 243: the hole (how far open, 0 to 1, or null), the follower coming up (seconds in, and how far up), and the triangles of the abyss's fog.
      hole: sinking?.hole ? sinking.hole.group.scale.x : rising ? rising.hole.group.scale.x : null,
      rising: rising ? { seconds: rising.t, up: smooth01((rising.t - HOLE.watch) / SINK.seconds), shown: figures.get(rising.site)?.group.visible === true } : null,
      veiled, follower: figures.get(at)?.group.name === 'follower',
      mist: (() => { let n = 0; world.scene.traverse((object) => { if (object.isMesh && object.material?.name === 'mist') n += object.geometry.attributes.position.count / 3; }); return n; })(), chunks: world.chunkCount, triangles: world.triangleCount, ruins: [...ruins].map(([id, ruin]) => (ruin ? { id, x: ruin.site.x, z: ruin.site.z, scale: ruin.site.scale, shown: ruin.group.visible } : { id, placed: false })), figures: figures.size, looks: [...figures.values()].map((figure) => figure.group.name), props: [...figures.entries()].filter(([, figure]) => figure.prop).map(([site, figure]) => [site, figure.prop]), tracks: tracks.length, mode: director.mode, high, farTiles: farLand?.built ?? 0, highClouds: effects.state.highClouds }; },
    resize,
    step,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      unpin();
      farLand?.dispose();
      dropHollow(); spores.dispose(); daylight.geometry.dispose(); daylight.material.dispose(); // round 255
      endFinale(); blackSheet.geometry.dispose(); blackSheet.material.dispose(); // round 256
      wordThrow.dispose();
      wordSlash.dispose();
      dropSparring();
      duel.dispose();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      world.scene.traverse((object) => {
        object.geometry?.dispose?.();
        for (const material of [].concat(object.material ?? [])) material.dispose?.();
      });
      for (const texture of Object.values(world.textures ?? {})) texture?.dispose?.();
      pipeline.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
