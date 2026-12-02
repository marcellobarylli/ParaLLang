// Round 259: the drag look's hook (useDragLook.js), shared by the road's view and the dungeons'. On, the view gets
// the look source and a mouse drag turns it; off (the title screen, a camera circling a level), nothing is given.
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { useDragLook } from '../useDragLook.js';

afterEach(cleanup);

const setUp = () => {
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const view = { setLook: vi.fn() };
  return { canvasRef: { current: canvas }, viewRef: { current: view }, canvas, view };
};
const mouse = (type, x, y) => new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, bubbles: true });

test('on: the view gets the look, a drag turns it, and the eye goes wide while dragging', () => {
  globalThis.PointerEvent ??= class extends MouseEvent { constructor(type, init = {}) { super(type, init); Object.assign(this, { pointerId: init.pointerId, pointerType: init.pointerType }); } };
  const { canvasRef, viewRef, canvas, view } = setUp();
  const { result, unmount } = renderHook(() => useDragLook(canvasRef, viewRef, true, 'a'));
  expect(result.current).toBe(true);
  const source = view.setLook.mock.calls.at(-1)[0];
  expect(source).toBeTruthy();
  fireEvent(canvas, mouse('pointerdown', 100, 100));
  fireEvent(canvas, mouse('pointermove', 160, 100));
  expect(canvas.classList.contains('looking')).toBe(true);
  expect(source.look.yaw).toBeGreaterThan(0);
  fireEvent(canvas, mouse('pointerup', 160, 100));
  expect(canvas.classList.contains('looking')).toBe(false);
  unmount();
  expect(view.setLook).toHaveBeenLastCalledWith(null);
});

test('off (the title screen): no look is given and no eye', () => {
  const { canvasRef, viewRef, view } = setUp();
  const { result } = renderHook(() => useDragLook(canvasRef, viewRef, false, 'a'));
  expect(result.current).toBe(false);
  expect(view.setLook).not.toHaveBeenCalled();
});
