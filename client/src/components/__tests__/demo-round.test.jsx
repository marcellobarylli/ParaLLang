// 2026-12-06 (the owner): the demo's encounters once its spoken conversations are used up: a screen of the new words
// (from the curriculum's own entries), then the class's game, at the encounter's and the Spellbook's words.
import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DemoRound, { NewWords, demoDeck, newWordsOf } from '../DemoRound.jsx';
import { INTROS } from '../../intros.js';

const WORDS = [
  { id: 'c_ciao', target: 'ciao', meaning: 'hello', meanings: ['hello', 'hi'], pos: 'interjection', example: { target: 'Ciao, Marta!', english: 'Hi, Marta!' }, note: 'Informal.' },
  { id: 'c_grazie', target: 'grazie', meaning: 'thank you', meanings: ['thank you'], pos: 'interjection', example: { target: 'Grazie mille!', english: 'Thanks a lot!' } },
  { id: 'c_casa', target: 'casa', meaning: 'house', meanings: ['house', 'home'], pos: 'noun', example: { target: 'La mia casa.', english: 'My house.' } },
];

describe('the demo round', () => {
  test('the new words are those the Spellbook does not hold', () => {
    expect(newWordsOf(WORDS, [{ vocabularyId: 'c_grazie' }]).map((word) => word.id)).toEqual(['c_ciao', 'c_casa']);
    expect(newWordsOf(WORDS, [])).toHaveLength(3);
  });

  test('the game\'s words: the encounter\'s first, then the Spellbook\'s, each once', () => {
    const deck = demoDeck(WORDS.slice(0, 2), [{ id: 'c_grazie', target: 'grazie' }, { id: 'c_pane', target: 'pane' }]);
    expect(deck.map((word) => word.id)).toEqual(['c_ciao', 'c_grazie', 'c_pane']);
  });

  test('the screen shows each word with its part of speech, meanings, example and note, and Play goes on', async () => {
    const onPlay = vi.fn();
    render(<NewWords words={WORDS} name="Marta" gameLabel="fight" goal={5} onPlay={onPlay} />);
    expect(screen.getByRole('dialog', { name: 'New words' })).toBeTruthy();
    expect(screen.getByText(/then fight with Marta: 5 right answers move you on/)).toBeTruthy();
    expect(screen.getByText('ciao')).toBeTruthy();
    expect(screen.getByText(/hello, hi/)).toBeTruthy();
    expect(screen.getByText('Ciao, Marta!')).toBeTruthy();
    expect(screen.getByText('Informal.')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Play' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  test('with no new words the game starts at once, at the character (the view\'s practice), and falls back without one', async () => {
    vi.useFakeTimers();
    const view = { setPractice: vi.fn(), duel: { opponent: false } };
    const onFallback = vi.fn();
    const pop = { reason: 'demo', goal: 5, words: WORDS };
    const { unmount } = render(<DemoRound pop={pop} game="slash" weapon="sword" name="Marta" cards={WORDS.map((word) => ({ vocabularyId: word.id }))} view={view} slash={null} thrown={null} loadMore={() => []} onFinish={() => {}} onFallback={onFallback} />);
    expect(screen.queryByRole('dialog', { name: 'New words' })).toBeNull();
    expect(view.setPractice).toHaveBeenCalledWith({ on: true, weapon: 'sword' });
    vi.advanceTimersByTime(4200);
    expect(onFallback).toHaveBeenCalled(); // nobody to fight: Word Hockey
    unmount();
    expect(view.setPractice).toHaveBeenLastCalledWith({ on: false });
    vi.useRealTimers();
  });

  // 2026-12-10 (the owner): the class game's card is shown once, just before its first game.
  test('the class game\'s card comes before the first game, after the new words', async () => {
    const view = { setPractice: vi.fn(), duel: { opponent: false } };
    const onTold = vi.fn();
    const pop = { reason: 'demo', goal: 5, words: WORDS };
    render(<DemoRound pop={pop} game="slash" weapon="sword" name="Marta" cards={[]} view={view} slash={null} thrown={null} loadMore={() => []} onFinish={() => {}} onFallback={() => {}} intro={INTROS.slash_wait} onTold={onTold} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('dialog', { name: 'Word Slash' })).toBeTruthy();
    expect(view.setPractice).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Begin' }));
    expect(onTold).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog', { name: 'Word Slash' })).toBeNull();
    expect(view.setPractice).toHaveBeenCalledWith({ on: true, weapon: 'sword' });
  });
});
