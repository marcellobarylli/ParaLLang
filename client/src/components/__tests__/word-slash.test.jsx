// 2026-12-05 (the owner): Word Slash's page (WordSlash.jsx): three answers as buttons, the sense said, a tap passed to
// the view's game, its outcome shown, and the score handed on once the game is over.
import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WordSlash, { typeFor } from '../WordSlash.jsx';

afterEach(cleanup);

function fakeGame() {
  let listen = () => {};
  const game = {
    playing: false,
    state: { playing: false },
    start: vi.fn(({ onEvent }) => { listen = onEvent; game.playing = true; onEvent({ kind: 'deal', text: 'ciao', sense: 'target', options: ['house', 'hello', 'dog'] }); return true; }),
    setReady: vi.fn(),
    pick: vi.fn((index) => { listen({ kind: index === 1 ? 'hit' : 'wound', index, right: 1, text: 'ciao', answer: 'hello', first: true }); return index === 1 ? 'hit' : 'wound'; }),
    stop: vi.fn(() => { game.playing = false; }),
    emit: (event) => listen(event),
  };
  return game;
}

test('the answers are buttons; a tap goes to the game, and a wrong one shows the right answer green, with no text', async () => {
  const user = userEvent.setup();
  const game = fakeGame();
  const onDone = vi.fn();
  render(<WordSlash game={game} ready={false} name="Bianca" languageName="Italian" load={() => []} onDone={onDone} onFail={() => {}} />);
  expect(await screen.findByRole('button', { name: 'hello' })).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull(); // 2026-12-06 (the owner): no line of instructions
  await user.click(screen.getByRole('button', { name: 'dog' }));
  expect(game.pick).toHaveBeenCalledWith(2);
  expect(screen.getByRole('button', { name: 'dog' }).className).toMatch(/wrong/);
  expect(screen.getByRole('button', { name: 'hello' }).className).toMatch(/right/);
  expect(screen.getByRole('button', { name: 'house' }).disabled).toBe(true);
  expect(screen.queryByText(/ciao = hello/)).toBeNull(); // and no label of the translation: the colours tell it
  act(() => game.emit({ kind: 'deal', text: 'cane', sense: 'meaning', options: ['cane', 'casa', 'pane'] }));
  expect(screen.getByRole('button', { name: 'cane' }).disabled).toBe(false);
  act(() => game.emit({ kind: 'done', hits: 0, wounds: 1, popIds: [] }));
  expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ hits: 0, wounds: 1 }));
});

test('without three words it hands back at once', async () => {
  const game = { ...fakeGame(), start: vi.fn(() => false) };
  const onFail = vi.fn();
  render(<WordSlash game={game} ready={false} load={() => []} onDone={() => {}} onFail={onFail} />);
  await vi.waitFor(() => expect(onFail).toHaveBeenCalled());
});

test('the type is as large as lets the longest word fit unbroken', () => {
  expect(typeFor(['ciao', 'hello', 'dog'])).toBe(1.2);
  expect(typeFor(['buongiorno', 'ciao', 'casa'])).toBe(1);
  expect(typeFor(['good evening', 'arrivederci!', 'ciao'])).toBe(0.86);
});
