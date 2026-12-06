// 2026-12-05 (the owner): Word Pop in 3D, an experiment (Settings, off unless switched on), played while a reply is on
// its way in a duel. The word to hit is painted on a placard hung round the character's neck; three small painted
// boards (aesthetic sign.js) rest at the bottom of the screen, each with a translation, one right. The player takes
// one up, and flicks it at the character: it flies, turning like a shuriken, and a board spun while held (the thumb
// circling, as in round 237's curveballs) curves in flight. There are no bank shots: nothing to rebound off.
//
// The right board home on the placard is a hit: it sticks, the character flinches, and new words come. Any other
// throw is a miss: a wrong board knocks off the placard or the character and drops, a short one falls in the grass,
// a wild one flies past. A missed board comes back to the hand. Once the reply has come, the next throw is the last:
// hit or miss, the game ends with it. A hit costs the character one more heart (once an answer: the page sends it).
//
// 2026-12-06 (the owner): for the Ninja (the duel's weapon the shuriken) the boards are shurikens, each word on a round
// seal over its hub (aesthetic sign.js, kind 'star'); they are thrown the same way.
// 2026-12-06 (the owner), later: a miss (a wrong word, a short or a wide throw) lets the character's blow through: it
// lunges and the player is hit (the duel's own wound, a red flash). The page sends one wound an answer (half a heart).
//
// How a flick becomes a throw: the board flies where the flick points at the height of the placard on the screen,
// and the flick's speed is the throw's: a slow flick falls short, a fast one flies flat. The spin pulls it sideways.
import { Group, Quaternion, Raycaster, Vector2, Vector3 } from 'three';
import { createSign } from '@parallang/aesthetic';
import { deal, spinOf, stackOf, usableWords } from '../wordPop.js';
import { DUEL_WIND } from './duel.js';

export const WORD_THROW = Object.freeze({
  rest: Object.freeze({ depth: 0.8, across: Object.freeze([0.19, 0.5, 0.81]), down: 0.86, share: 0.27, tilt: -0.3 }),
  heldTop: 0.45, // a held board stays below this share of the screen's height,
  belowPlacard: 40, // and this many pixels below the placard on the screen
  minFlick: 320, // pixels a second: slower, the board is set down, not thrown
  fullFlick: 760, // from here a throw reaches the character; slower ones fall short in proportion
  speed: Object.freeze([6.5, 15]), // metres a second
  perFlick: 0.0105, // metres a second for each pixel a second of the flick
  gravity: 3.2, // a painted board floats a little
  baseSpin: 12, // radians a second every thrown board turns, like a shuriken
  spinShow: 1.5, // and faster with the thumb's spin
  curveK: 0.75, // sideways pull, metres a second squared for each radian a second of spin
  spinDecay: 0.6,
  curveMin: 0.12, // radians the spin has turned the path by: from this a hit is a curveball
  back: 0.45, // seconds a missed board takes back to the hand
  lie: 0.4, // seconds a missed board lies or tumbles before it comes back
  // 2026-12-06 (the owner's playtest): in the default look a throw that passes beside the character fades out in
  // this many seconds, so its seal (drawn over everything) does not drift over the character's body behind it.
  behind: 0.06,
  between: 0.75, // seconds from a hit to the next words
  ending: 0.6,
  // At 1.85 m tall: width; height up the figure; out in front. Wide, so its word can be read from where the player
  // stands (the owner, later on 2026-12-05: legible first).
  // 2026-12-06 (the owner): 0.82 m in place of 1.08 m, because the camera now steps in to about 3.4 m for the game
  // (roadDirector's ROAD_CAMERA.duel), where 1.08 m hid the character; then, the owner, half that again: 0.41 m.
  // 2026-12-06 (the owner): the width is for the eye `near` metres away (the fight's step in). Further off (the Ninja leaps
  // back to 9 m, leap.js) it grows with the distance, so it stays the size on the screen it is at `near` (1.08 m at 9 m,
  // its width before the step in), and its word stays legible.
  placard: Object.freeze({ width: 0.41, at: 0.6, out: 0.24, near: 3.4 }),
  body: 0.26, // half the width of the character, at 1.85 m, for a board that hits it beside the placard
  // 2026-12-06 (the owner): the default look. The word is in a grey box over the character's head (`screen`: its width
  // and its gap above the head, at 1.85 m, for the eye `placard.near` away, growing with the distance as the placard
  // does), and the target is the character itself (`seen`). The old look (the placard on the chest, the placard the
  // target) is a switch of developer mode.
  // `at`: the height up the figure the throws are aimed at and arrive at (a flick aims across, not up): the chest, where
  // the figure is widest, not the placard's height (the waist, narrow, with gaps by the arms).
  screen: Object.freeze({ width: 0.62, above: 0.1, at: 0.72 }),
  // 2026-12-06 (the owner), later: the target as it is seen. Where the shuriken reaches the character, the screen around
  // it is sampled on a grid of `grid` by `grid` points (rays from the eye): of the points that fall on the shuriken, the
  // share that also fall on the character's figure is how much of it is on the character. More than `on` is on it.
  seen: Object.freeze({ grid: 14, on: 0.5 }),
  // 2026-12-06: the distance from the eye to the placard the throw's numbers were made for (the camera at 6.5 m). A
  // throw at another distance (the camera steps in to about 3.4 m for the game) scales its speed, gravity, curve and
  // the margin of a wide miss by that distance over this, so a flick does on the screen what it did at 6.5 m.
  depth: 6.26,
});

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };

/**
 * Where a flick from `from` (pixels) at `flick` ({ vx, vy } pixels a second) points at the screen's height `targetY`:
 * the point it reaches there, or null when it does not go up the screen.
 */
export function aimPoint(from, flick, targetY) {
  if (!(flick.vy < 0) || !(targetY < from.y)) return null;
  const k = (targetY - from.y) / flick.vy;
  return { x: from.x + flick.vx * k, y: targetY };
}

/** How far towards its aim a flick of `speed` pixels a second carries (1 is all the way). */
export const reachOf = (speed) => (speed >= WORD_THROW.fullFlick ? 1 : 0.35 + 0.65 * clamp((speed - WORD_THROW.minFlick) / (WORD_THROW.fullFlick - WORD_THROW.minFlick), 0, 1));

/** The throw's speed in metres a second for a flick of `speed` pixels a second. */
export const throwSpeed = (speed) => clamp(speed * WORD_THROW.perFlick, WORD_THROW.speed[0], WORD_THROW.speed[1]);

/** The velocity that carries a board from `from` to `to` at `speed` under gravity along -`up` (a Vector3). */
export function launchVelocity(from, to, speed, up = new Vector3(0, 1, 0), gravity = WORD_THROW.gravity) {
  const d = new Vector3().subVectors(to, from);
  const t = Math.max(0.05, d.length() / speed);
  return d.multiplyScalar(1 / t).addScaledVector(up, 0.5 * gravity * t);
}

/**
 * One step of a board's flight: gravity, and the spin's sideways pull along `right` (the camera's right, flat). The
 * board's { pos, vel, spin, angle, curve } change in place; `curve` adds up the radians its heading turned.
 */
export function flightStep(board, dt, right, gravity = WORD_THROW.gravity) {
  const k = board.k ?? 1; // 2026-12-06: the throw's scale (WORD_THROW.depth)
  const pull = WORD_THROW.curveK * board.spin * k;
  const speed = Math.max(0.5, board.vel.length());
  board.vel.y -= gravity * k * dt;
  board.vel.addScaledVector(right, pull * dt);
  board.pos.addScaledVector(board.vel, dt);
  board.curve += Math.abs((pull * dt) / speed);
  board.angle += (Math.sign(board.spin || 1) * WORD_THROW.baseSpin + board.spin * WORD_THROW.spinShow) * dt;
  board.spin *= Math.exp(-WORD_THROW.spinDecay * dt);
  return board;
}

/** Whether the point (x, y) lies inside any of the flat triangles [ax, ay, bx, by, cx, cy], either way round. */
export function insideAny(triangles, x, y) {
  for (const [ax, ay, bx, by, cx, cy] of triangles) {
    const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
    const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
    const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
    if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true;
  }
  return false;
}

/** The share of the way from a point `was` in front of a plane to one `side` behind it (signed distances), or null. */
export function crossing(was, side) {
  return was > 0 && side <= 0 ? was / (was - side) : null;
}

/** The placard with `text` hung on the chest of `foe` (the duel's: { anim, height }); its face towards the player. */
export function hangPlacardOn(foe, materials, text) {
  const scale = foe.height / 1.85;
  const sign = createSign(materials, { text, width: WORD_THROW.placard.width * scale, kind: 'target' });
  sign.group.position.set(WORD_THROW.placard.out * scale, WORD_THROW.placard.at * foe.height, 0);
  sign.group.rotation.y = Math.PI / 2; // its face (+z) to the rig's +x, towards the player
  foe.anim.add(sign.group);
  return sign;
}

/** 2026-12-06 (the owner): the grey box with `text` over the head of `foe`, its face towards the player. */
export function hangScreenOn(foe, materials, text) {
  const scale = foe.height / 1.85;
  const sign = createSign(materials, { text, width: WORD_THROW.screen.width * scale, kind: 'screen' });
  sign.group.position.set(0, foe.height + WORD_THROW.screen.above * scale, 0);
  sign.group.rotation.y = Math.PI / 2;
  foe.anim.add(sign.group);
  return sign;
}

/**
 * 2026-12-06 (the owner): where the word to answer is shown: the grey box over the head (the default), or with
 * `classic` the placard on the chest. Returns { sign, anchor }: `anchor` is the placard's place on the chest (the
 * placard itself, or an empty group there), whose plane the throws are aimed at and cross.
 */
export function showWordOn(foe, materials, text, { classic = false } = {}) {
  if (classic) { const sign = hangPlacardOn(foe, materials, text); return { sign, anchor: sign.group }; }
  const scale = foe.height / 1.85;
  const anchor = new Group();
  anchor.name = 'word-throw-anchor';
  anchor.position.set(WORD_THROW.placard.out * scale, WORD_THROW.screen.at * foe.height, 0);
  anchor.rotation.y = Math.PI / 2;
  foe.anim.add(anchor);
  return { sign: hangScreenOn(foe, materials, text), anchor };
}

/** A new game of `words` (the Spellbook's), or null when there are not three to make one of. */
export function newThrow({ words, seen = {}, random = Math.random } = {}) {
  const deck = usableWords(words);
  if (deck.length < 3) return null;
  const game = { deck, stack: stackOf(deck, seen), last: null, round: 0, popped: 0, phase: 'play', wait: 0, hits: 0, wounds: 0, throws: 0, curves: 0, ready: false, done: false, prompt: null, options: [], popIds: [] };
  return dealThrow(game, random) ? game : null;
}

/** New words: the prompt for the placard and three answers (wordPop.js's choice of words and wrong answers). */
export function dealThrow(game, random = Math.random) {
  const pop = { deck: game.deck, stack: game.stack, last: game.last, round: game.round, popped: game.popped, width: 360, height: 640, options: [] };
  if (!deal(pop, random)) return null;
  game.prompt = { id: pop.prompt.id, text: pop.prompt.text, sense: pop.prompt.sense };
  game.options = pop.options.map((option) => ({ id: option.id, text: option.text, right: option.right }));
  game.last = pop.last;
  game.round = pop.round;
  game.phase = 'play';
  return game;
}

/** The word shown goes to the bottom of the stack: the others come before it again. */
export function toBottom(game) {
  const done = game.stack.find((word) => word.id === game.prompt.id);
  if (done) game.stack = [...game.stack.filter((word) => word !== done), done];
}

/** A hit: the word goes to the bottom of the stack (round 232), and is counted. */
export function scoreHit(game, curved) {
  game.hits += 1;
  game.popped += 1;
  if (curved) game.curves += 1;
  toBottom(game);
  game.popIds.push(game.prompt.id);
}

/**
 * The game in a view. `duel` is the view's (scene/duel.js: the character's rig and its flinch). `canvasRect()` gives
 * the canvas's place on the page. Pointer events come in page pixels.
 *
 *   start({ words, seen, onEvent })  a new game; false when there are not three words
 *   setReady(on)                     the reply has come: the next throw is the last
 *   pointer(kind, x, y, t, id)       'down', 'move', 'up' or 'cancel'
 *   throwAt(index)                   a board thrown straight at the placard (a keyboard, a screen reader, the checks)
 *   stop()                           all of it taken away at once
 *   update(dt)                       once a frame, after the duel
 *   state                            for the page and the checks: the boards and the placard on the screen
 */
export function createWordThrow({ scene, camera, materials, duel, canvasRect }) {
  const root = new Group();
  root.name = 'word-throw';
  scene.add(root);
  let game = null;
  let onEvent = () => {};
  let boards = [];
  let placard = null; // { sign, anchor, foe, pulse, size }
  let classic = false; // 2026-12-06: the old look (the placard on the chest, the placard the target)
  let ending = null;
  let grip = null; // { index, pointer, samples, path, dx, dy }
  let random = Math.random;
  const v = new Vector3();
  const w = new Vector3();
  const q = new Quaternion();
  const flat = { right: new Vector3(), up: new Vector3(0, 1, 0), forward: new Vector3() };

  const rect = () => canvasRect?.() ?? { left: 0, top: 0, width: 1, height: 1 };
  // Page pixels at `depth` metres in front of the camera, in the world.
  function unproject(x, y, depth, out) {
    const r = rect();
    out.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2, 0.5).applyMatrix4(camera.projectionMatrixInverse);
    out.multiplyScalar(depth / -out.z);
    return out.applyMatrix4(camera.matrixWorld);
  }
  function project(point) {
    const r = rect();
    v.copy(point).project(camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, behind: v.z > 1 };
  }
  const restOf = (index, out) => {
    const r = rect();
    return unproject(r.left + WORD_THROW.rest.across[index] * r.width, r.top + WORD_THROW.rest.down * r.height, WORD_THROW.rest.depth, out);
  };
  const boardWidth = () => {
    const r = rect();
    const a = unproject(r.left, r.top + r.height / 2, WORD_THROW.rest.depth, new Vector3());
    const b = unproject(r.left + r.width, r.top + r.height / 2, WORD_THROW.rest.depth, new Vector3());
    return a.distanceTo(b) * WORD_THROW.rest.share;
  };

  function hangPlacard() {
    const foe = duel.foe;
    return foe ? { ...showWordOn(foe, materials, game.prompt.text, { classic }), foe, pulse: Infinity } : null;
  }
  function dropPlacard() {
    if (!placard) return;
    placard.sign.group.parent?.remove(placard.sign.group);
    if (placard.anchor !== placard.sign.group) placard.anchor.parent?.remove(placard.anchor);
    placard.sign.dispose();
    placard = null;
  }
  function dealBoards() {
    for (const board of boards) { root.remove(board.sign.group); board.sign.dispose(); }
    const width = boardWidth();
    boards = game.options.map((option, index) => {
      const sign = createSign(materials, { text: option.text, width, kind: duel.weapon === 'shuriken' ? 'star' : 'puck' }); // 2026-12-06: the Ninja's answers are shurikens
      root.add(sign.group);
      return { ...option, index, sign, state: 'rest', pos: restOf(index, new Vector3()), vel: new Vector3(), from: new Vector3(), spin: 0, angle: 0, curve: 0, t: 0, enter: 0 };
    });
    placard?.sign.setText(game.prompt.text);
  }

  function frameAxes() {
    camera.updateMatrixWorld();
    flat.forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    flat.forward.y = 0;
    flat.forward.normalize();
    flat.right.crossVectors(flat.forward, flat.up).normalize();
  }

  // The placard's middle (or its place on the chest) and the way it faces, in the world.
  // The share of the figure's height the aim point is at (the placard's, or the chest's in the default look).
  const aimShare = () => (classic ? WORD_THROW.placard.at : WORD_THROW.screen.at);
  function placardFrame(centre, normal) {
    placard.anchor.updateWorldMatrix(true, false);
    centre.setFromMatrixPosition(placard.anchor.matrixWorld);
    normal.set(0, 0, 1).applyQuaternion(placard.anchor.getWorldQuaternion(q)).normalize();
  }

  // 2026-12-06 (the owner), later: the share of the shuriken `board` (placed at `at`) that is seen on the character's
  // figure: rays from the eye through a grid over the shuriken's place on the screen, those that touch the shuriken,
  // and of them those that touch the figure too. The figure is the character's own meshes (the duel's `body`), without
  // its sword, the word over its head or anything it carries.
  const caster = new Raycaster();
  caster.layers.enableAll();
  const ndc = new Vector2();
  function figureMeshes(foe) {
    const meshes = [];
    const from = foe.body ?? foe.anim;
    from.updateWorldMatrix(true, true);
    from.traverseVisible((object) => {
      if (!object.isMesh) return;
      for (let o = object; o && o !== from; o = o.parent) if (o.name === 'duel-sword' || o.name === 'word-throw-anchor' || o.name === 'figure-ground' || o.name?.startsWith('sign-') || o.name?.startsWith('prop:')) return;
      meshes.push(object);
    });
    return meshes;
  }
  /** The figure's triangles on the screen (-1..1, flat [ax, ay, bx, by, cx, cy] each) that overlap the box given. */
  function trianglesOnScreen(meshes, x0, x1, y0, y1) {
    const near = [];
    for (const mesh of meshes) {
      const position = mesh.geometry?.attributes?.position;
      if (!position) continue;
      const flat = new Float32Array(position.count * 2);
      const ahead = new Uint8Array(position.count);
      for (let k = 0; k < position.count; k += 1) {
        v.fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld).project(camera);
        flat[2 * k] = v.x; flat[2 * k + 1] = v.y; ahead[k] = v.z < 1 ? 1 : 0;
      }
      const index = mesh.geometry.index;
      const count = index ? index.count : position.count;
      for (let t = 0; t + 2 < count; t += 3) {
        const a = index ? index.getX(t) : t;
        const b = index ? index.getX(t + 1) : t + 1;
        const c = index ? index.getX(t + 2) : t + 2;
        if (!(ahead[a] && ahead[b] && ahead[c])) continue;
        const ax = flat[2 * a]; const ay = flat[2 * a + 1]; const bx = flat[2 * b]; const by = flat[2 * b + 1]; const cx = flat[2 * c]; const cy = flat[2 * c + 1];
        if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(ay, by, cy) < y0 || Math.min(ay, by, cy) > y1) continue;
        near.push([ax, ay, bx, by, cx, cy]);
      }
    }
    return near;
  }
  function seenOn(board, at) {
    const keep = board.pos.clone();
    board.pos.copy(at);
    place(board);
    board.pos.copy(keep);
    const group = board.sign.group;
    group.updateWorldMatrix(true, true);
    const star = [];
    group.traverse((object) => { if (object.isMesh) star.push(object); });
    const figure = figureMeshes(placard.foe);
    // The shuriken's square on the screen, in the camera's -1..1 coordinates.
    const half = (board.sign.width / 2) * 1.05;
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      v.set(a * half, b * half, 0).applyMatrix4(group.matrixWorld).project(camera);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    const n = WORD_THROW.seen.grid;
    // 2026-12-06 (the owner's playtest: a hitch on a phone at the moment of impact): the figure's triangles are put on
    // the screen once, those near the shuriken kept, and each point of the grid on the shuriken is tested against them.
    const near = trianglesOnScreen(figure, x0, x1, y0, y1);
    let onStar = 0;
    let onBoth = 0;
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        ndc.set(x0 + ((i + 0.5) / n) * (x1 - x0), y0 + ((j + 0.5) / n) * (y1 - y0));
        caster.setFromCamera(ndc, camera);
        if (caster.intersectObjects(star, false).length === 0) continue;
        onStar += 1;
        if (insideAny(near, ndc.x, ndc.y)) onBoth += 1;
      }
    }
    // For the checks: the shuriken, the figure and the camera as they were at that moment.
    const pose = { star: group.matrixWorld.toArray(), figure: figure.map((mesh) => ({ uuid: mesh.uuid, matrix: mesh.matrixWorld.toArray() })), camera: { world: camera.matrixWorld.toArray(), projection: camera.projectionMatrix.toArray() } };
    return { share: onStar > 0 ? onBoth / onStar : 0, rays: onStar, pose };
  }
  let landing = null; // the last throw that reached the character: { share, on, x, y } (for the checks)

  function launch(board, flickSpeed, aim) {
    const centre = new Vector3();
    const normal = new Vector3();
    placardFrame(centre, normal);
    const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld);
    // The aim, on the plane through the placard square to the camera's view.
    const toward = unproject(aim.x, aim.y, 1, new Vector3()).sub(eye).normalize();
    const look = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const depth = new Vector3().subVectors(centre, eye).dot(look) / Math.max(0.05, toward.dot(look));
    const target = eye.clone().addScaledVector(toward, depth);
    board.k = Math.min(1.5, Math.max(0.3, new Vector3().subVectors(centre, eye).dot(look) / WORD_THROW.depth)); // 2026-12-06
    // A flick too weak to reach lands on the ground that share of the way there.
    const reach = reachOf(flickSpeed);
    if (reach < 1) {
      target.sub(board.pos).multiplyScalar(reach).add(board.pos);
      target.y = centre.y - aimShare() * placard.foe.height;
    }
    board.vel.copy(launchVelocity(board.pos, target, throwSpeed(flickSpeed) * board.k, undefined, WORD_THROW.gravity * board.k));
    board.state = 'flying';
    board.crossed = false;
    board.side = null;
    board.t = 0;
    board.curve = 0;
    game.throws += 1;
  }

  function miss(board, how) {
    board.state = how === 'knocked' ? 'tumbling' : 'lying';
    board.t = 0;
    game.wounds += 1;
    if (duel.foe) duel.play({ deflected: false, from: DUEL_WIND }); // the character's blow gets through
    onEvent({ kind: 'miss', how, text: board.text, first: game.wounds === 1 });
    if (game.ready) end();
  }
  function end() {
    if (game.phase === 'ending') return;
    game.phase = 'ending';
    ending = 0;
  }

  function hit(board, at) {
    board.state = 'stuck';
    board.t = 0;
    board.pos.copy(at);
    const curved = board.curve >= WORD_THROW.curveMin;
    scoreHit(game, curved);
    placard.pulse = 0;
    duel.flinch?.(at);
    onEvent({ kind: 'hit', text: game.prompt.text, answer: board.text, curve: curved, first: game.hits === 1 });
    game.phase = 'between';
    game.wait = WORD_THROW.between;
    for (const other of boards) if (other !== board && other.state !== 'gone') { other.state = 'leaving'; other.t = 0; }
  }

  function stepBoard(board, dt) {
    board.t += dt;
    if (board.crossed) board.behind = (board.behind ?? 0) + dt;
    board.enter = Math.min(1, board.enter + dt / 0.3);
    if (board.state === 'rest' || board.state === 'held') {
      if (board.state === 'rest') restOf(board.index, board.pos);
      board.angle *= Math.exp(-6 * dt);
      if (board.state === 'held') board.angle += board.spin * WORD_THROW.spinShow * dt * 0.5;
      return;
    }
    if (board.state === 'flying') {
      const before = board.pos.clone();
      flightStep(board, dt, flat.right);
      if (!placard) return;
      const centre = new Vector3();
      const normal = new Vector3();
      placardFrame(centre, normal);
      // 2026-12-06 (the owner's playtest): the side of the plane is kept from the frame before, so a character that
      // lunges and moves its plane past the board in one frame is still crossed.
      const side = new Vector3().subVectors(board.pos, centre).dot(normal);
      const was = board.side ?? new Vector3().subVectors(before, centre).dot(normal);
      board.side = side;
      const share = crossing(was, side);
      const scale = placard.foe.height / 1.85;
      if (share !== null) {
        const at = before.clone().lerp(board.pos, share);
        const across = new Vector3(1, 0, 0).applyQuaternion(placard.anchor.getWorldQuaternion(q));
        const upward = new Vector3(0, 1, 0).applyQuaternion(q);
        const off = new Vector3().subVectors(at, centre);
        const u = Math.abs(off.dot(across));
        const h = off.dot(upward);
        const slack = board.sign.width * 0.35;
        const grown = placard.size ?? 1;
        const feet = centre.y - aimShare() * placard.foe.height;
        // 2026-12-06 (the owner): in the default look the character itself is the target.
        // 2026-12-06, later: as it is seen: more than half of the shuriken on the character's figure (seenOn).
        let onFigure = false;
        if (!classic) {
          const seen = seenOn(board, at);
          onFigure = seen.share > WORD_THROW.seen.on;
          landing = { share: seen.share, rays: seen.rays, on: onFigure, right: board.right, text: board.text, ...project(at), at: at.toArray(), ...seen.pose };
        }
        const onPlacard = classic ? u <= (placard.sign.width * grown) / 2 + slack && Math.abs(h) <= (placard.sign.height * grown) / 2 + slack : onFigure;
        const onBody = classic ? u <= WORD_THROW.body * scale + slack && at.y >= feet && at.y <= feet + placard.foe.height * 1.02 : onFigure;
        if (onPlacard && board.right) { hit(board, at); return; }
        if (onPlacard || onBody) {
          board.pos.copy(at).addScaledVector(normal, 0.05);
          board.vel.multiplyScalar(-0.22).addScaledVector(normal, 0.6);
          miss(board, 'knocked');
          return;
        }
        board.crossed = true; // past the placard's plane, beside it: a landing after this is wide, not short (2026-12-06)
        board.behind = 0;
      }
      const ground = placard ? centre.y - aimShare() * placard.foe.height : board.pos.y - 10;
      const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld);
      const past = new Vector3().subVectors(board.pos, eye).dot(flat.forward) > new Vector3().subVectors(centre, eye).dot(flat.forward) + 4 * (board.k ?? 1);
      if (board.pos.y < ground) { board.pos.y = ground; miss(board, board.crossed ? 'wide' : 'short'); return; }
      if (past || board.t > 3) { miss(board, 'wide'); return; }
      return;
    }
    if (board.state === 'tumbling' || board.state === 'lying') {
      if (board.state === 'tumbling') {
        board.vel.y -= 9.8 * dt;
        board.pos.addScaledVector(board.vel, dt);
        board.angle += 9 * dt;
        const ground = placard ? (() => { const c = new Vector3(); placardFrame(c, new Vector3()); return c.y - aimShare() * placard.foe.height; })() : -Infinity;
        if (board.pos.y < ground) { board.pos.y = ground; board.vel.set(0, 0, 0); }
      }
      if (board.t >= WORD_THROW.lie && game.phase === 'play') { board.state = 'back'; board.t = 0; board.crossed = false; board.from.copy(board.pos); }
      return;
    }
    if (board.state === 'back') {
      restOf(board.index, w);
      const k = smooth(board.t / WORD_THROW.back);
      board.pos.copy(board.from).lerp(w, k).addScaledVector(flat.up, Math.sin(Math.PI * k) * 0.6);
      board.angle += 14 * dt * (1 - k);
      if (board.t >= WORD_THROW.back) { board.state = 'rest'; board.spin = 0; }
    }
  }

  function place(board) {
    const group = board.sign.group;
    group.position.copy(board.pos);
    group.quaternion.copy(camera.quaternion);
    if (board.state === 'rest' || board.state === 'held' || board.state === 'back') group.rotateX(WORD_THROW.rest.tilt * (board.state === 'held' ? 0.4 : 1));
    else group.rotateX(-0.35); // in flight a little on its back, as a thrown star is
    group.rotateZ(board.angle);
    const shrink = board.state === 'leaving' || board.state === 'gone' ? 1 - smooth(board.t / 0.3) : board.state === 'stuck' ? 1 - smooth((board.t - 0.35) / 0.25) : ending !== null ? 1 - smooth(ending / WORD_THROW.ending) : 1;
    const passed = !classic && board.crossed ? 1 - smooth((board.behind ?? 0) / WORD_THROW.behind) : 1; // gone behind the character
    group.scale.setScalar(Math.max(0.001, (board.state === 'held' ? 1.12 : 1) * smooth(board.enter) * shrink * passed));
    group.visible = shrink > 0.002;
  }

  const api = {
    root,
    start({ words, seen = {}, onEvent: listener = () => {}, random: draw = Math.random, classic: old = false } = {}) {
      api.stop();
      random = draw;
      classic = old === true;
      landing = null;
      game = newThrow({ words, seen, random });
      if (!game || !duel.foe) { game = null; return false; }
      onEvent = listener;
      frameAxes();
      placard = hangPlacard();
      dealBoards();
      onEvent({ kind: 'deal', text: game.prompt.text });
      return true;
    },
    setReady(on) { if (game) game.ready = Boolean(on); },
    pointer(kind, x, y, t = 0, id = 0) {
      if (!game || game.phase !== 'play') return false;
      if (kind === 'down') {
        if (grip) return false;
        let best = -1;
        let bestDistance = Infinity;
        boards.forEach((board, index) => {
          if (board.state !== 'rest') return;
          const at = project(board.pos);
          const reach = (rect().width * WORD_THROW.rest.share) / 2 + 16;
          const distance = Math.hypot(at.x - x, at.y - y);
          if (Math.abs(at.x - x) <= reach && Math.abs(at.y - y) <= reach * 0.7 && distance < bestDistance) { best = index; bestDistance = distance; }
        });
        if (best < 0) return false;
        const at = project(boards[best].pos);
        grip = { index: best, pointer: id, samples: [{ t, x, y }], path: [{ t, x, y }], dx: at.x - x, dy: at.y - y };
        boards[best].state = 'held';
        boards[best].spin = 0;
        return true;
      }
      if (!grip || id !== grip.pointer) return false;
      const board = boards[grip.index];
      if (kind === 'move') {
        // Kept low on the screen, and always below the placard there, so a flick has a way up to it.
        const r = rect();
        let top = r.top + WORD_THROW.heldTop * r.height;
        if (placard) { const centre = new Vector3(); placardFrame(centre, new Vector3()); top = Math.max(top, project(centre).y + WORD_THROW.belowPlacard); }
        unproject(x + grip.dx, Math.max(top, y + grip.dy), WORD_THROW.rest.depth, board.pos);
        grip.samples.push({ t, x, y });
        while (grip.samples.length > 2 && t - grip.samples[0].t > 90) grip.samples.shift();
        grip.path.push({ t, x, y });
        while (grip.path.length > 2 && t - grip.path[0].t > 600) grip.path.shift();
        board.spin = spinOf(grip.path);
        return true;
      }
      // Let go: thrown with the flick's speed and the thumb's spin, or set back down.
      const first = grip.samples[0];
      const last = grip.samples[grip.samples.length - 1];
      const span = (last.t - first.t) / 1000;
      const still = t - last.t > 120;
      const flick = span > 0.004 && !still ? { vx: (last.x - first.x) / span, vy: (last.y - first.y) / span } : { vx: 0, vy: 0 };
      const speed = Math.hypot(flick.vx, flick.vy);
      const path = [...grip.path, { t, x, y }];
      grip = null;
      frameAxes();
      const centre = new Vector3();
      if (placard) placardFrame(centre, new Vector3());
      const aim = kind === 'up' && speed >= WORD_THROW.minFlick && placard ? aimPoint(project(board.pos), flick, project(centre).y) : null;
      if (!aim) { board.state = 'back'; board.t = 0; board.from.copy(board.pos); board.spin = 0; return true; }
      board.spin = still ? 0 : spinOf(path);
      launch(board, speed, aim);
      return true;
    },
    throwAt(index, { spin = 0, flick = WORD_THROW.fullFlick * 1.3, offset = 0, rise = 0 } = {}) {
      const board = boards[index];
      if (!game || game.phase !== 'play' || !board || board.state !== 'rest' || !placard) return false;
      frameAxes();
      const centre = new Vector3();
      placardFrame(centre, new Vector3());
      const at = project(centre);
      board.spin = spin;
      launch(board, flick, { x: at.x + offset, y: at.y + rise }); // `rise`: pixels down the screen (2026-12-06)
      return true;
    },
    stop() {
      for (const board of boards) { root.remove(board.sign.group); board.sign.dispose(); }
      boards = [];
      dropPlacard();
      game = null;
      grip = null;
      ending = null;
    },
    update(dt) {
      if (!game) return;
      const step = Math.min(dt, 0.05);
      frameAxes();
      if (placard && !duel.foe) { api.stop(); return; }
      if (placard) {
        placard.pulse += step;
        const k = placard.pulse < 0.35 ? Math.sin((placard.pulse / 0.35) * Math.PI) : 0;
        const centre = new Vector3();
        placardFrame(centre, new Vector3());
        placard.size = Math.max(1, centre.distanceTo(new Vector3().setFromMatrixPosition(camera.matrixWorld)) / WORD_THROW.placard.near);
        placard.sign.group.scale.setScalar(placard.size * (1 + 0.25 * k * (ending === null ? 1 : 0)));
      }
      // Several small steps, so a fast board cannot pass through the placard between two frames.
      const steps = Math.max(1, Math.ceil(step / 0.008));
      for (let s = 0; s < steps; s += 1) for (const board of boards) stepBoard(board, step / steps);
      for (const board of boards) place(board);
      if (game.phase === 'between') {
        game.wait -= step;
        if (game.wait <= 0) {
          if (game.ready) end();
          else if (dealThrow(game, random)) { dealBoards(); onEvent({ kind: 'deal', text: game.prompt.text }); } else end();
        }
      }
      if (ending !== null) {
        ending += step;
        if (placard) placard.sign.group.scale.setScalar(Math.max(0.001, (placard.size ?? 1) * (1 - smooth(ending / WORD_THROW.ending))));
        if (ending >= WORD_THROW.ending) {
          const score = { hits: game.hits, wounds: game.wounds, throws: game.throws, curves: game.curves, popIds: [...game.popIds] };
          api.stop();
          onEvent({ kind: 'done', ...score });
        }
      }
    },
    get playing() { return game !== null; },
    get state() {
      if (!game) return { playing: false };
      const centre = new Vector3();
      if (placard) placardFrame(centre, new Vector3());
      return {
        playing: true, phase: game.phase, ready: game.ready, hits: game.hits, wounds: game.wounds, throws: game.throws, curves: game.curves, prompt: game.prompt.text,
        placard: placard ? { ...project(centre), text: placard.sign.text, size: placard.size ?? 1 } : null,
        // 2026-12-06: where the word is shown on the screen (the grey box's bottom middle, or the placard), and the look
        look: classic ? 'classic' : 'screen',
        word: placard ? { ...project(placard.sign.group.getWorldPosition(new Vector3())), kind: placard.sign.kind } : null,
        landing, // 2026-12-06: the last throw that reached the character, and how much of it was seen on it
        boards: boards.map((board) => ({ text: board.text, right: board.right, state: board.state, crossed: board.crossed === true, scale: board.sign.group.scale.x, ...project(board.pos), world: board.pos.toArray() })),
      };
    },
    /** 2026-12-06 (the owner): the game moved into another scene (the Hollow's), or back. */
    setScene(next) { if (next && root.parent !== next) { root.parent?.remove(root); next.add(root); } },
    dispose() { api.stop(); root.parent?.remove(root); },
  };
  return api;
}
