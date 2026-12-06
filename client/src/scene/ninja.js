// 2026-12-06 (the owner): the Ninja's side of the duel (duel.js plays it when the player's class is the Ninja). The
// Knight parries the character's lunge with the sword and strikes back with it; the Ninja holds a shuriken in first
// person, dodges the lunge (the eye steps aside and ducks as the blade comes down, and the character's cut follows
// through into the air), and strikes back by throwing the shuriken, which spins into the character's chest and sticks.
// A fresh one is drawn into the hand after the throw. The exchange keeps the duel's times (DUEL_TIMES), so its length,
// its sounds and its events are the Knight's.
//
// Pure: poses for a time into an exchange, for duel.js and the tests. duel.js imports this file and this file reads
// duel.js's times, so they are read inside the functions only (never while the modules load).
import { DUEL_TIMES } from './duel.js';

/** The throw's times, in seconds into an exchange. */
export const ninjaTimes = () => ({
  release: DUEL_TIMES.swing + 0.08, // the shuriken leaves the hand, and lands at DUEL_TIMES.playerHit
  redraw: DUEL_TIMES.playerHit + 0.3, // a fresh one comes up into the hand,
  drawn: DUEL_TIMES.playerHit + 0.65, // and is held again
});

export const NINJA_LOOK = Object.freeze({
  grip: Object.freeze([0.74, 0.86]), // where the held shuriken is, in fractions of the free frame across and down,
  near: Object.freeze([0.78, 0.86]), // and in a fight (the camera stepped in)
  span: 0.2, // its width, a share of the free frame's height,
  nearSpan: 0.26, // and in a fight
  flying: 2.4, // the thrown one's scale (a real shuriken is 22 cm: too small to follow at 3.4 m)
  spin: 26, // radians a second, in flight
  dodge: Object.freeze({ side: 0.55, duck: 0.16, roll: 0.12 }), // metres to the right and down, radians of lean
});

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
// A pulse: up from `a` to its peak at `b` and down to nothing by `c` (seconds).
const pulse = (t, a, b, c) => (t <= a || t >= c ? 0 : t < b ? smooth((t - a) / (b - a)) : 1 - smooth((t - b) / (c - b)));

/**
 * The dodge at `t` seconds into an exchange whose lunge was answered ({ deflected }): how far the eye has stepped,
 * 0 to 1. It is fullest as the blade comes down (DUEL_TIMES.foeHit) and back by 0.85 s. Nothing when the blow got
 * through, or on guard (t null).
 */
export function dodgeAt(t, { deflected = true } = {}) {
  if (t === null || !deflected) return 0;
  return pulse(t, 0.08, DUEL_TIMES.foeHit - 0.02, 0.85);
}

/** The eye's offset for a dodge of `k` (0 to 1): metres along the camera's right and up, and its lean (radians). */
export function dodgeOffset(k) {
  const { side, duck, roll } = NINJA_LOOK.dodge;
  return { right: side * k, up: -duck * k, roll: -roll * k };
}

/** What the dodged character's lunge adds to its pose (duel.js foePose, as a lunge that got through): it cuts on into the air. */
export function lungeIntoAir(t) {
  if (t === null) return { x: 0, lean: 0, sword: 0 };
  const on = pulse(t, DUEL_TIMES.foeHit - 0.05, DUEL_TIMES.foeHit + 0.12, 0.9);
  return { x: 0.18 * on, lean: -0.12 * on, sword: -0.5 * on };
}

/**
 * The held shuriken at `t` seconds into an exchange, in the camera's free frame: { x, y } offsets in fractions of the
 * frame's height, `turn` (its spin about its own axis), `tilt` (tipped back, radians), and `held` (0 to 1: 0 once
 * thrown, until a fresh one is drawn). `guard` is the time on guard. Pure.
 */
export function ninjaHandPose(t, { deflected = true, struck = false, gap = 0 } = {}, guard = 0) {
  const pose = { x: 0.004 * Math.sin(guard * 1.7), y: 0.006 * Math.sin(guard * 2.3), turn: 0.25 * Math.sin(guard * 0.9), tilt: 0.55, held: 1 };
  if (t === null) return pose;
  // Stepping aside, the hand comes in a little and up; caught by the blow, it drops.
  const dodge = dodgeAt(t, { deflected });
  pose.x -= 0.06 * dodge;
  pose.y += 0.05 * dodge;
  if (!deflected) {
    const late = pulse(t, DUEL_TIMES.foeHit, DUEL_TIMES.foeHit + 0.08, 0.9);
    pose.y -= 0.16 * late;
  }
  if (struck) {
    const NINJA_TIMES = ninjaTimes();
    // Drawn back past the ear, then flung: the hand follows through towards the character, empty.
    const back = pulse(t, DUEL_TIMES.swing - 0.1, DUEL_TIMES.swing + 0.04, NINJA_TIMES.release + 0.02);
    // 2026-12-06 (the owner): a critical flings a second one `gap` seconds after the first, from the same hand.
    const fling = Math.max(pulse(t, NINJA_TIMES.release - 0.04, NINJA_TIMES.release + 0.06, NINJA_TIMES.release + (gap ? gap : 0.4)),
      gap ? pulse(t, NINJA_TIMES.release + gap - 0.08, NINJA_TIMES.release + gap + 0.04, NINJA_TIMES.release + gap + 0.4) : 0);
    pose.x += 0.08 * back - 0.22 * fling;
    pose.y += 0.16 * back + 0.06 * fling;
    pose.tilt += -0.5 * back + 0.3 * fling;
    pose.turn += 4 * smooth((t - (DUEL_TIMES.swing - 0.1)) / 0.3);
    const last = NINJA_TIMES.release + gap; // the last one leaves the hand
    if (gap && t >= NINJA_TIMES.release && t < NINJA_TIMES.release + 0.06) pose.held = 0; // the next one, taken up at once
    else if (t >= last && t < NINJA_TIMES.redraw + gap) pose.held = 0;
    else if (t >= NINJA_TIMES.redraw + gap) {
      // The fresh one comes up from below.
      const up = smooth((t - NINJA_TIMES.redraw - gap) / (NINJA_TIMES.drawn - NINJA_TIMES.redraw));
      pose.held = up;
      pose.y -= 0.35 * (1 - up);
    }
  }
  return pose;
}

/**
 * Where the thrown shuriken is at `t`, 0 (left the hand) to 1 (in the character), with a little rise and fall over the
 * way; null when it is not in the air. Pure.
 */
export function flightAt(t, { struck = false, gap = 0 } = {}, n = 0) {
  const NINJA_TIMES = ninjaTimes();
  // 2026-12-06 (the owner): a critical's second shuriken (n 1) flies the same way `gap` seconds behind the first.
  if (n > 0 && !(gap > 0)) return null;
  const late = n > 0 ? gap : 0;
  if (t === null || !struck || t < NINJA_TIMES.release + late) return null;
  const k = clamp01((t - NINJA_TIMES.release - late) / (DUEL_TIMES.playerHit - NINJA_TIMES.release));
  return { k, rise: 0.12 * Math.sin(Math.PI * k), landed: t >= DUEL_TIMES.playerHit + late };
}
