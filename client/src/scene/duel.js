// 2026-12-05 (the owner): the encounter as a sword duel, as the 3D views show it. The player holds a sword in first
// person (no arm: the sword moves as if an unseen hand held it) at the lower right of the free part of the screen;
// the character talked to holds the same sword (aesthetic sword.js) in its right hand.
//
// Each answer is one exchange (`play`): the character lunges (its line was the attack); the player's sword parries it
// with a clang of sparks, or misses and the screen flashes red and shakes (a heart lost). If the player asked a
// question their sword swings across the screen and strikes the character, who recoils with a burst of sparks; on its
// last heart it sinks to its knees and drops its sword. Between exchanges both stand on guard.
//
// The figures are single meshes, so a figure's animations move all of it: a rig is put between the figure's group and
// its children (`riggedOf`), its +x the way the figure faces, and the sword hangs from the hand inside it. The views
// set the figure's group's own place, turn and scale every frame; the rig only adds to them.
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { createShuriken, createSword } from '@parallang/aesthetic';
import { NINJA_LOOK, dodgeAt, dodgeOffset, flightAt, lungeIntoAir, ninjaHandPose } from './ninja.js';

// Seconds of an exchange: the character's lunge lands at `foeHit`; the player's swing (when they asked a question)
// starts at `swing` and lands at `playerHit`; a beaten character falls at `fall`; it is all over by `end`.
export const DUEL_TIMES = Object.freeze({ foeHit: 0.42, swing: 1.05, playerHit: 1.3, fall: 1.55, end: 2.4 });
// 2026-12-05 (the owner): Word Slash strikes without the character's lunge first: its exchange starts here.
export const DUEL_SLASH_FROM = 0.95;
// 2026-12-06 (the owner): a critical strikes twice in one flowing exchange: seconds from the first blow to the second.
// The sword cuts across and sweeps straight back the other way (`sword`); the Ninja throws two shurikens in rapid
// succession (`shuriken`). The exchange's fall and end come that much later.
export const DUEL_CRITICAL_GAP = Object.freeze({ sword: 0.42, shuriken: 0.25 });
/** The seconds between a critical's two blows with `weapon`, or 0 for an exchange that is no critical strike. */
export const criticalGap = ({ struck = false, critical = false } = {}, weapon = 'sword') => (struck && critical ? DUEL_CRITICAL_GAP[weapon === 'shuriken' ? 'shuriken' : 'sword'] : 0);
// 2026-12-06 (the owner): the lunge's wind-up is fullest here (seconds); Word Slash's race winds up to it (setWindup).
export const DUEL_WIND = 0.26;
// How the wind-up moves the character, all the way wound: drawn back, leaning back, the sword raised to its right.
const WIND = Object.freeze({ x: -0.15, lean: 0.16, sword: 1.25 });
export const DUEL_LOOK = Object.freeze({ depth: 0.62, grip: [0.74, 0.97], span: 0.5, shake: 0.06, sparks: 0.45, foeSword: 1.2, lunge: 0.85,
  // 2026-12-06 (the owner): in a fight (the camera stepped in, setNear) the sword is held nearer the eye: larger, its
  // grip further into the lower right corner.
  near: Object.freeze({ grip: Object.freeze([0.8, 1.04]), span: 0.74 }), least: 0.6 });

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const lerp = (a, b, t) => a + (b - a) * t;
// A pulse: up from `a` to its peak at `b` and down to nothing by `c` (seconds).
const pulse = (t, a, b, c) => (t <= a || t >= c ? 0 : t < b ? smooth((t - a) / (b - a)) : 1 - smooth((t - b) / (c - b)));

/**
 * The events of one exchange, in time order: [{ at, kind }], kind one of 'lunge' (the character attacks), 'parry'
 * (the player's sword meets it) or 'wound' (it gets through), 'swing' and 'strike' (the player's question), 'fall'
 * (the character beaten). Pure, for the tests.
 */
export function duelTimeline({ deflected = true, struck = false, won = false, gap = 0 } = {}) {
  const events = [{ at: 0, kind: 'lunge' }, { at: DUEL_TIMES.foeHit, kind: deflected ? 'parry' : 'wound' }];
  if (struck) events.push({ at: DUEL_TIMES.swing, kind: 'swing' }, { at: DUEL_TIMES.playerHit, kind: 'strike' });
  if (struck && gap > 0) events.push({ at: DUEL_TIMES.playerHit + 0.02, kind: 'swing' }, { at: DUEL_TIMES.playerHit + gap, kind: 'strike' }); // 2026-12-06: a critical's second blow, its whoosh as it starts
  if (struck && won) events.push({ at: DUEL_TIMES.fall + gap, kind: 'fall' });
  return events;
}

/**
 * The character's pose at `t` seconds into an exchange, in its rig's space (+x towards the player): { x, y, lean,
 * twist, sword } with `sword` the sword's turn about the hand in the plane the player sees (radians about the rig's
 * x: positive raises the tip to the character's right, the player's left; negative swings it across and down).
 * `guard` is the time on guard, for the breathing sway. Pure.
 */
export function foePose(t, { deflected = true, struck = false, won = false, critical = false, gap = 0 } = {}, guard = 0) {
  const sway = 0.03 * Math.sin(guard * 2.1);
  const pose = { x: 0, y: 0, lean: sway, twist: 0.05 * Math.sin(guard * 1.3), sword: -0.45 + 0.04 * Math.sin(guard * 1.7) };
  if (t === null) return pose;
  // The lunge: drawn back and the sword raised high to its right (to 0.26 s), then forward with a cut down and across
  // at the player (to foeHit), and back.
  const wind = pulse(t, 0, DUEL_WIND, DUEL_TIMES.foeHit);
  const lunge = pulse(t, 0.22, DUEL_TIMES.foeHit, 0.95);
  pose.x += WIND.x * wind + DUEL_LOOK.lunge * lunge;
  pose.lean += WIND.lean * wind - 0.3 * lunge;
  pose.sword += WIND.sword * wind - 1.6 * lunge;
  // A parried lunge is knocked back a little; one that got through follows on.
  if (deflected) {
    const knocked = pulse(t, DUEL_TIMES.foeHit, DUEL_TIMES.foeHit + 0.1, 0.8);
    pose.x -= 0.12 * knocked;
    pose.sword += 0.9 * knocked;
  }
  // The player's strike: knocked back, leaning away, turned aside.
  if (struck) {
    // 2026-12-05: a critical knocks the character further and longer. 2026-12-06: its second blow (`gap` seconds later)
    // knocks it again, turned the other way.
    const hurt = pulse(t, DUEL_TIMES.playerHit, DUEL_TIMES.playerHit + 0.09, DUEL_TIMES.playerHit + (won && !gap ? 0.3 : critical ? 0.95 : 0.75)) * (critical ? 1.6 : 1);
    const again = gap > 0 ? pulse(t, DUEL_TIMES.playerHit + gap, DUEL_TIMES.playerHit + gap + 0.09, DUEL_TIMES.playerHit + gap + (won ? 0.3 : 0.75)) * 1.6 : 0;
    pose.x -= 0.28 * again;
    pose.lean += 0.42 * again;
    pose.twist -= 0.5 * again;
    pose.sword += 0.6 * again;
    pose.x -= 0.28 * hurt;
    pose.lean += 0.42 * hurt;
    pose.twist += 0.5 * hurt;
    pose.sword += 0.6 * hurt;
  }
  if (struck && won) Object.assign(pose, fallenPose(t - DUEL_TIMES.fall - gap));
  return pose;
}

// 2026-12-06 (the owner): a follower of the void holds no sword but a black cloud, from the hand up as far as a
// sword's blade reaches: `puffs` are [x, y, z, radius] in metres for a figure 1.85 m tall, `churn` how far (a share of
// a puff's radius) and how fast (radians a second) each one swells and drifts. A blade that meets it makes the bass
// sound (`voidClash`) in place of the clang.
export const VOID_CLOUD = Object.freeze({
  puffs: Object.freeze([[0, 0.12, 0, 0.11], [0.03, 0.32, 0.02, 0.16], [-0.03, 0.52, -0.02, 0.19], [0.05, 0.56, 0.07, 0.13], [-0.05, 0.68, -0.06, 0.13], [0.02, 0.8, 0.03, 0.17], [0, 1.02, 0, 0.13], [0.03, 1.17, -0.01, 0.08]].map((puff) => Object.freeze(puff))),
  churn: Object.freeze({ swell: 0.18, drift: 0.025, speed: 2.3 }),
  colour: 0x020203,
  opacity: 0.94,
});

/** 2026-12-06 (the owner): the black cloud a follower of the void holds, for a figure `height` m tall. */
export function createVoidCloud(height = 1.85) {
  const scale = height / 1.85;
  const group = new Group();
  const geometry = new IcosahedronGeometry(1, 1);
  const material = new MeshBasicMaterial({ color: VOID_CLOUD.colour, transparent: true, opacity: VOID_CLOUD.opacity, depthWrite: false });
  const puffs = VOID_CLOUD.puffs.map(([x, y, z, radius], index) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = 'void-cloud-puff';
    mesh.position.set(x * scale, y * scale, z * scale);
    mesh.scale.setScalar(radius * scale);
    mesh.userData.puff = { x: x * scale, y: y * scale, z: z * scale, radius: radius * scale, phase: index * 1.7 };
    group.add(mesh);
    return mesh;
  });
  let clock = 0;
  return {
    group, puffs, cloud: true,
    mesh: { geometry }, // what dropFoe disposes, as a sword's
    material,
    /** Swells and drifts each puff; once a frame. */
    update(dt) {
      clock += dt;
      const { swell, drift, speed } = VOID_CLOUD.churn;
      for (const puff of puffs) {
        const { x, y, z, radius, phase } = puff.userData.puff;
        const t = clock * speed + phase;
        puff.scale.setScalar(radius * (1 + swell * Math.sin(t)));
        puff.position.set(x + drift * Math.sin(t * 0.7), y + drift * Math.cos(t * 0.9), z + drift * Math.sin(t * 1.1 + 1));
      }
    },
  };
}

// 2026-12-05 (the owner): the sounds of an exchange, by its events: [kind, delay in seconds]. The lunge's whoosh is
// heard as the blade comes down (it lands at foeHit); the fall's thud as the knees touch the ground.
export const DUEL_SOUNDS = Object.freeze({
  lunge: ['whoosh', 0.2], parry: ['clang', 0], wound: ['wound', 0], swing: ['whoosh', 0.1], strike: ['hit', 0], fall: ['fall', 0.45],
});

/**
 * 2026-12-05 (the owner): how long an exchange is watched before the reply's text comes back, in seconds: the lunge and
 * the parry (or the wound); the player's strike after them when there was one; the character on its knees when it
 * was beaten. Pure.
 */
export function duelLength({ struck = false, won = false, critical = false } = {}, weapon = 'sword') {
  const again = criticalGap({ struck, critical }, weapon); // the critical's second blow
  if (struck && won) return again + DUEL_TIMES.fall + 0.85;
  if (struck) return again + DUEL_TIMES.playerHit + 0.6;
  return 1.05;
}

/** 2026-12-05: a character hit by a thrown word (the 3D Word Pop), `t` seconds after: a short jolt back. Pure. */
export function flinchPose(t) {
  const k = pulse(t, 0, 0.06, 0.5);
  return { x: -0.16 * k, lean: 0.28 * k, twist: -0.3 * k };
}

/** A beaten character, `t` seconds after it began to fall: down on its knees, bowed, the sword dropped. */
export function fallenPose(t) {
  const down = smooth(t / 0.7);
  return { x: -0.1 * down, y: -0.36 * down, lean: -0.5 * down, twist: 0.15 * down, sword: -0.45, dropped: down };
}

/**
 * The player's sword at `t` seconds into an exchange, in the camera's free frame: { x, y } offsets in fractions of
 * the frame's height, `roll` (the blade's lean, radians, positive to the left), `pitch` (positive tips it away) and
 * `push` (metres away from the eye). Pure.
 */
export function playerPose(t, { deflected = true, struck = false, gap = 0 } = {}, guard = 0) {
  const pose = { x: 0.004 * Math.sin(guard * 1.7), y: 0.006 * Math.sin(guard * 2.3), roll: 0.38, pitch: 0.15, push: 0 };
  if (t === null) return pose;
  // The parry: up and across, the blade flat in front of the face, as the lunge lands; or a moment late, and low.
  const block = pulse(t, 0.12, DUEL_TIMES.foeHit - 0.04, 0.85);
  if (deflected) {
    pose.x += -0.2 * block;
    pose.y += 0.24 * block;
    pose.roll += 0.95 * block;
    pose.pitch += 0.25 * block;
  } else {
    const late = pulse(t, DUEL_TIMES.foeHit, DUEL_TIMES.foeHit + 0.08, 0.9);
    pose.y -= 0.18 * late;
    pose.roll -= 0.35 * late;
  }
  if (struck && gap > 0) {
    // 2026-12-06 (the owner): a critical in one flowing motion: drawn back, down across to the lower left through the
    // character (the first blow), then straight back across to the right through it again (the second, `gap` seconds
    // later), and back to guard.
    const back = pulse(t, DUEL_TIMES.swing, DUEL_TIMES.swing + 0.16, DUEL_TIMES.playerHit);
    const into = smooth((t - (DUEL_TIMES.swing + 0.14)) / (DUEL_TIMES.playerHit + 0.04 - (DUEL_TIMES.swing + 0.14)));
    const across = smooth((t - (DUEL_TIMES.playerHit + 0.04)) / gap);
    const away = 1 - smooth((t - (DUEL_TIMES.playerHit + gap + 0.04)) / 0.5);
    const k = into * away;
    const cut = { x: lerp(-0.42, 0.22, across), y: lerp(-0.06, -0.03, across), roll: lerp(1.5, -0.75, across), pitch: lerp(1.05, 0.95, across), push: 0.22 };
    pose.x += 0.06 * back + cut.x * k;
    pose.y += 0.12 * back + cut.y * k;
    pose.roll += -0.75 * back + cut.roll * k;
    pose.pitch += -0.25 * back + cut.pitch * k;
    pose.push += cut.push * k;
  } else if (struck) {
    // The swing: drawn back up to the right, then down across to the lower left through the character, and back.
    const back = pulse(t, DUEL_TIMES.swing, DUEL_TIMES.swing + 0.16, DUEL_TIMES.playerHit);
    const cut = pulse(t, DUEL_TIMES.swing + 0.14, DUEL_TIMES.playerHit + 0.04, DUEL_TIMES.playerHit + 0.55);
    pose.x += 0.06 * back - 0.42 * cut;
    pose.y += 0.12 * back - 0.06 * cut;
    pose.roll += -0.75 * back + 1.5 * cut;
    pose.pitch += -0.25 * back + 1.05 * cut;
    pose.push += 0.22 * cut;
  }
  return pose;
}

// The figure's rig: `turn` makes the rig's +x the way the figure faces, `anim` is moved, and `back` undoes `turn` for
// the figure's own children. Made once per group and kept (a group made again has none).
function riggedOf(group, facing) {
  let rig = group.userData.duelRig;
  if (rig) return rig;
  const turnBy = facing === 'z' ? -Math.PI / 2 : 0; // a rotation of -90 degrees about y takes +x to +z
  const turn = new Group();
  turn.name = 'duel-turn';
  turn.rotation.y = turnBy;
  const anim = new Group();
  anim.name = 'duel-rig';
  const back = new Group();
  back.rotation.y = -turnBy;
  // A road character's prop (aesthetic props.js, named 'prop:…') stays where it stands: only the figure duels. So does
  // the ring of ground under it (2026-12-06: moved with the figure it was a platform at its feet).
  for (const child of [...group.children]) if (!child.name?.startsWith('prop:') && child.name !== 'figure-ground') back.add(child);
  anim.add(back);
  turn.add(anim);
  group.add(turn);
  rig = { turn, anim, back };
  group.userData.duelRig = rig;
  return rig;
}

// A burst of light: a star of thin spikes and a ring, additive, drawn over everything, that swells and fades.
function createBurst(colour) {
  const positions = [];
  const spikes = 10;
  for (let k = 0; k < spikes; k += 1) {
    const a = (k / spikes) * Math.PI * 2 + (k % 2) * 0.17;
    const long = k % 2 ? 0.55 : 1;
    const side = 0.09;
    positions.push(0, 0, 0, Math.cos(a - side) * 0.18, Math.sin(a - side) * 0.18, 0, Math.cos(a) * long, Math.sin(a) * long, 0);
    positions.push(0, 0, 0, Math.cos(a) * long, Math.sin(a) * long, 0, Math.cos(a + side) * 0.18, Math.sin(a + side) * 0.18, 0);
  }
  for (let k = 0; k < 24; k += 1) {
    const [a0, a1] = [(k / 24) * Math.PI * 2, ((k + 1) / 24) * Math.PI * 2];
    const [r0, r1] = [0.62, 0.7];
    const p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
    positions.push(...p(a0, r0), ...p(a1, r0), ...p(a1, r1), ...p(a0, r0), ...p(a1, r1), ...p(a0, r1));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, depthWrite: false, side: DoubleSide, fog: false });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 1002;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, t: Infinity, size: 1 };
}

// The arc the player's blade leaves in the air: a crescent, additive, in the camera's frame.
function createTrail(colour = 0xeaf2ff, from = 0.42, to = 1.08) {
  const positions = [];
  const steps = 16;
  for (let k = 0; k < steps; k += 1) {
    const [a0, a1] = [Math.PI * (from + (to - from) * (k / steps)), Math.PI * (from + (to - from) * ((k + 1) / steps))];
    const width = (n) => 0.02 + 0.12 * Math.sin(Math.PI * n);
    const p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
    const [w0, w1] = [width(k / steps), width((k + 1) / steps)];
    positions.push(...p(a0, 1), ...p(a1, 1), ...p(a1, 1 - w1), ...p(a0, 1), ...p(a1, 1 - w1), ...p(a0, 1 - w0));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, depthWrite: false, side: DoubleSide, fog: false });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 1001;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// The sword's material for the first-person view: the plain material's look, drawn over the scene (never hidden in a
// wall or the ground in front of the eye). It shares the plain material's uniforms, so its light and fog follow the sky.
// 2026-12-06 (the owner): in the transparent pass too (fully opaque all the same). three.js draws every transparent
// object after every opaque one, whatever its renderOrder, and the first-person weapon writes no depth: in the opaque
// pass the water (renderOrder 5) and the rain (30) behind it were drawn over it, and the blade seemed to pass behind
// a tree. In the transparent pass its renderOrder (1000) puts it after them.
function overlayMaterial(plain) {
  const material = plain.clone();
  if (plain.uniforms) material.uniforms = plain.uniforms;
  Object.assign(material, { depthTest: false, depthWrite: false, transparent: true });
  return material;
}

/**
 * The duel in a view. `scene` and `camera` are the view's; `materials` the world's (the plain one). `frame()` gives
 * the part of the screen the interface leaves free ({ width, height, centreX, centreY } in pixels) and the screen's
 * { viewWidth, viewHeight }. `onWound` is called when the character's lunge gets through (the page flashes red);
 * `onSound(kind, delay)` at each event of an exchange, for its sound (DUEL_SOUNDS; 'critical' for a critical's strike).
 *
 *   setOpponent(group, { facing, height })  the figure talked to ('x' or 'z' for the way it faces), or null
 *   setActive(on)                            the player's sword shown and the character on guard
 *   play({ deflected, struck, won })         one exchange; `down: true` instead shows the character beaten at once
 *   setWindup(k)                             2026-12-06: the character on guard winds up its swing, 0 to 1 (Word Slash's race)
 *   setWeapon(kind)                          2026-12-06: the player's class's weapon, 'sword' (the Knight) or 'shuriken'
 *                                            (the Ninja: it dodges the lunge and throws the shuriken; ninja.js)
 *   update(dt)                               once a frame, after the camera is placed and before the scene is drawn
 */
export function createDuel({ scene, camera, materials, frame, onWound = () => {}, onSound = () => {} }) {
  const holder = new Group();
  holder.name = 'duel-first-person';
  holder.visible = false;
  scene.add(holder);
  let home = scene; // 2026-12-06: the scene the duel is in (setScene: the Hollow's, for a follower of the void below)
  const mine = createSword(materials, { material: overlayMaterial(materials.plain) });
  mine.mesh.renderOrder = 1000;
  mine.mesh.frustumCulled = false;
  const grip = new Group(); // turned and moved in the camera's frame
  grip.add(mine.group);
  holder.add(grip);
  // 2026-12-05: a critical primed (an answer in the language): the blade glows gold until it is spent.
  const glow = createSword(materials, { scale: 1.07, material: new MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, depthWrite: false, side: DoubleSide }) });
  glow.mesh.renderOrder = 1001;
  glow.mesh.frustumCulled = false;
  glow.group.position.y = -0.006;
  mine.group.add(glow.group);
  // 2026-12-06 (the owner): the Ninja's shuriken, held in first person (drawn over the scene, as the sword is), its gold
  // glow for a primed critical, and the one thrown, in the world.
  let weapon = 'sword';
  const star = createShuriken(materials, { material: overlayMaterial(materials.plain) });
  star.mesh.renderOrder = 1000;
  star.mesh.frustumCulled = false;
  const starGrip = new Group();
  starGrip.name = 'duel-shuriken';
  starGrip.visible = false;
  starGrip.add(star.group);
  holder.add(starGrip);
  const starGlow = createShuriken(materials, { scale: 1.18, material: new MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, depthWrite: false, side: DoubleSide }) });
  starGlow.mesh.renderOrder = 999;
  starGlow.mesh.frustumCulled = false;
  starGlow.group.position.z = -0.004;
  star.group.add(starGlow.group);
  // The thrown ones: one a throw; a critical throws two in rapid succession (2026-12-06), the second a little beside.
  const throws = [0, 1].map((n) => {
    const made = createShuriken(materials, { scale: NINJA_LOOK.flying });
    made.group.name = n === 0 ? 'duel-shuriken-thrown' : 'duel-shuriken-thrown-2';
    made.group.visible = false;
    scene.add(made.group);
    return { n, thrown: made, from: new Vector3(), to: new Vector3(), throwing: false, stuck: false };
  });
  let dodged = 0;
  let primed = false;
  let lowered = false; // the player's sword out of the way (the 3D Word Pop's boards are thrown)
  let near = 0; // 2026-12-06: how far the camera has stepped in for a fight, 0 to 1
  let primedShown = 0;
  let flinchT = Infinity;
  let flinches = 0;
  const trail = createTrail(); // round the grip, from straight up to the left: where the tip goes in the cut
  holder.add(trail);
  const gash = createTrail(0xff3b2f, 0.1, 0.9); // the character's blow across the screen, when it gets through
  holder.add(gash);
  let gashT = Infinity;
  const clang = createBurst(0xfff1c4);
  holder.add(clang.mesh);
  const sparks = createBurst(0xffd27a);
  scene.add(sparks.mesh);
  let foe = null; // { group, rig, sword, height }
  let active = false;
  let shown = 0; // how far the player's sword is raised into view, 0 to 1
  let exchange = null; // { outcome, t, fired: Set }
  let down = null; // seconds since the character fell, or null
  let guard = 0;
  let windup = 0; // 2026-12-06: Word Slash's race
  const shake = { t: Infinity };
  const point = new Vector3();
  const ray = new Vector3();

  // The thrown shurikens back out of the world (or out of the character they stuck in).
  function unstick() {
    for (const each of throws) {
      each.thrown.group.parent?.remove(each.thrown.group);
      home.add(each.thrown.group);
      each.thrown.group.visible = false;
      each.throwing = false;
      each.stuck = false;
    }
  }

  function dropFoe() {
    unstick();
    if (!foe) return;
    foe.rig.anim.position.set(0, 0, 0);
    foe.rig.anim.rotation.set(0, 0, 0);
    foe.rig.anim.remove(foe.sword.group);
    foe.sword.mesh.geometry.dispose();
    foe.sword.material?.dispose?.(); // a cloud's own material (a sword's is the world's)
    foe = null;
  }

  // A point of the free frame (fractions across and down) at `depth` metres in front of the eye, in the camera's space.
  function inFrame(across, down, depth, out) {
    const { width, height, centreX, centreY, viewWidth, viewHeight } = frame();
    const px = centreX + (across - 0.5) * width;
    const py = centreY + (down - 0.5) * height;
    ray.set((px / viewWidth) * 2 - 1, 1 - (py / viewHeight) * 2, 0.5).applyMatrix4(camera.projectionMatrixInverse);
    return out.copy(ray).multiplyScalar(depth / -ray.z);
  }

  function placeMine(pose) {
    const { height, viewHeight } = frame();
    const depth = DUEL_LOOK.depth + pose.push;
    const k = smooth(near);
    const [across, down] = [lerp(DUEL_LOOK.grip[0], DUEL_LOOK.near.grip[0], k), lerp(DUEL_LOOK.grip[1], DUEL_LOOK.near.grip[1], k)];
    inFrame(across + pose.x, down - pose.y + (1 - smooth(shown)) * 0.6, depth, point);
    grip.position.copy(point);
    // As long as half the free frame is high, whatever the screen (nearer three quarters in a fight). 2026-12-06: the
    // frame is taken as at least `least` of the screen, so a panel pulled up no longer shrinks the sword to a sliver.
    const frameHigh = 2 * depth * Math.tan((camera.fov * Math.PI) / 360) * Math.max(DUEL_LOOK.least, height / viewHeight);
    grip.scale.setScalar((lerp(DUEL_LOOK.span, DUEL_LOOK.near.span, k) * frameHigh) / mine.reach);
    grip.rotation.set(-0.55 + pose.pitch, 0.25, pose.roll, 'YXZ');
  }

  // 2026-12-06: the Ninja's held shuriken, at the lower right of the free frame, tipped back so its face is seen.
  function placeStar(pose) {
    const { height, viewHeight } = frame();
    const k = smooth(near);
    const [across, down] = [lerp(NINJA_LOOK.grip[0], NINJA_LOOK.near[0], k), lerp(NINJA_LOOK.grip[1], NINJA_LOOK.near[1], k)];
    inFrame(across + pose.x, down - pose.y + (1 - smooth(shown)) * 0.6, DUEL_LOOK.depth, point);
    starGrip.position.copy(point);
    const frameHigh = 2 * DUEL_LOOK.depth * Math.tan((camera.fov * Math.PI) / 360) * Math.max(DUEL_LOOK.least, height / viewHeight);
    starGrip.scale.setScalar((lerp(NINJA_LOOK.span, NINJA_LOOK.nearSpan, k) * frameHigh) / (2 * star.radius));
    starGrip.rotation.set(-pose.tilt, -0.3, pose.turn, 'YXZ');
    star.group.visible = pose.held > 0.01;
    star.group.scale.setScalar(Math.max(0.001, pose.held));
  }

  // 2026-12-06: the thrown shuriken: from where it left the hand to the character's chest, spinning, a little arc over
  // the way; once there it sticks in the character (it moves with it, and falls with it) until the exchange is over.
  function flyStar(t, dt) {
    for (const each of throws) flyOne(each, t);
    void dt;
  }
  function flyOne(each, t) {
    const { thrown } = each;
    const flight = flightAt(t, exchange?.outcome ?? {}, each.n);
    if (!flight || !foe) { if (!each.stuck && thrown.group.visible) { thrown.group.visible = false; each.throwing = false; } return; }
    if (!each.throwing) {
      each.throwing = true;
      holder.updateMatrixWorld(true);
      starGrip.getWorldPosition(each.from);
    }
    // The second lands a little higher and to the side of the first, so both are seen in the character.
    const aim = () => each.to.set(0, foe.height * (0.62 + 0.07 * each.n), 0.07 * each.n * (foe.height / 1.85)).applyMatrix4(foe.group.matrixWorld);
    if (flight.landed) {
      if (!each.stuck) {
        each.stuck = true;
        foe.group.updateMatrixWorld(true);
        aim();
        foe.rig.anim.attach(thrown.group); // keeps its place in the world, and moves with the character from now on
      }
      return;
    }
    foe.group.updateMatrixWorld(true);
    aim();
    thrown.group.visible = true;
    thrown.group.position.lerpVectors(each.from, each.to, flight.k);
    thrown.group.position.y += flight.rise;
    // Face the eye, tipped back so the star reads as a star in flight, and spinning.
    thrown.group.quaternion.copy(camera.quaternion);
    thrown.group.rotateX(-0.45);
    thrown.group.rotateZ((t ?? 0) * NINJA_LOOK.spin);
    thrown.group.scale.setScalar(Math.max(0.2, foe.group.scale.x));
  }

  function burst(effect, size) { effect.t = 0; effect.size = size; effect.mesh.visible = true; }
  function tickBurst(effect, dt, life) {
    if (!effect.mesh.visible) return;
    effect.t += dt;
    const k = effect.t / life;
    effect.mesh.material.opacity = k < 0.25 ? 1 : 1 - smooth((k - 0.25) / 0.75);
    effect.mesh.scale.setScalar(effect.size * (0.35 + 0.9 * smooth(k * 1.6)));
    effect.mesh.rotation.z = effect.t * 3;
    if (k >= 1) effect.mesh.visible = false;
  }

  function sound(kind) {
    const [name, delay] = DUEL_SOUNDS[kind] ?? [];
    if (!name) return;
    const critical = kind === 'strike' && exchange?.outcome?.critical === true;
    // 2026-12-06 (the owner): a blade meeting a follower of the void's cloud booms low.
    const heard = critical ? 'critical' : name === 'clang' && foe?.cloud ? 'voidClash' : name;
    try { onSound(heard, delay); } catch { /* a sound is never worth a broken frame */ }
  }

  function fire(kind) {
    if (kind === 'parry' && weapon === 'shuriken') { // the Ninja dodges: the blade swishes past, nothing meets it
      try { onSound('whoosh', 0); } catch { /* a sound is never worth a broken frame */ }
      return;
    }
    sound(kind);
    if (kind === 'parry') {
      // Where the blades meet: on the way from the eye to the character's sword hand, an arm's length out.
      if (foe) {
        foe.group.updateMatrixWorld(true);
        point.set(0, foe.height * 0.55, 0).applyMatrix4(foe.group.matrixWorld);
        holder.worldToLocal(point);
        point.multiplyScalar((DUEL_LOOK.depth + 0.1) / Math.max(0.5, -point.z));
      } else inFrame(0.5, 0.5, DUEL_LOOK.depth + 0.1, point);
      clang.mesh.position.copy(point);
      burst(clang, 0.11);
    } else if (kind === 'wound') {
      shake.t = 0;
      gashT = 0;
      onWound();
    } else if (kind === 'strike' && foe) {
      foe.group.updateMatrixWorld(true);
      sparks.mesh.position.set(0, foe.height * 0.62, 0).applyMatrix4(foe.group.matrixWorld);
      const critical = exchange?.outcome?.critical === true;
      sparks.mesh.material.color.setHex(critical ? 0xffe9a8 : 0xffd27a);
      burst(sparks, foe.height * DUEL_LOOK.sparks * (critical ? 1.9 : 1) * Math.max(0.2, foe.group.scale.x));
      if (critical) shake.t = 0.12; // the critical lands hard enough to be felt
    }
  }

  return {
    holder,
    /** 2026-12-06 (the owner): the duel moved into another scene (the Hollow's, under the ground), or back. */
    setScene(next) {
      if (!next || next === home) return;
      for (const object of [holder, sparks.mesh, ...throws.filter((each) => !each.stuck).map((each) => each.thrown.group)]) { object.parent?.remove(object); next.add(object); }
      home = next;
    },
    // 2026-12-06 (the owner): `cloud`, a follower of the void's black cloud in place of the sword.
    setOpponent(group, { facing = 'x', height = 1.85, cloud = false } = {}) {
      if ((foe?.group ?? null) === (group ?? null) && (!group || foe.cloud === cloud)) return;
      dropFoe();
      down = null;
      if (!group) return;
      const rig = riggedOf(group, facing);
      const sword = cloud ? createVoidCloud(height) : createSword(materials, { scale: DUEL_LOOK.foeSword });
      // In the right hand (the figure's right is +z in the rig), the hand where a mannequin's hangs, scaled to its height.
      sword.group.position.set(0.13 * (height / 1.85), 0.41 * height, 0.26 * (height / 1.85));
      sword.group.name = 'duel-sword';
      rig.anim.add(sword.group);
      foe = { group, rig, sword, height, cloud };
    },
    setActive(on) {
      active = Boolean(on);
      if (!active) { exchange = null; }
    },
    // `from` (seconds) starts the exchange part way in, its earlier events passed over: Word Slash's strike begins after
    // the character's lunge (DUEL_SLASH_FROM).
    play({ deflected = true, struck = false, won = false, critical = false, down: beaten = false, from = 0 } = {}) {
      if (beaten) { exchange = null; down = 0; return; } // it sinks to its knees (won by a thrown word, or found beaten)
      down = null;
      unstick();
      const start = Math.max(0, Number(from) || 0);
      // 2026-12-06 (the owner): a critical is two blows in one exchange, `gap` seconds apart (criticalGap): the sword's
      // cut and its sweep back, or two shurikens.
      const outcome = { deflected, struck, won, critical, gap: criticalGap({ struck, critical }, weapon) };
      exchange = { outcome, t: start, fired: new Set(duelTimeline(outcome).filter((event) => event.at < start).map((event) => event.at + event.kind)) };
    },
    // 2026-12-05: the gold of a primed critical on the player's blade.
    setPrimed(on) { primed = Boolean(on); },
    setWindup(k) { windup = clamp01(Number(k) || 0); },
    setWeapon(kind) {
      const next = kind === 'shuriken' ? 'shuriken' : 'sword';
      if (next === weapon) return;
      weapon = next;
      if (weapon === 'sword') unstick();
    },
    get weapon() { return weapon; },
    setLowered(on) { lowered = Boolean(on); },
    /** 2026-12-06: how far the camera has stepped in for a fight (0 to 1): the sword is held nearer the eye. */
    setNear(value) { near = Math.min(1, Math.max(0, Number(value) || 0)); },
    // 2026-12-05: the character jolted by a word thrown at it (the 3D Word Pop), with sparks where it struck.
    flinch(at = null) {
      if (!foe) return;
      flinchT = 0;
      flinches += 1;
      try { onSound('hit', 0); } catch { /* the same */ }
      foe.group.updateMatrixWorld(true);
      if (at) sparks.mesh.position.copy(at);
      else sparks.mesh.position.set(0, foe.height * 0.66, 0).applyMatrix4(foe.group.matrixWorld);
      sparks.mesh.material.color.setHex(0xf6dc8c);
      burst(sparks, foe.height * DUEL_LOOK.sparks * 0.8 * Math.max(0.2, foe.group.scale.x));
    },
    // The character's rig (its +x towards the player) and height, for what hangs on it (the 3D Word Pop's placard).
    get foe() { return foe ? { group: foe.group, anim: foe.rig.anim, body: foe.rig.back, height: foe.height } : null; }, // `body`: the figure alone (2026-12-06)
    update(dt) {
      guard += dt;
      shown = clamp01(shown + (active && !lowered ? dt : -dt) / 0.45);
      holder.visible = shown > 0;
      holder.position.copy(camera.position);
      holder.quaternion.copy(camera.quaternion);
      holder.updateMatrixWorld(true);
      if (exchange) {
        exchange.t += dt;
        for (const event of duelTimeline(exchange.outcome)) {
          if (event.at <= exchange.t && !exchange.fired.has(event.at + event.kind)) { exchange.fired.add(event.at + event.kind); fire(event.kind); }
        }
        const gap = exchange.outcome.gap ?? 0;
        if (exchange.outcome.won && exchange.t >= DUEL_TIMES.fall + gap) down = exchange.t - DUEL_TIMES.fall - gap;
        if (exchange.t >= DUEL_TIMES.end + gap) { exchange = null; if (down === null) unstick(); }
      } else if (down !== null) down += dt;
      const t = exchange ? exchange.t : null;
      const outcome = exchange?.outcome ?? {};
      // 2026-12-06 (the owner): the Ninja dodges the lunge: the eye steps right and ducks as the blade comes down, this
      // frame only (the view places the camera again every frame).
      const ninja = weapon === 'shuriken';
      dodged = ninja && active ? dodgeAt(t, outcome) : 0;
      if (dodged > 0) {
        const step = dodgeOffset(dodged);
        ray.set(1, 0, 0).applyQuaternion(camera.quaternion);
        camera.position.addScaledVector(ray, step.right);
        camera.position.y += step.up;
        camera.rotateZ(step.roll);
        camera.updateMatrixWorld(true);
        holder.position.copy(camera.position);
        holder.quaternion.copy(camera.quaternion);
        holder.updateMatrixWorld(true);
      }
      // The character.
      if (foe) {
        // The Ninja's dodge: nothing meets the lunge, so it is not knocked back; it cuts on into the air.
        const pose = down !== null && !exchange ? fallenPose(down) : foePose(t, ninja && outcome.deflected ? { ...outcome, deflected: false } : outcome, guard);
        if (ninja && outcome.deflected && t !== null) { const on = lungeIntoAir(t); pose.x += on.x; pose.lean += on.lean; pose.sword += on.sword; }
        if (t === null && down === null && windup > 0) { pose.x += WIND.x * windup; pose.lean += WIND.lean * windup; pose.sword += WIND.sword * windup; }
        flinchT += dt;
        if (flinchT < 0.5 && down === null) { const jolt = flinchPose(flinchT); pose.x += jolt.x; pose.lean += jolt.lean; pose.twist += jolt.twist; }
        const { anim } = foe.rig;
        anim.position.set(pose.x, pose.y, 0);
        anim.rotation.set(0, pose.twist, pose.lean);
        const sword = foe.sword.group;
        sword.visible = active || down !== null;
        foe.sword.update?.(dt); // a cloud churns
        if (pose.dropped) {
          // Dropped: it falls from the hand to lie on the ground at the figure's feet.
          sword.position.set(lerp(0.13, 0.4, pose.dropped), lerp(0.41 * foe.height, 0.03, pose.dropped), lerp(0.26, 0.45, pose.dropped));
          sword.rotation.set(lerp(-0.45, -Math.PI / 2, pose.dropped), 0, lerp(-0.3, 0, pose.dropped));
        } else {
          sword.position.set(0.13 * (foe.height / 1.85), 0.41 * foe.height, 0.26 * (foe.height / 1.85));
          // About the hand: up and a little towards the player, turned in the plane the player sees by `sword`.
          sword.rotation.set(pose.sword, 0, -0.3);
        }
      }
      // The player's sword, in the camera's frame; gold while a critical is primed, pulsing.
      primedShown = clamp01(primedShown + (primed ? dt : -dt) / 0.35);
      glow.mesh.material.opacity = primedShown * (0.32 + 0.14 * Math.sin(guard * 5));
      glow.group.visible = primedShown > 0;
      starGlow.mesh.material.opacity = glow.mesh.material.opacity;
      starGlow.group.visible = glow.group.visible;
      grip.visible = !ninja;
      starGrip.visible = ninja;
      if (ninja) flyStar(t, dt);
      if (holder.visible && ninja) {
        holder.position.copy(camera.position);
        holder.quaternion.copy(camera.quaternion);
        placeStar(ninjaHandPose(t, outcome, guard));
        trail.visible = false;
      } else if (holder.visible) {
        holder.position.copy(camera.position);
        holder.quaternion.copy(camera.quaternion);
        const pose = playerPose(t, outcome, guard);
        placeMine(pose);
        const gap = outcome.gap ?? 0;
        const cut = t === null || !outcome.struck ? 0 : pulse(t, DUEL_TIMES.swing + 0.16, DUEL_TIMES.playerHit, DUEL_TIMES.playerHit + 0.3);
        // 2026-12-06: a critical's sweep back leaves its trail the other way (mirrored).
        const sweep = t === null || !gap ? 0 : pulse(t, DUEL_TIMES.playerHit + 0.04, DUEL_TIMES.playerHit + gap, DUEL_TIMES.playerHit + gap + 0.3);
        trail.visible = Math.max(cut, sweep) > 0.01;
        if (trail.visible) {
          trail.position.copy(grip.position);
          trail.scale.setScalar(grip.scale.x * mine.reach * 0.95);
          if (sweep > cut) trail.scale.x *= -1;
          trail.rotation.set(0, 0, 0);
          trail.material.opacity = 0.75 * Math.max(cut, sweep);
        }
      }
      // The red gash of a blow that got through: across the screen from the upper right, fading.
      gashT += dt;
      gash.visible = holder.visible && gashT < 0.45;
      if (gash.visible) {
        inFrame(0.62, 0.3, DUEL_LOOK.depth + 0.15, point);
        gash.position.copy(point);
        const { height, viewHeight } = frame();
        gash.scale.setScalar(Math.tan((camera.fov * Math.PI) / 360) * (DUEL_LOOK.depth + 0.15) * (height / viewHeight) * 1.3);
        gash.rotation.set(0, 0, 0.9);
        gash.material.opacity = 0.85 * (1 - smooth(gashT / 0.45));
      }
      tickBurst(clang, dt, 0.32);
      tickBurst(sparks, dt, 0.45);
      sparks.mesh.quaternion.copy(camera.quaternion);
      // The page shakes when the lunge gets through: the camera is moved a little, this frame only.
      shake.t += dt;
      if (shake.t < 0.4) {
        const k = (1 - shake.t / 0.4) * DUEL_LOOK.shake;
        camera.position.x += (Math.random() - 0.5) * k;
        camera.position.y += (Math.random() - 0.5) * k;
        holder.position.copy(camera.position);
      }
    },
    get state() {
      return { weapon, dodge: dodged, thrown: throws[0].thrown.group.visible ? (throws[0].stuck ? 'stuck' : 'flying') : null, thrownAll: throws.map((each) => (each.thrown.group.visible ? (each.stuck ? 'stuck' : 'flying') : null)), starHeld: starGrip.visible && star.group.visible, active, shown, windup, exchange: exchange ? { ...exchange.outcome, t: exchange.t, second: (exchange.outcome.gap ?? 0) > 0 && exchange.t >= DUEL_TIMES.playerHit + exchange.outcome.gap } : null, strikes: exchange ? [...exchange.fired].filter((key) => key.endsWith('strike')).length : 0, down, opponent: Boolean(foe), cloud: Boolean(foe?.cloud), swordInHand: Boolean(foe?.sword.group.parent), primed, flinching: flinchT < 0.5, flinches };
    },
    dispose() {
      dropFoe();
      home.remove(holder);
      home.remove(sparks.mesh);
      unstick();
      for (const { thrown } of throws) { thrown.group.parent?.remove(thrown.group); thrown.mesh.geometry.dispose(); }
      for (const mesh of [mine.mesh, glow.mesh, star.mesh, starGlow.mesh, trail, gash, clang.mesh, sparks.mesh]) { mesh.geometry.dispose(); mesh.material.dispose?.(); }
    },
  };
}
