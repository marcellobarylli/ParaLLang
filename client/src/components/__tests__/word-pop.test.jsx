// Round 228: Word Pop on the page, with the frames driven by hand (jsdom has no canvas to draw on). The answers are
// thrown here with the screen reader's buttons; the thumb's flick is played in client/scripts/wait-game-check.mjs.
import React from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import WordPop from '../WordPop.jsx';

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const WORDS = [
  { id: 'a', target: 'ciao', meaning: 'hello', meanings: ['hello'] },
  { id: 'b', target: 'grazie', meaning: 'thank you', meanings: ['thank you'] },
  { id: 'c', target: 'gatto', meaning: 'cat', meanings: ['cat'] },
  { id: 'd', target: 'cane', meaning: 'dog', meanings: ['dog'] },
];
const answerOf = (prompt) => { const word = WORDS.find((each) => each.target === prompt || each.meaning === prompt); return word.target === prompt ? word.meaning : word.target; };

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
const promptText = () => screen.getByText(/^The word: /).textContent.replace('The word: ', '');
const throwRight = () => act(() => screen.getByRole('button', { name: `Throw ${answerOf(promptText())}` }).click());

test('it opens the Spellbook, then a word and three answers; a wrong one leaves the word, the right one pops it and a new word comes', async () => {
  const frames = handFrames();
  const onDone = vi.fn();
  render(<WordPop ready={false} name="Gerald" load={async () => WORDS} onDone={onDone} frames={frames} />);
  const game = screen.getByRole('group', { name: 'Word Pop' });
  expect(screen.getByRole('status').textContent).toBe('Opening the Spellbook…');
  await waitFor(() => expect(frames.waiting).toBe(true));
  act(() => frames.run(0.1));
  expect(game.className).toContain('shown');
  expect(screen.getByRole('status').textContent).toBe('Waiting for Gerald. Flick the right translation at the word.');
  const throws = screen.getAllByRole('button', { name: /^Throw / });
  expect(throws).toHaveLength(3);
  const first = promptText();
  const wrong = throws.find((button) => button.textContent !== `Throw ${answerOf(first)}`);
  act(() => wrong.click());
  act(() => frames.run(0.8));
  expect(promptText()).toBe(first); // it passed through
  expect(screen.getByLabelText(/popped/).getAttribute('aria-label')).toBe('0 popped, 0 bank shots');
  throwRight();
  act(() => frames.run(0.5));
  expect(screen.getByLabelText(/popped/).getAttribute('aria-label')).toMatch(/^1 popped, [01] bank shots$/); // a throw that misses comes back off the top wall: a bank shot
  act(() => frames.run(1));
  expect(screen.getAllByRole('button', { name: /^Throw / })).toHaveLength(3); // a new word
  expect(onDone).not.toHaveBeenCalled();
});

test('the reply ready does not end the game: it ends at the next pop, and fades', async () => {
  const frames = handFrames();
  const onDone = vi.fn();
  const { rerender } = render(<WordPop ready={false} name="Gerald" load={async () => WORDS} onDone={onDone} frames={frames} />);
  await waitFor(() => expect(frames.waiting).toBe(true));
  act(() => frames.run(0.5));
  rerender(<WordPop ready name="Gerald" load={async () => WORDS} onDone={onDone} frames={frames} />);
  expect(screen.getByRole('status').textContent).toBe('Gerald has answered. Pop this one to read it.');
  act(() => frames.run(20));
  expect(frames.waiting).toBe(true); // still playing
  throwRight();
  act(() => frames.run(4));
  expect(frames.waiting).toBe(false);
  expect(screen.getByRole('group', { name: 'Word Pop' }).className).not.toContain('shown');
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  expect(onDone.mock.calls[0][0].popped).toBe(1); // a plain pop or, if the throw came off a wall, a bank shot
});

test('with fewer than three words (or none to be had) the meditation is asked for instead', async () => {
  const onEmpty = vi.fn();
  render(<WordPop ready={false} load={async () => WORDS.slice(0, 2)} onEmpty={onEmpty} frames={handFrames()} />);
  await waitFor(() => expect(onEmpty).toHaveBeenCalledOnce());
  cleanup();
  const again = vi.fn();
  render(<WordPop ready={false} load={() => Promise.reject(new Error('offline'))} onEmpty={again} frames={handFrames()} />);
  await waitFor(() => expect(again).toHaveBeenCalledOnce());
});

test('the store asks the server for the words (ahead, when it can), and falls back on the meanings its own Spellbook shows', async () => {
  const { createGameStore } = await import('../../stores/gameStore.js');
  const { DUNGEON } = await import('../../dungeon.js');
  const values = new Map([['parallang.learnerId', 'learner-1']]);
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: (key) => { values.delete(key); } };
  const getWaitWords = vi.fn(async () => ({ words: WORDS }));
  const store = createGameStore({ storage, dungeon: DUNGEON, api: { getWaitWords } });
  store.setState({ learnerId: 'learner-1' });
  expect(await store.getState().loadWaitWords()).toEqual(WORDS);
  expect(getWaitWords).toHaveBeenCalledWith('learner-1');
  // Asked for ahead (as a line arrives): the game takes those, and asks again next time.
  store.getState().prefetchWaitWords();
  expect(getWaitWords).toHaveBeenCalledTimes(2);
  expect(await store.getState().loadWaitWords()).toEqual(WORDS);
  expect(getWaitWords).toHaveBeenCalledTimes(2);
  getWaitWords.mockRejectedValueOnce(new Error('404'));
  store.setState({ spellbook: { cards: [{ vocabularyId: 'a', target: 'ciao', meanings: ['hello'] }, { vocabularyId: 'b', target: 'gatto', meanings: null }] } });
  expect(await store.getState().loadWaitWords()).toEqual([{ id: 'a', target: 'ciao', meaning: 'hello', meanings: ['hello'] }]);
});

test('each pop is kept in the save slot, and the next game starts from the word popped longest ago', async () => {
  const { createGameStore, POP_SEEN_KEY } = await import('../../stores/gameStore.js');
  const { DUNGEON } = await import('../../dungeon.js');
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: (key) => { values.delete(key); } };
  const store = createGameStore({ storage, dungeon: DUNGEON, api: {} });
  const frames = handFrames();
  render(<WordPop ready={false} name="Gerald" load={async () => WORDS} seen={store.getState().popSeen} onPop={store.getState().markPopped} frames={frames} />);
  await waitFor(() => expect(frames.waiting).toBe(true));
  act(() => frames.run(0.2));
  expect(['ciao', 'hello']).toContain(promptText()); // the top of the stack (asked in either language)
  throwRight();
  act(() => frames.run(0.6));
  expect(Object.keys(store.getState().popSeen)).toEqual(['a']);
  expect([...values.keys()].some((key) => key.endsWith(POP_SEEN_KEY))).toBe(true);
  cleanup();
  const again = createGameStore({ storage, dungeon: DUNGEON, api: {} }); // a reload: the stack is read back
  expect(Object.keys(again.getState().popSeen)).toEqual(['a']);
  const next = handFrames();
  render(<WordPop ready={false} name="Gerald" load={async () => WORDS} seen={again.getState().popSeen} frames={next} />);
  await waitFor(() => expect(next.waiting).toBe(true));
  act(() => next.run(0.2));
  expect(['grazie', 'thank you']).toContain(promptText());
});

test('round 234: a pop is heard and the word is said in the language, a moment after the pop', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const frames = handFrames();
    const sounds = { thrown: vi.fn(), rebound: vi.fn(), popped: vi.fn(), slide: vi.fn(), stop: vi.fn() };
    const onSay = vi.fn();
    render(<WordPop ready={false} name="Gerald" load={async () => WORDS} sounds={sounds} onSay={onSay} frames={frames} />);
    await vi.waitFor(() => expect(frames.waiting).toBe(true));
    act(() => frames.run(0.2));
    const word = WORDS.find((each) => each.target === promptText() || each.meaning === promptText());
    throwRight();
    act(() => frames.run(0.6));
    expect(sounds.thrown).toHaveBeenCalled();
    expect(sounds.popped).toHaveBeenCalledOnce();
    expect(onSay).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(200); });
    expect(onSay).toHaveBeenCalledWith(word.target);
    expect(sounds.slide).toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});
