// 2026-12-06 (the owner): the player's class. A new game's title asks it after the language and the level, the Knight
// picked; the menu's Class (its own row, not a setting) changes it; it is the slot's own; the mini game of a duel is
// the class's, and Settings no longer offers one.
import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useGameStore } from '../../stores/useGameStore.js';
import SettingsSheet from '../SettingsSheet.jsx';
import { CLASSES, classEntry } from '../../display.js';
import { CLASS_KEY, SLOTTED_KEYS } from '../../slots.js';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const JOURNEY = 'Journathan Returns (again)';
const LANGUAGES = [{ code: 'it', name: 'Italian', tag: 'it-IT' }];
const speech = { speaker: { supported: false, speaking: false, prime: vi.fn() }, listener: { supported: false, listening: false } };
const ambience = { supported: false, start: vi.fn(), stop: vi.fn(), setLevel: vi.fn(), setVolumes: vi.fn() };
const titleMusic = { supported: false, playing: false, heard: false, play: vi.fn(), setVolume: vi.fn(), fadeOut: vi.fn(), audible: Promise.resolve(true) };

async function showTitle(state) {
  vi.stubGlobal('fetch', vi.fn(async () => new Promise(() => {})));
  useGameStore.setState({ settingsOpen: false, classesOpen: false, error: null, display: { panelOpacity: 0.7, music: false, level: null }, ...state });
  const { default: DungeonScreen } = await import('../DungeonScreen.jsx');
  render(<DungeonScreen useStore={useGameStore} speech={speech} ambience={ambience} titleMusic={titleMusic} />);
}

test('three classes: the Knight with the sword and Word Slash, the Ninja with the shuriken and Word Pop 3D, the Monk breathing', () => {
  expect(CLASSES.map((entry) => [entry.id, entry.weapon, entry.game])).toEqual([['knight', 'sword', 'slash'], ['ninja', 'shuriken', 'throw'], ['monk', 'none', 'breath']]);
  expect(CLASSES.filter((entry) => entry.harmony).map((entry) => entry.id)).toEqual(['monk']); // 2026-12-11 (the owner)
  expect(classEntry('nobody').id).toBe('knight');
  expect(SLOTTED_KEYS).toContain(CLASS_KEY); // each game its own
});

test('a new game asks the class once the level is said, the Knight picked; a pick is stored for the slot', async () => {
  window.localStorage.clear();
  await showTitle({ freshGame: true, languageSaid: true, languages: LANGUAGES, language: LANGUAGES[0], heroClass: 'knight' });
  expect(screen.queryByText('Choose your class')).toBeNull(); // the level first
  act(() => { useGameStore.getState().setLevel('new'); });
  const choice = screen.getByRole('group', { name: 'Your class' });
  expect(within(choice).getByRole('radio', { name: /Knight/ }).checked).toBe(true);
  expect(within(choice).getByText('You can change your class at any time, in the menu under Class.')).toBeTruthy(); // 2026-12-11
  expect(screen.getByRole('button', { name: JOURNEY }).disabled).toBe(false);
  act(() => { fireEvent.click(within(choice).getByRole('radio', { name: /Ninja/ })); });
  expect(useGameStore.getState().heroClass).toBe('ninja');
  expect(window.localStorage.getItem(CLASS_KEY)).toBe('ninja');
  expect(within(choice).getByRole('radio', { name: /Ninja/ }).checked).toBe(true);
});

test('the menu\'s Class opens its own sheet, where the class is changed at any time', async () => {
  await showTitle({ freshGame: false, languageSaid: true, languages: LANGUAGES, language: LANGUAGES[0], heroClass: 'knight' });
  act(() => { fireEvent.click(screen.getByRole('button', { name: 'Menu' })); });
  const menu = screen.getByRole('navigation', { name: 'Game menu' });
  act(() => { fireEvent.click(within(menu).getByRole('button', { name: /^Class/ })); });
  const sheet = screen.getByRole('region', { name: 'Class' });
  act(() => { fireEvent.click(within(sheet).getByRole('radio', { name: /Ninja/ })); });
  expect(useGameStore.getState().heroClass).toBe('ninja');
  // 2026-12-11 (the owner): and the Monk, with its ensō.
  act(() => { fireEvent.click(within(sheet).getByRole('radio', { name: /Monk/ })); });
  expect(useGameStore.getState().heroClass).toBe('monk');
  expect(sheet.querySelector('.class-mark-enso')).toBeTruthy();
  act(() => { fireEvent.click(within(sheet).getByRole('button', { name: 'Close' })); });
  expect(screen.queryByRole('region', { name: 'Class' })).toBeNull();
});

test('Settings on the game screen offers no mini game: it is the class\'s', async () => {
  await showTitle({ freshGame: false, languageSaid: true, languages: LANGUAGES, language: LANGUAGES[0], heroClass: 'ninja', settingsOpen: true });
  expect(screen.queryByLabelText('While you wait')).toBeNull();
  cleanup();
  // The sheet alone still can (for its own tests), so the dungeon screen is what hides it.
  render(<SettingsSheet settings={{ serverUrl: '', token: '' }} onSave={() => {}} onClose={() => {}} />);
  expect(screen.queryByLabelText('While you wait')).toBeNull();
});
