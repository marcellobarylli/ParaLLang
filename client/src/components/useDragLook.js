// Round 259: on a computer (a mouse; tilt off), the world can be dragged to look round (scene/dragLook.js), with an
// eye for a pointer over it. The road's view (RoadView.jsx) and the dungeons' (DungeonView.jsx) share it; each view
// takes the look source through its own setLook. Not on the title screen (the owner): there the camera is the title's.
import { useEffect, useState } from 'react';
import { createDragLook } from '../scene/dragLook.js';

/**
 * Feeds the mouse over `canvasRef`'s canvas to a drag look given to `viewRef`'s view while `enabled`. `key` names the
 * canvas (a new level is a new canvas). Returns whether the look is on, for the eye pointer's class.
 */
export function useDragLook(canvasRef, viewRef, enabled, key) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!enabled || !canvas || typeof window === 'undefined') return undefined;
    const source = createDragLook();
    let pointer = null;
    const down = (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      pointer = event.pointerId;
      source.down(event.clientX, event.clientY);
      canvas.setPointerCapture?.(pointer);
    };
    const move = (event) => {
      if (event.pointerId !== pointer) return;
      if (source.move(event.clientX, event.clientY)) canvas.classList.add('looking');
    };
    const up = (event) => {
      if (event.pointerId !== pointer) return;
      source.up();
      canvas.classList.remove('looking');
      canvas.releasePointerCapture?.(pointer);
      pointer = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    viewRef.current?.setLook(source);
    setOn(true);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.classList.remove('looking');
      viewRef.current?.setLook(null);
      setOn(false);
    };
  }, [canvasRef, viewRef, enabled, key]);
  return on;
}
