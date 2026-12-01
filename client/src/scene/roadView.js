// Round 144: the three.js host of The Journey 2. It owns the renderer, the endless level from
// @parallang/aesthetic and the PS1 pipeline, keeps the ground around the camera built (and nothing else), shows who
// stands at the sites near the player as plain stand-ins, lays a track along the ways, and moves the camera as the
// road's director says. Loaded lazily, as the dungeon's host is.
//
// The landscape and its graph are the server's own functions (server/src/road/terrain.js and graph.js), bundled
// here: the seed the server sends, and from round 213 the pulls (pulls.js), are all the client needs to stand on the
// same ground.
import { CircleGeometry, Color, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { ENDLESS, atmosphereFor, chunkHeightAt, createCairn, createEndlessWorld, createFollower, createHole, createLandmark, createMushrooms, createPS1Pipeline, createStandIn, createTrack, createWeatherEffects, loadModels } from '@parallang/aesthetic';
import { landOf } from '../land.js';
import { clearOfWays } from './wayClearance.js';
import { currentWeather, onWeatherPin, pinWeather } from './weatherClock.js';
import { createRoadDirector, titleDistance } from './roadDirector.js';
import { freeRect } from './insets.js';
import { createFarLand } from './farLand.js';
import { travelLine } from './roadPath.js';
import { createBoids, createSpores } from '@parallang/aesthetic'; // round 244; round 255: the spores of the way down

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
const quaternionLooking = (eye, target, up) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, target, up));
// The owner (2026-12-01): 2.5 by default; the developer's setting (`parallang.hollowSpread`: 1, 2 or 2.5) overrides it.
export const HOLLOW_SPREAD = 2.5;
const hollowSpread = () => { try { const value = Number(globalThis.localStorage?.getItem('parallang.hollowSpread')); return [1, 2, 2.5].includes(value) ? value : HOLLOW_SPREAD; } catch { return HOLLOW_SPREAD; } };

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
export function createRoadView(canvas, { seed, spacing = 1, pulled = [], onArrive = () => {}, onRisen = () => {}, onThunder = () => {}, onDescended = () => {}, onAscended = () => {}, reducedMotion = false, now = () => Date.now() } = {}) {
  // Round 213 (issue #23): the land with the pulls the learner has watched; a new pull is a new view.
  const land = landOf(seed, pulled, spacing); // round 255: the graph's spacing
  const { terrain, graph } = land;
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  // Round 192: the level's trees and undergrowth keep off the ways (wayClearance.js); the graph and the camera keep the terrain as it is.
  const world = createEndlessWorld({ terrain: clearOfWays(terrain, graph, ENDLESS.chunk), seed: 7 });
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
  // Round 146: the time of day and the weather (server/src/road/weather.js: the same clock and seed give the server
  // the same sky). The light is set a few times a second; the rain, the stars and the rest every frame.
  const effects = createWeatherEffects(world, { terrain, reducedMotion });
  // Round 244: flocks of boids, slow, round the camera; they keep off the ground, the trees and the mushrooms.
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
  // complete (the server has put a cairn there); the figure sinking as the player walks on ({ group, site, ground, t,
  // cairn }); and the walk that waits for it ({ points, node }).
  let kept = null;
  let sinking = null;
  let waiting = null;
  // Round 243: the hole a character goes down through lies on the ground as the chunk's mesh has it, or on the water
  // over it. `rising` is a follower of the void coming up at the player's site ({ site, t, hole }), and
  // `veiled` hides the figure there until it has.
  const lieOn = (x, z) => Math.max(chunkHeightAt(terrain, x, z), terrain.waterAt?.(x, z) ?? terrain.waterY);
  const openHole = (node) => { const hole = createHole(world.materials, node.x, node.z, lieOn); hole.group.scale.set(0.001, 1, 0.001); world.scene.add(hole.group); return hole; };
  const dropHole = (hole) => { if (!hole) return; world.scene.remove(hole.group); hole.group.traverse((object) => object.geometry?.dispose?.()); };
  // How far open a hole is, `t` seconds in, when what passes through it takes from `from` to `to`.
  const holeShare = (t, to) => Math.min(smooth01(t / HOLE.open), 1 - smooth01((t - to) / HOLE.close));
  // Round 245: the follower of the boids is the follower's figure dressed for a safari.
  const figureOf = (who) => (who.kind === 'void' ? createFollower(world.materials) : who.kind === 'boids' ? createFollower(world.materials, { look: 'safari' }) : createStandIn(world.materials, { hue: who.hue }));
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

  function resize() {
    const width = Math.max(1, canvas.clientWidth || canvas.width || 1);
    const height = Math.max(1, canvas.clientHeight || canvas.height || 1);
    if (width === size.width && height === size.height) return;
    Object.assign(size, { width, height });
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    pipeline.resize();
    if (director.mode === 'title') director.setTitleDistance(titleDistance(camera.aspect, FOV));
  }

  function applyView(dt) {
    for (const side of Object.keys(insets)) insets[side] = dt === null ? insetTarget[side] : easeTo(insets[side], insetTarget[side], dt, 0.35);
    const free = freeRect(insets, size.width, size.height);
    camera.setViewOffset(size.width, size.height, size.width / 2 - free.centreX, size.height / 2 - free.centreY, size.width, size.height);
  }

  const dropMarkers = () => {
    for (const child of [...markers.children]) {
      if (child === sinking?.group || child === cine?.figure?.group) continue; // round 255: nor the descent's follower
      markers.remove(child);
      child.traverse((object) => object.geometry?.dispose?.());
    }
    figures = new Map();
    tracks = [];
  };

  // The markers of the sites the server names: a stand-in where somebody waits (the site the player is at, while its
  // conversation is open, and every site of the frontier), a cairn where a conversation was finished, and a track
  // along each way of the trail and to each site ahead.
  function setRoad(road) {
    if (!road) return;
    lastRoad = road;
    const key = JSON.stringify([road.at, road.step, Boolean(road.current), road.frontier.map((site) => site.id), road.trail.length]);
    const previousAt = at;
    at = road.at;
    if (key === roadKey) return;
    roadKey = key;
    // Round 211: moving on from a site whose conversation was completed keeps its figure, to sink before the walk.
    if (kept && kept.site !== road.at) {
      const left = figures.get(kept.site);
      if (left?.kind === 'figure' && kept.site === previousAt && road.cleared.includes(kept.site) && !reducedMotion && !sinking) sinking = { group: left.group, site: kept.site, ground: left.ground, t: 0, cairn: null, hole: openHole(graph.node(kept.site)) };
      kept = null;
    }
    if (road.current) kept = road.current.part === 'hollow' ? null : { site: road.at, hue: road.current.character.hue, kind: road.current.kind }; // round 255: the follower below is not left standing up here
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
    if (road.current) place(road.at, figureOf({ kind: road.current.kind, hue: road.current.character.hue }), 'figure');
    else if (kept) place(kept.site, figureOf(kept), 'figure'); // round 211: complete, still there
    // Round 160: a site ahead that is a legacy dungeon's node shows the dungeon's gate, not a figure.
    for (const site of road.frontier) place(site.id, site.offer.dungeon ? createLandmark(world.materials) : figureOf({ kind: site.offer.kind === 'boids' ? 'boids' : 'figure', hue: site.offer.character.hue }), site.offer.dungeon ? 'landmark' : 'figure');
    for (const id of road.cleared) place(id, createCairn(world.materials), 'cairn');
    // The cairn where the figure sinks comes up once it is gone.
    if (sinking) { const cairn = figures.get(sinking.site); if (cairn?.kind === 'cairn') { cairn.group.visible = false; sinking.cairn = cairn; } }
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
  }

  // Round 194: where the phone's tilt comes from (setLook), or null, as the dungeon's host has it.
  let lookSource = null;

  // Round 211: the sunk figure is thrown away, its cairn shown, and a walk that waited for it set off.
  function endSink() {
    if (!sinking) return;
    markers.remove(sinking.group);
    sinking.group.traverse((object) => object.geometry?.dispose?.());
    dropHole(sinking.hole);
    if (sinking.cairn) sinking.cairn.group.visible = true;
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
      .then(({ createHollow }) => new Promise((resolve) => { setTimeout(() => resolve(disposed ? null : createHollow({ graph, at: site, facing, uniforms: world.uniforms, spread: hollowSpread() })), 0); }))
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
  function belowStep(dt) {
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
    const velocity = dt > 0 ? (camera.position.y - before) / dt : 0;
    if (spores.object.parent !== scene) { spores.object.parent?.remove(spores.object); scene.add(spores.object); }
    spores.update(dt, camera, velocity);
    if (camera.near !== 0.3 || camera.far !== 4000) { Object.assign(camera, { near: 0.3, far: 4000 }); camera.updateProjectionMatrix(); }
    pipeline.render(scene, camera);
  }

  function step(dt) {
    clock += dt;
    resize();
    applyView(dt);
    if (cine && BELOW.has(cine.stage)) { belowStep(dt); return; } // round 255: under the ground the road is paused
    const engaged = talking || Boolean(sinking) || Boolean(rising) || Boolean(cine); // round 211: the camera stays on a sinking figure
    if (!engaged && director.arrived && director.mode === 'hold' && !reducedMotion) director.wander();
    if (engaged && director.mode === 'wander') director.face();
    director.look(lookSource?.look); // round 194: tilt to look, at a hold
    // Round 247: the default view holds the figure, its ground and the sky in what no panel covers.
    director.frame({ share: freeRect(insets, size.width, size.height).height / size.height, tilt: Boolean(lookSource) });
    const pose = director.update(dt);
    // Round 255: on the surface the descent's and the rise's camera has the shot.
    const scripted = cine ? surfacePose(dt, pose) : null;
    if (cine && BELOW.has(cine.stage)) return; // the cut into the shaft: drawn from the next frame on
    if (scripted) { camera.position.copy(scripted.position); camera.quaternion.copy(scripted.quaternion); }
    else { camera.position.set(...pose.position); camera.lookAt(...pose.target); }
    // Round 175: how high the camera is over what it looks at, and how far from it: the fog and the clip planes
    // stand back with it (on the ground the sky's own fog is the farther, so nothing changes in play).
    const distance = Math.hypot(pose.position[0] - pose.target[0], pose.position[1] - pose.target[1], pose.position[2] - pose.target[2]);
    high = smooth01((pose.position[1] - terrain.heightAt(pose.target[0], pose.target[2]) - HIGH.from) / (HIGH.full - HIGH.from));
    const [near, far] = [Math.max(0.3, distance * HIGH.clipNear), Math.max(900, distance * HIGH.clipFar)];
    if (camera.near !== near || camera.far !== far) Object.assign(camera, { near, far });
    // Only the ground around the camera exists, or, with a high camera, round what it looks at. A few chunks a frame
    // keep a glide ahead of the fog.
    const [sx, sz] = high > 0.02 ? [pose.target[0], pose.target[2]] : [pose.position[0], pose.position[2]];
    world.streamTo(sx, sz, world.chunkCount < 9 ? 6 : 2);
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
    if (effects.update(weather, dt, camera).flash) onThunder();
    for (const [id, figure] of figures) {
      const away = Math.hypot(pose.position[0] - figure.x, pose.position[2] - figure.z);
      figure.group.visible = away < ENDLESS.fog.far + 20 && figure !== sinking?.cairn; // round 211: its cairn waits
      // Round 243: a follower who has not come up yet is not there; one coming up is moved below.
      if (id === at && figure.kind === 'figure' && (veiled || rising?.site === id || cine)) { figure.group.visible = false; continue; } // round 255: the descent's own figure stands in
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
    boids.update(dt, camera);
    world.update(dt, camera);
    pipeline.render(world.scene, camera);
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
    get stats() { return { frame: { ...director.framing, free: freeRect(insets, size.width, size.height) }, mushrooms: rings.triangles, sinking: sinking ? Math.min(1, sinking.t / (HOLE.open + SINK.seconds + HOLE.close)) : null,
      // Round 243: the hole (how far open, 0 to 1, or null), the follower coming up (seconds in, and how far up), and the triangles of the abyss's fog.
      hole: sinking?.hole ? sinking.hole.group.scale.x : rising ? rising.hole.group.scale.x : null,
      rising: rising ? { seconds: rising.t, up: smooth01((rising.t - HOLE.watch) / SINK.seconds), shown: figures.get(rising.site)?.group.visible === true } : null,
      veiled, follower: figures.get(at)?.group.name === 'follower',
      mist: (() => { let n = 0; world.scene.traverse((object) => { if (object.isMesh && object.material?.name === 'mist') n += object.geometry.attributes.position.count / 3; }); return n; })(), chunks: world.chunkCount, triangles: world.triangleCount, figures: figures.size, tracks: tracks.length, mode: director.mode, high, farTiles: farLand?.built ?? 0, highClouds: effects.state.highClouds }; },
    resize,
    step,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      unpin();
      farLand?.dispose();
      dropHollow(); spores.dispose(); daylight.geometry.dispose(); daylight.material.dispose(); // round 255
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
