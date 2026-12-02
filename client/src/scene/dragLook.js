// Round 259: look round with the mouse. On a computer the world on the left of the split can be dragged to turn the
// camera's line of sight, as the phone's tilt turns it (tilt.js): the same look source for the road's view
// (setLook), so the camera does the rest. Grab the world and pull it: dragging to the right turns the look to the left,
// dragging down turns it up, as a photo sphere does. The look stays where it was left until the next arrival
// (`recentre`). Pure, so it is unit-tested in Node; RoadView.jsx feeds it the mouse.

import { FREE_LOOK } from './tilt.js';

export const DRAG_LOOK = Object.freeze({
  perPixel: 0.0045, // radians of turn per pixel dragged
  threshold: 4, // pixels a press must move before it is a drag (less is a click)
});

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createDragLook(options = {}) {
  const config = { ...DRAG_LOOK, ...options };
  let look = { yaw: 0, pitch: 0 };
  let press = null; // { x, y, from, dragging }
  return {
    get look() { return { ...look }; },
    /** Whether the look is the default view's: nothing dragged since the last arrival, and no drag under way. */
    get idle() { return !press?.dragging && look.yaw === 0 && look.pitch === 0; },
    get dragging() { return Boolean(press?.dragging); },
    recentre() { look = { yaw: 0, pitch: 0 }; press = press ? { ...press, from: look } : null; },
    down(x, y) { press = { x, y, from: { ...look }, dragging: false }; },
    /** The pointer at (x, y); returns whether it is dragging. */
    move(x, y) {
      if (!press) return false;
      const [dx, dy] = [x - press.x, y - press.y];
      if (!press.dragging && Math.hypot(dx, dy) < config.threshold) return false;
      press.dragging = true;
      look = {
        yaw: clamp(press.from.yaw + dx * config.perPixel, -FREE_LOOK.maxYaw, FREE_LOOK.maxYaw),
        pitch: clamp(press.from.pitch + dy * config.perPixel, -FREE_LOOK.maxPitch, FREE_LOOK.maxPitch),
      };
      return true;
    },
    /** The press let go; returns whether it was a drag (so the click it ends can be ignored). */
    up() { const was = Boolean(press?.dragging); press = null; return was; },
  };
}
