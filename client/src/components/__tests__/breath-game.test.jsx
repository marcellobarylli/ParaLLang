// Round 214: the breathing on the page, with the frames driven by hand (jsdom has no canvas to draw on).
import React from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import BreathGame, { BREATH_START, BreathIntro, angleOf } from '../BreathGame.jsx';
import SettingsSheet from '../SettingsSheet.jsx';
import { createGameStore } from '../../stores/gameStore.js';
import { loadDisplay } from '../../display.js';
import { DUNGEON } from '../../dungeon.js';

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function handFrames() {
  let pending = null;
  let now = 0;
  return {
    request: (callback) => { pending = callback; return 1; },
    cancel: () => { pending = null; },
    run(seconds) { for (let t = 0; t < seconds && pending; t += 1 / 60) { const callback = pending; pending = null; now += 1000 / 60; callback(now); } },
    get waiting() { return pending !== null; },
  };
}

test('it comes in with a breath in, has no text, and with the reply ready at once still breathes three whole breaths', async () => {
  const frames = handFrames();
  const onDone = vi.fn();
  render(<BreathGame ready onDone={onDone} frames={frames} />);
  const game = screen.getByRole('group', { name: 'Breathing' });
  expect(game.className).not.toContain('shown');
  act(() => frames.run(0.1));
  expect(game.className).toContain('shown');
  expect(game.textContent).toBe(''); // nothing is written during the breathing
  expect(game.dataset.phase).toBe('in');
  act(() => frames.run(4.1 + 2)); // the lead-in (70 degrees, about 1.94 s) comes first
  expect(game.dataset.phase).toBe('out');
  act(() => frames.run(25));
  expect(game.dataset.cycle).toBe('2');
  expect(game.dataset.closing).toBe('yes');
  expect(frames.waiting).toBe(true);
  expect(onDone).not.toHaveBeenCalled();
  act(() => frames.run(1.5));
  expect(frames.waiting).toBe(false);
  expect(game.dataset.phase).toBe('out'); // it ends on the breath out
  expect(game.className).not.toContain('shown');
  await waitFor(() => expect(onDone).toHaveBeenCalledWith({ cycles: 3, kept: 0, perfect: 0 }), { timeout: 2000 });
});

test('with no reply it keeps breathing past three breaths, and ends with the breath in which the reply comes', async () => {
  const frames = handFrames();
  const onDone = vi.fn();
  const { rerender } = render(<BreathGame ready={false} onDone={onDone} frames={frames} />);
  const game = screen.getByRole('group', { name: 'Breathing' });
  act(() => frames.run(42));
  expect(game.dataset.cycle).toBe('4');
  expect(game.dataset.phase).toBe('in');
  expect(frames.waiting).toBe(true);
  rerender(<BreathGame ready onDone={onDone} frames={frames} />);
  act(() => frames.run(7.5));
  expect(frames.waiting).toBe(true); // the breath is finished first
  expect(onDone).not.toHaveBeenCalled();
  act(() => frames.run(2.7)); // (the 1.94 s lead-in is part of the time)
  expect(frames.waiting).toBe(false);
  await waitFor(() => expect(onDone).toHaveBeenCalledWith({ cycles: 5, kept: 0, perfect: 0 }), { timeout: 2000 });
});

test('the panel is held for the breath in and let go at the turn; the space bar holds it too', () => {
  const frames = handFrames();
  render(<BreathGame ready={false} onDone={() => {}} frames={frames} />);
  const game = screen.getByRole('group', { name: 'Breathing' });
  act(() => frames.run(0.5 + 70 / 36)); // the lead-in, then half a second of the breath in
  fireEvent.pointerDown(game, { pointerId: 1 });
  act(() => frames.run(0.1));
  expect(game.dataset.held).toBe('yes');
  act(() => frames.run(3.4)); // four seconds: the turn
  fireEvent.pointerUp(game, { pointerId: 1 });
  act(() => frames.run(0.1));
  expect(game.dataset.held).toBe('no');
  expect(game.dataset.kept).toBe('1');
  act(() => frames.run(5.9)); // ten seconds: the next breath begins
  fireEvent.keyDown(game, { key: ' ', code: 'Space' });
  act(() => frames.run(0.1));
  expect(game.dataset.held).toBe('yes');
  expect(game.dataset.kept).toBe('2');
  fireEvent.keyUp(game, { key: ' ', code: 'Space' });
  act(() => frames.run(0.1));
  expect(game.dataset.held).toBe('no');
});

test('the few words before the first breathing: the guidebook entry, and a button that begins', () => {
  const onBegin = vi.fn();
  render(<BreathIntro entry={{ id: 'the_breath', title: 'A breath while you wait', segments: [{ text: 'Nobody here answers at once.' }] }} onBegin={onBegin} />);
  const card = screen.getByRole('dialog', { name: 'A breath while you wait' });
  expect(card.textContent).toContain('Nobody here answers at once.');
  expect(card.textContent).toContain('Entered in your guidebook.');
  act(() => screen.getByRole('button', { name: 'Begin' }).click());
  expect(onBegin).toHaveBeenCalledOnce();
});

test('the breathing is on unless switched off in Settings ("While you wait"), and the choice is kept in this browser', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
  expect(loadDisplay(storage).breathing).toBe(true);
  expect(loadDisplay(storage).waitMode).toBe('slash'); // 2026-12-05: Word Slash is the default
  values.set('parallang.display', JSON.stringify({ waitGame: false })); // a display saved before round 214: on, whatever the old game's switch said
  expect(loadDisplay(storage).breathing).toBe(true);
  expect('waitGame' in loadDisplay(storage)).toBe(false);
  const store = createGameStore({ storage, dungeon: DUNGEON });
  expect(store.getState().display.breathing).toBe(true);
  const view = () => {
    const { display, setWaitMode } = store.getState();
    return render(<SettingsSheet settings={{ serverUrl: '', token: '' }} onSave={() => {}} onClose={() => {}} waitMode={display.breathing ? display.waitMode : 'none'} onWaitMode={setWaitMode} />);
  };
  const first = view();
  const box = screen.getByLabelText('While you wait');
  expect([...box.options].map((option) => option.textContent)).toEqual(['Word Slash', 'Word Pop', 'Word Pop 3D', 'Meditation', 'Space Invaders', 'Nothing']);
  expect(box.value).toBe('slash');
  act(() => { fireEvent.change(box, { target: { value: 'none' } }); });
  expect(store.getState().display.breathing).toBe(false);
  expect(loadDisplay(storage).breathing).toBe(false);
  expect(loadDisplay(storage).waitMode).toBe('slash'); // the mode is kept for when it is switched on again
  first.unmount();
  view();
  expect(screen.getByLabelText('While you wait').value).toBe('none');
});

// Round 214: where the ring's points are and which way the light goes. Canvas angles: 0 is east, growing clockwise.
// The points follow the breathing guideline (4 s in, 6 s out): "in" at the top, "out" 40 % of the way round.
test('the breath in is at the top, the breath out 144 degrees on, and the light goes clockwise round', () => {
  const at = (share) => [Math.cos(angleOf(share)), Math.sin(angleOf(share))];
  const degrees = (share) => ((Math.atan2(at(share)[0], -at(share)[1]) * 180) / Math.PI + 360) % 360; // clockwise from north
  expect(BREATH_START).toBeCloseTo(-Math.PI / 2, 12);
  expect(degrees(0)).toBeCloseTo(0, 9);
  expect(degrees(0.4)).toBeCloseTo(144, 9);
  expect(degrees(0.25)).toBeCloseTo(90, 9);
  expect(degrees(-70 / 360)).toBeCloseTo(290, 9); // where the light is when it sets off: 70 degrees before the "in"
});

// Round 226: the breath's light is pale blue while breathing in and gold while breathing out, turning over a second
// or so at each turn.
test('the breath\'s light is blue for the breath in and turns gold for the breath out, with no jump', async () => {
  const { inShare } = await import('../BreathGame.jsx');
  const { BREATH } = await import('../../breath.js');
  expect(inShare({ phase: 'in', t: -1 })).toBe(1);
  expect(inShare({ phase: 'in', t: 3 })).toBe(1);
  expect(inShare({ phase: 'out', t: 0 })).toBe(1);
  expect(inShare({ phase: 'out', t: 0.6 })).toBeCloseTo(0.5);
  expect(inShare({ phase: 'out', t: BREATH.exhale / 2 })).toBe(0);
  expect(inShare({ phase: 'out', t: BREATH.exhale })).toBeCloseTo(1);
});
