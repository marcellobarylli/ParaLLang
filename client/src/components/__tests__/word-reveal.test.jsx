// The owner (2026-12-01): a colour-matched line and its translation appear one word at a time, in both languages
// together; sentence pairs in order, each pair starting and ending at the same moment on both sides.
import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import BilingualText from '../BilingualText.jsx';
import SettingsSheet from '../SettingsSheet.jsx';
import { loadDisplay, saveDisplay } from '../../display.js';
import { WORD_REVEAL, revealPlan, shownAt, wordCount, wordTokens } from '../../wordReveal.js';
import { pairSentences } from '../../sentences.js';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const language = { code: 'it', name: 'Italian', tag: 'it-IT' };
let next = 0;
const message = (native, translation) => ({ id: `line-${(next += 1)}`, protected: false, dialogue: { speaker: 'Hub', native, translation, words: [] } });
const visible = (container, selector) => [...container.querySelectorAll(`${selector} .word`)].filter((word) => !word.className.includes('word-hide')).map((word) => word.textContent);

test('a sentence is its words and spaces again, and its words are counted', () => {
  expect(wordTokens('Sono  Hub. Ciao').join('')).toBe('Sono  Hub. Ciao');
  expect(wordCount('Come ti chiami?')).toBe(3);
});

test('each sentence pair takes as many steps as its longer side, and both sides start and end together', () => {
  const pairs = pairSentences('Buongiorno. Come ti chiami?', 'Good morning. What is your name?');
  const plan = revealPlan(pairs);
  expect(plan.sentences.map(({ start, length }) => [start, length])).toEqual([[0, 2], [2, 4]]);
  expect(plan.steps).toBe(6);
  expect(shownAt(plan, 0)).toEqual({ native: [0, 0], translation: [0, 0] });
  expect(shownAt(plan, 1)).toEqual({ native: [1, 0], translation: [1, 0] });
  expect(shownAt(plan, 2)).toEqual({ native: [1, 0], translation: [2, 0] });
  // The second pair: three Italian words over four steps beside four English ones, both done at step 6.
  expect(shownAt(plan, 3)).toEqual({ native: [1, 1], translation: [2, 1] });
  expect(shownAt(plan, 5)).toEqual({ native: [1, 3], translation: [2, 3] });
  expect(shownAt(plan, 6)).toEqual({ native: [1, 3], translation: [2, 4] });
});

test('a new line is revealed word by word in both languages at once, then shows as before', () => {
  vi.useFakeTimers();
  const line = message('Sono Hub. Come ti chiami?', 'I am Hub. What is your name?');
  const { container } = render(<BilingualText message={line} language={language} onHelp={vi.fn()} reveal />);
  expect(visible(container, '.native-line')).toEqual([]);
  expect(visible(container, '.translation')).toEqual([]);
  act(() => { vi.advanceTimersByTime(WORD_REVEAL.ms); });
  expect(visible(container, '.native-line')).toEqual(['Sono']);
  expect(visible(container, '.translation')).toEqual(['I']);
  act(() => { vi.advanceTimersByTime(WORD_REVEAL.ms * 3); });
  // The first pair (2 and 3 words) is done in both; the second (3 and 4) has begun in both.
  expect(visible(container, '.native-line')).toEqual(['Sono', 'Hub.', 'Come']);
  expect(visible(container, '.translation')).toEqual(['I', 'am', 'Hub.', 'What']);
  act(() => { vi.advanceTimersByTime(WORD_REVEAL.ms * 10); });
  expect(container.querySelector('.bilingual-text.revealing')).toBeNull();
  expect(container.querySelector('.native-line').textContent).toBe('Sono Hub. Come ti chiami?');
  expect(container.querySelectorAll('.word').length).toBe(0);
});

test('a line is revealed once: drawn again, it is whole; a tap shows the rest at once', () => {
  vi.useFakeTimers();
  const line = message('Sono Hub. Come ti chiami?', 'I am Hub. What is your name?');
  const first = render(<BilingualText message={line} language={language} onHelp={vi.fn()} reveal />);
  act(() => { vi.advanceTimersByTime(WORD_REVEAL.ms); });
  fireEvent.click(first.container.querySelector('.bilingual-text'));
  expect(first.container.querySelectorAll('.word').length).toBe(0);
  first.unmount();
  const again = render(<BilingualText message={line} language={language} onHelp={vi.fn()} reveal />);
  expect(again.container.querySelectorAll('.word').length).toBe(0);
});

test('a line read before its translation keeps its words, uncoloured, until the translation reaches them', () => {
  vi.useFakeTimers();
  const line = message('Sono Hub. Come ti chiami?', null);
  const view = render(<BilingualText message={line} language={language} onHelp={vi.fn()} reveal />);
  expect(view.container.querySelector('.native-line').textContent).toBe('Sono Hub. Come ti chiami?');
  const translated = { ...line, dialogue: { ...line.dialogue, translation: 'I am Hub. What is your name?' } };
  view.rerender(<BilingualText message={translated} language={language} onHelp={vi.fn()} reveal />);
  act(() => { vi.advanceTimersByTime(WORD_REVEAL.ms); });
  expect(view.container.querySelectorAll('.native-line .word-plain').length).toBe(4); // 5 words, 1 coloured so far
  expect(view.container.querySelectorAll('.native-line .word-hide').length).toBe(0);
  expect(visible(view.container, '.translation')).toEqual(['I']);
});

test('without `reveal` the line shows whole at once, as before', () => {
  const { container } = render(<BilingualText message={message('Sono Hub.', 'I am Hub.')} language={language} onHelp={vi.fn()} />);
  expect(container.querySelectorAll('.word').length).toBe(0);
  expect(container.querySelector('.translation').textContent).toBe('I am Hub.');
});

test('Settings switches it, it is on unless switched off, and the choice is kept', () => {
  const onWordReveal = vi.fn();
  render(<SettingsSheet settings={{ serverUrl: '', token: '' }} onSave={vi.fn()} onClose={vi.fn()} wordReveal onWordReveal={onWordReveal} />);
  fireEvent.click(document.querySelector('details.settings-group summary') ?? document.body);
  const box = [...document.querySelectorAll('input[type="checkbox"]')].find((input) => input.parentElement.textContent.includes('Words one at a time'));
  expect(box.checked).toBe(true);
  fireEvent.click(box);
  expect(onWordReveal).toHaveBeenCalledWith(false);
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  expect(loadDisplay(storage).wordReveal).toBe(true);
  saveDisplay({ wordReveal: false }, storage);
  expect(loadDisplay(storage).wordReveal).toBe(false);
});
