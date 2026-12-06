// 2026-12-06 (the owner): the menu's Minigames. Every wait game, played until Stop: a 3D game at the view's opponent
// (the view is asked to stand one there), a 2D game over the screen; a lost Invaders starts again.
import React from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MINIGAMES, MinigamesSheet, Practice } from '../Minigames.jsx';
import WaitGame, { PRACTICE_AGAIN_S } from '../WaitGame.jsx';

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test('the list offers all five games; the 3D ones only where a figure can be stood', () => {
  const onPick = vi.fn();
  const { rerender } = render(<MinigamesSheet can3D={false} onPick={onPick} onClose={() => {}} />);
  const names = screen.getAllByRole('button').map((button) => button.textContent);
  expect(MINIGAMES.map((game) => game.label)).toEqual(['Word Slash', 'Word Pop 3D', 'Word Hockey', 'Invaders', 'Breathing']);
  for (const label of MINIGAMES.map((game) => game.label)) expect(names.some((text) => text.startsWith(label))).toBe(true);
  expect(screen.getByRole('button', { name: /^Word Slash/ }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: /^Word Pop 3D/ }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: /^Invaders/ }));
  expect(onPick).toHaveBeenCalledWith('invaders');
  rerender(<MinigamesSheet can3D onPick={onPick} onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: /^Word Slash/ }));
  expect(onPick).toHaveBeenLastCalledWith('slash');
});

test('a 3D game asks the view for an opponent with its weapon, starts once one stands there, never ready, and lets it go at Stop', async () => {
  const view = { setPractice: vi.fn(), duel: { opponent: false } };
  const slash = { start: vi.fn(() => true), setReady: vi.fn(), stop: vi.fn(), playing: true, elapsed: 0, state: {} };
  const onStop = vi.fn();
  const { unmount } = render(<Practice id="slash" name="Gerald" view={view} slash={slash} thrown={null} load={async () => ['a', 'b', 'c']} seen={{}} onStop={onStop} />);
  expect(view.setPractice).toHaveBeenCalledWith({ on: true, weapon: 'sword' });
  expect(slash.start).not.toHaveBeenCalled(); // nobody to fight yet
  view.duel.opponent = true;
  await waitFor(() => expect(slash.start).toHaveBeenCalledOnce());
  expect(slash.setReady).not.toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(onStop).toHaveBeenCalledOnce();
  unmount();
  expect(slash.stop).toHaveBeenCalled();
  expect(view.setPractice).toHaveBeenLastCalledWith({ on: false });
});

test('the Ninja\'s game is played with the shuriken', () => {
  const view = { setPractice: vi.fn(), duel: { opponent: false } };
  render(<Practice id="throw" name="Gerald" view={view} slash={null} thrown={null} load={async () => []} seen={{}} onStop={() => {}} />);
  expect(view.setPractice).toHaveBeenCalledWith({ on: true, weapon: 'shuriken' });
});

test('a 2D game needs no view', () => {
  render(<Practice id="invaders" name="Gerald" view={null} slash={null} thrown={null} load={async () => []} seen={{}} onStop={() => {}} />);
  expect(screen.getByRole('group', { name: 'Waiting game' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
});

function handFrames() {
  let pending = null;
  let now = 0;
  return {
    request: (callback) => { pending = callback; return 1; },
    cancel: () => { pending = null; },
    run(seconds) { for (let t = 0; t < seconds && pending; t += 1 / 60) { const callback = pending; pending = null; now += 1000 / 60; callback(now); } },
  };
}

test('practised, a lost Invaders starts again by itself', () => {
  const frames = handFrames();
  const onDone = vi.fn();
  render(<WaitGame ready={false} practice onDone={onDone} frames={frames} random={() => 0.02} />); // they come down the left edge, away from the figure
  act(() => frames.run(20));
  const game = screen.getByRole('group', { name: 'Waiting game' });
  let lostSeen = game.className.includes('lost');
  for (let k = 0; k < 40 && !lostSeen; k += 1) { act(() => frames.run(0.5)); lostSeen = game.className.includes('lost'); }
  expect(lostSeen).toBe(true);
  expect(screen.getByRole('status').textContent).toBe('One got through. Again…');
  act(() => frames.run(PRACTICE_AGAIN_S + 0.1));
  expect(game.className).not.toContain('lost');
  expect(screen.getByRole('status').textContent).toBe('Drag left and right.');
  expect(onDone).not.toHaveBeenCalled();
});
