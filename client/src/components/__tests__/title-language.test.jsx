// A new game's title asks the language first: the level and the Journey button come once it is chosen, and
// "Change" goes back to it. A game under way, or a server with one language, is not asked.
import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useGameStore } from '../../stores/useGameStore.js';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const JOURNEY = 'Journathan Returns (again)';
const LANGUAGES = [{ code: 'it', name: 'Italian', tag: 'it-IT' }, { code: 'es', name: 'Spanish', tag: 'es-ES' }];
const speech = { speaker: { supported: false, speaking: false, prime: vi.fn() }, listener: { supported: false, listening: false } };
const ambience = { supported: false, start: vi.fn(), stop: vi.fn(), setLevel: vi.fn(), setVolumes: vi.fn() };
const titleMusic = { supported: false, playing: false, heard: false, play: vi.fn(), setVolume: vi.fn(), fadeOut: vi.fn(), audible: Promise.resolve(true) };

async function showTitle(state) {
  vi.stubGlobal('fetch', vi.fn(async () => new Promise(() => {})));
  useGameStore.setState({ settingsOpen: false, error: null, display: { panelOpacity: 0.7, music: false, level: null }, ...state });
  const { default: DungeonScreen } = await import('../DungeonScreen.jsx');
  render(<DungeonScreen useStore={useGameStore} speech={speech} ambience={ambience} titleMusic={titleMusic} />);
}

test('a new game: the language first, with no level and no Journey button yet', async () => {
  const chooseLanguage = vi.fn(async () => { useGameStore.setState({ languageSaid: true }); return false; });
  await showTitle({ freshGame: true, languageSaid: false, languages: LANGUAGES, language: LANGUAGES[0], chooseLanguage });
  expect(screen.getByText('Which language do you want to learn?')).toBeTruthy();
  expect(screen.queryByText(/How much/)).toBeNull();
  expect(screen.queryByRole('button', { name: JOURNEY })).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Italian' })); });
  expect(chooseLanguage).toHaveBeenCalledWith('it');
  expect(screen.getByText('How much Italian do you speak?')).toBeTruthy();
  expect(screen.getByRole('button', { name: JOURNEY })).toBeTruthy();
});

test('"Change" goes back from the level to the language', async () => {
  const changeLanguage = vi.fn(() => useGameStore.setState({ languageSaid: false }));
  await showTitle({ freshGame: true, languageSaid: true, languages: LANGUAGES, language: LANGUAGES[0], changeLanguage });
  expect(screen.getByText('How much Italian do you speak?')).toBeTruthy();
  act(() => { fireEvent.click(screen.getByRole('button', { name: 'Change' })); });
  expect(changeLanguage).toHaveBeenCalledOnce();
  expect(screen.getByText('Which language do you want to learn?')).toBeTruthy();
});

test('the server not yet awake: the question waits for its languages', async () => {
  await showTitle({ freshGame: true, languageSaid: false, languages: null, language: null, connection: 'connecting' });
  expect(screen.getByText('Which language do you want to learn?')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Italian' })).toBeNull();
  expect(screen.getByRole('status').textContent).toMatch(/Waking the server/);
});

test('one language, or a game under way: no language question', async () => {
  await showTitle({ freshGame: true, languageSaid: false, languages: [LANGUAGES[0]], language: LANGUAGES[0] });
  expect(screen.queryByText('Which language do you want to learn?')).toBeNull();
  expect(screen.getByRole('button', { name: JOURNEY })).toBeTruthy();
  cleanup();
  await showTitle({ freshGame: false, languageSaid: true, languages: LANGUAGES, language: LANGUAGES[1] });
  expect(screen.queryByText('Which language do you want to learn?')).toBeNull();
  expect(screen.getByText('Learning Spanish')).toBeTruthy();
});

// 2026-12-07 (the owner): after the language to learn, the language the player speaks better. The pair a pack cannot
// be played as (German from German) is greyed out, with no word of why.
const SOURCES = [{ code: 'en', name: 'English', tag: 'en-GB' }, { code: 'de', name: 'German', tag: 'de-DE' }];
const OFFERED = [{ code: 'it', name: 'Italian', tag: 'it-IT', sources: ['en', 'de'] }, { code: 'de', name: 'German', tag: 'de-DE' }, { code: 'en', name: 'English', tag: 'en-GB', sources: ['de'] }];

test('a new game asks the language the player speaks after the one to learn; the same language twice is greyed out', async () => {
  const chooseLanguage = vi.fn(async (code) => { useGameStore.setState({ pendingLanguage: code }); return false; });
  const chooseSource = vi.fn(async () => true);
  await showTitle({ freshGame: true, languageSaid: false, pendingLanguage: null, languages: OFFERED, sourceLanguages: SOURCES, language: OFFERED[0], chooseLanguage, chooseSource });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'German' })); });
  expect(screen.getByText('Which language do you already speak better?')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Deutsch' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'English' }).disabled).toBe(false);
  expect(screen.queryByText(/same language/i)).toBeNull();
  cleanup();
  await showTitle({ freshGame: true, languageSaid: false, pendingLanguage: 'en', languages: OFFERED, sourceLanguages: SOURCES, language: OFFERED[0], chooseLanguage, chooseSource });
  expect(screen.getByRole('button', { name: 'English' }).disabled).toBe(true);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Deutsch' })); });
  expect(chooseSource).toHaveBeenCalledWith('de');
});
