// 2026-12-06 (the owner): the Ninja needs distance. The 3D Word Pop (the Ninja's game) was more of a challenge from the
// distance the camera held before a fight stepped it in (roadDirector.js ROAD_CAMERA.duel, director.js FIGHT_STAND).
// So while it is played the camera leaps back to `distance` metres from the figure, in an arc `height` metres high over
// `seconds`, and leaps forward the same way when it is over. Anything the duel plays meanwhile (a dodge) waits until
// the camera has landed. Pure: the directors (roadDirector.js, director.js) and the views read it.
export const NINJA_LEAP = Object.freeze({ distance: 9, seconds: 0.6, height: 0.9 });

const clamp01 = (t) => Math.min(1, Math.max(0, Number(t) || 0));

/** How far back the leap has gone at `back` (0 standing, 1 landed back), eased: a slow push off and a soft landing. */
export function leapShare(back) {
  const t = clamp01(back);
  return t * t * (3 - 2 * t);
}

/** How high over its path the eye is at `back`, in metres: nothing on the ground, the arc's top halfway. */
export function leapLift(back) {
  return Math.sin(Math.PI * clamp01(back)) * NINJA_LEAP.height;
}

/** `back` a step of `dt` seconds on, towards `wanted` (true: back, false: forward). */
export function leapStep(back, wanted, dt) {
  const step = Math.max(0, Number(dt) || 0) / NINJA_LEAP.seconds;
  return wanted ? Math.min(1, back + step) : Math.max(0, back - step);
}
