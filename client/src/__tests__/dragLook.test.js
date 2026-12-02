// Round 259: the mouse's look round the world (dragLook.js).
import { expect, test } from 'vitest';
import { DRAG_LOOK, createDragLook } from '../scene/dragLook.js';
import { FREE_LOOK } from '../scene/tilt.js';

test('a drag turns the look as a grabbed world: right looks left, down looks up; a click does nothing', () => {
  const source = createDragLook();
  expect(source.idle).toBe(true);
  source.down(100, 100);
  expect(source.move(102, 101)).toBe(false); // under the threshold: still a click
  expect(source.look).toEqual({ yaw: 0, pitch: 0 });
  expect(source.up()).toBe(false);
  source.down(100, 100);
  expect(source.move(200, 140)).toBe(true);
  expect(source.look.yaw).toBeCloseTo(100 * DRAG_LOOK.perPixel);
  expect(source.look.pitch).toBeCloseTo(40 * DRAG_LOOK.perPixel);
  expect(source.up()).toBe(true);
  // The next drag goes on from where the last one left the look.
  source.down(0, 0);
  source.move(100, 0);
  source.up();
  expect(source.look.yaw).toBeCloseTo(200 * DRAG_LOOK.perPixel);
  expect(source.idle).toBe(false);
});

test('the look keeps inside the free look\'s range and is straight ahead again on an arrival', () => {
  const source = createDragLook();
  source.down(0, 0);
  source.move(100000, -100000);
  expect(source.look).toEqual({ yaw: FREE_LOOK.maxYaw, pitch: -FREE_LOOK.maxPitch });
  source.up();
  source.recentre();
  expect(source.look).toEqual({ yaw: 0, pitch: 0 });
  expect(source.idle).toBe(true);
});
