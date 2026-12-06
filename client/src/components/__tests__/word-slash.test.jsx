// 2026-12-05 (the owner): Word Slash's page (WordSlash.jsx): three answers as buttons, the sense said, a tap passed to
// the view's game, its outcome shown, and the score handed on once the game is over.
// 2026-12-06 (the owner): no instructions or translation labels; a deflect turn with a guard and a bar of time.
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
    start: vi.fn(({ onEvent }) => { listen = onEvent; game.playing = true; onEvent({ kind: 'deal', turn: 'strike', text: 'ciao', sense: 'target', options: ['house', 'hello', 'dog'], window: null }); return true; }),
    setReady: vi.fn(),
    pick: vi.fn((index) => { listen({ kind: index === 1 ? 'hit' : 'blocked', index, right: 1, text: 'ciao', answer: 'hello', first: true }); return index === 1 ? 'hit' : 'blocked'; }),
    stop: vi.fn(() => { game.playing = false; }),
    emit: (event) => listen(event),
  };
  return game;
}

// 2026-12-06 (the owner): no line of instructions and no label of the translation; turn by turn.
test('the answers are buttons; a tap goes to the game, its colours tell the answer, and no text is shown', async () => {
  const user = userEvent.setup();
  const game = fakeGame();
  const onDone = vi.fn();
  const { container } = render(<WordSlash game={game} ready={false} name="Bianca" languageName="Italian" load={() => []} onDone={onDone} onFail={() => {}} />);
  expect(await screen.findByRole('button', { name: 'hello' })).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'dog' }));
  expect(game.pick).toHaveBeenCalledWith(2);
  expect(screen.getByRole('button', { name: 'dog' }).className).toMatch(/wrong/);
  expect(screen.getByRole('button', { name: 'hello' }).className).toMatch(/right/);
  expect(screen.getByRole('button', { name: 'house' }).disabled).toBe(true);
  expect(screen.queryByText(/ciao = hello/)).toBeNull();
  expect(container.ownerDocument.querySelector('.word-slash.strike')).toBeTruthy();
  // The deflect turn: the guard and the bar of the time left; none in time is a wound, and the answer is shown.
  act(() => game.emit({ kind: 'deal', turn: 'deflect', text: 'cane', sense: 'meaning', options: ['cane', 'casa', 'pane'], window: 4.5 }));
  expect(container.ownerDocument.querySelector('.word-slash.deflect')).toBeTruthy();
  expect(container.ownerDocument.querySelector('.word-slash-time span').style.animationDuration).toBe('4.5s');
  act(() => game.emit({ kind: 'wound', turn: 'deflect', index: null, right: 0, late: true, text: 'dog', answer: 'cane', first: true }));
  expect(screen.getByRole('button', { name: 'cane' }).className).toMatch(/right/);
  expect(screen.getByRole('button', { name: 'casa' }).disabled).toBe(true);
  expect(container.ownerDocument.querySelector('.word-slash-time')).toBeNull();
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
