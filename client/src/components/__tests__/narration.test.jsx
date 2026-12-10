// Round 156 (issue #6): the narrator's written passages on the screen.
import React from 'react';
import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Narration from '../Narration.jsx';
import { HubCard, RoadCaption, RoadResolved } from '../Road.jsx';

afterEach(cleanup);

test('a passage is one italic paragraph; a segment with a kind is set apart by its class', () => {
  const { container, rerender } = render(<Narration narration={{ id: 'path_snow', segments: [{ text: 'Snow lies on everything but the road.' }] }} />);
  const paragraph = container.querySelector('p.narrative.narration');
  expect(paragraph.textContent).toBe('Snow lies on everything but the road.');
  expect(paragraph.dataset.passage).toBe('path_snow');
  expect(paragraph.querySelector('span')).toBeNull();
  rerender(<Narration narration={{ id: 'x', segments: [{ text: 'Cut into the wood: ' }, { text: 'Torna indietro!', kind: 'truth', lang: 'it-IT' }] }} />);
  const span = container.querySelector('span.narration-truth');
  expect(span.textContent).toBe('Torna indietro!');
  expect(span.lang).toBe('it-IT');
  expect(container.querySelector('p').textContent).toBe('Cut into the wood: Torna indietro!');
});

test('nothing is drawn for no passage', () => {
  const { container } = render(<><Narration narration={null} /><Narration narration={{ id: 'x', segments: [] }} /></>);
  expect(container.innerHTML).toBe('');
});

const road = (extra = {}) => ({
  id: 'the_long_way', name: 'Journathan Returns', seed: 7, step: 0, at: '0,0', here: { id: '0,0', name: 'The Patient Meadow', cover: 'meadow', at: [0, 0] },
  current: null, trail: ['0,0'], cleared: [], frontier: [], rails: null, log: [], narration: null, ...extra,
});
// 2026-12-05: narrated mode (minimalist off); the last test below is minimalist's.
const state = (extra = {}) => ({ road: road(), curriculum: null, display: { minimalist: false }, openRoadPanel() {}, leaveRoad() {}, ...extra });

test('the road\'s card tells the arrival, and an empty site is told in the narrator\'s voice', () => {
  render(<HubCard state={state({ road: road({ narration: { id: 'road_first_step', segments: [{ text: 'You step onto the road.' }] } }) })} />);
  expect(screen.getByText('You step onto the road.').className).toContain('narration');
  expect(screen.getByText(/Nobody waits here now\. Whoever stood here went down into the ground/).className).toContain('narrative');
});

// Round 216 (the owner): nothing is written while the meditation or Space Invaders is played over the walk.
test('under the meditation the travel caption says nothing, whatever the passage and whether or not the character is ready', () => {
  const told = road({ current: { character: { name: 'Erasmus Quill' } }, narration: { id: 'ford_thread', segments: [{ text: 'You wade the ford.' }] } });
  const { container, rerender } = render(<RoadCaption state={state({ road: told, roadArrived: false, roadBreathing: true })} />);
  expect(container.textContent).toBe('');
  rerender(<RoadCaption state={state({ road: told, roadArrived: true, encounterLoading: true, roadBreathing: true })} />);
  expect(container.textContent).toBe('');
  expect(screen.queryByRole('status')).toBeNull();
  rerender(<RoadCaption state={state({ road: told, roadError: 'The way is shut.', roadBreathing: true })} />);
  expect(screen.getByRole('alert').textContent).toBe('The way is shut.'); // a problem is still told
});

// Round 234 (the owner): with nothing over the walk (Word Pop, Nothing), round 166's caption is back: the passage
// stays while the conversation loads, and what the game is doing is its last sentence.
test('with nothing over the walk the travel caption tells the way taken until the character is ready to talk', () => {
  const told = road({ current: { character: { name: 'Erasmus Quill' } }, narration: { id: 'ford_thread', segments: [{ text: 'You wade the ford.' }] } });
  const { rerender } = render(<RoadCaption state={state({ road: told, roadArrived: false, roadBreathing: false })} />);
  const caption = screen.getByRole('status');
  expect(caption.textContent).toBe('You wade the ford. On the way to The Patient Meadow…');
  expect(screen.getByText(/On the way to The Patient Meadow/).className).toBe('narration-after');
  rerender(<RoadCaption state={state({ road: told, roadArrived: true, encounterLoading: true, roadBreathing: false })} />);
  expect(caption.textContent).toBe('You wade the ford. Erasmus is getting ready to talk…');
  expect(caption.querySelectorAll('p.narration')).toHaveLength(1);
  expect(caption.querySelector('p.narration').dataset.passage).toBe('ford_thread');
  // 2026-12-10 (the owner): a hint stands under the line, outside what is announced.
  expect(document.querySelector('.caption .loading-hint').textContent).toMatch(/^Hint: /);
});

test('with no passage to tell, the travel caption is the plain line; a dungeon on the road is entered', () => {
  const quiet = road({ current: { character: { name: 'Erasmus Quill' } } });
  const { rerender } = render(<RoadCaption state={state({ road: quiet, roadArrived: false })} />);
  expect(screen.getByRole('status').textContent).toBe('On the way to The Patient Meadow…');
  expect(screen.getByRole('status').querySelector('.narration')).toBeNull();
  rerender(<RoadCaption state={state({ road: quiet, roadArrived: true, encounterLoading: true })} />);
  expect(screen.getByRole('status').textContent).toBe('Erasmus is getting ready to talk…');
  const dungeon = road({ here: { id: '1,0', name: 'The Gate', cover: 'ruin', at: [1, 0], dungeon: { name: 'Ta Prohm' } } });
  rerender(<RoadCaption state={state({ road: dungeon, roadArrived: false })} />);
  expect(screen.getByRole('status').textContent).toBe('Entering Ta Prohm…');
});

test('a conversation\'s last word is the narrator\'s', () => {
  render(<RoadResolved state={state({ roadResult: null })} encounter={{ resolvedMessage: 'Barnaby stamps something, possibly you, and waves you on.', character: { name: 'Barnaby Thrupp' } }} />);
  expect(screen.getByText(/Barnaby stamps something/).className).toBe('narrative');
});

// Round 160 (issue #8): biomes, and the legacy dungeons as nodes of the road.
test('a place has its biome under its name, with how far the unit\'s gate is and the dungeon it stands in', () => {
  const here = { id: '0,0', name: 'The Patient Meadow', cover: 'meadow', biome: 'jungle', biomeName: 'Jungle', at: [0, 0], dungeon: null };
  const { rerender } = render(<HubCard state={state({ road: road({ here, gate: { unitTitle: 'Hello and goodbye', hops: 3, dungeon: { id: 'ta_prohm', name: 'Ta Prohm' } } }) })} />);
  expect(screen.getByText('Jungle · Ta Prohm in 3 conversations or more')).toBeTruthy();
  rerender(<HubCard state={state({ road: road({ here, gate: { unitTitle: 'Hello and goodbye', hops: 0, dungeon: { id: 'ta_prohm', name: 'Ta Prohm' } } }) })} />);
  expect(screen.getByText('Jungle · Ta Prohm is near')).toBeTruthy();
  // Round 246: at a crossing of a village or a town the settlement comes first; the gate's count stays after it.
  rerender(<HubCard state={state({ road: road({ here: { ...here, town: { kind: 'village', name: 'Nether Wattle' } }, gate: { unitTitle: 'Hello and goodbye', hops: 0, dungeon: { id: 'ta_prohm', name: 'Ta Prohm' } } }) })} />);
  expect(screen.getByText('Village of Nether Wattle · Jungle · Ta Prohm is near')).toBeTruthy();
  rerender(<HubCard state={state({ road: road({ here: { ...here, town: { kind: 'town', name: 'Gristlewick' } }, gate: null }) })} />);
  expect(screen.getByText('Town of Gristlewick · Jungle')).toBeTruthy();
  // Standing in the dungeon: the place is the dungeon's first site.
  rerender(<HubCard state={state({ road: road({ here: { ...here, dungeon: { id: 'ta_prohm', name: 'Ta Prohm', siteName: 'The Face Gate' } } }) })} />);
  expect(screen.getByRole('heading', { name: 'Ta Prohm: The Face Gate' })).toBeTruthy();
  expect(screen.queryByText(/Jungle/)).toBeNull();
});

test('the way on to a legacy dungeon\'s node is the map: no Continue into the gate (round 259), and a line says where it stands', () => {
  const offer = (extra = {}) => ({ kind: 'checkpoint', title: 'The gate: Hello and goodbye', unitId: 'greetings', unitTitle: 'Hello and goodbye', cefr: 'A1', why: null, dungeon: null, character: { name: 'Osbert Hinge', role: 'Gatekeeper of the Next Bit', description: 'A tall, folded person.', hue: 0.2 }, ...extra });
  const site = (extra) => ({ id: '1,0', name: 'The Lower Ford', cover: 'meadow', biome: 'jungle', at: [88, 0], from: '0,0', way: 'path', recommended: true, offer: offer(extra) });
  const withGate = road({ frontier: [site({ dungeon: { id: 'ta_prohm', name: 'Ta Prohm', siteName: 'The Face Gate' } })], rails: '1,0' });
  const { rerender } = render(<HubCard state={state({ road: withGate, roadContinue() {} })} />);
  expect(screen.queryByRole('button', { name: 'Enter Ta Prohm' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  expect(screen.getByText(/stands beyond The Lower Ford\. Choose it on the map/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Choose next destination from map' }).className).toContain('primary-button');
  rerender(<HubCard state={state({ road: road({ frontier: [site()], rails: '1,0' }), roadContinue() {} })} />);
  expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
});

// Round 185: streamlined mode's gate is three conversations; each says how far in the player is.
test('a conversation of a streamlined gate says which of three it was', () => {
  const encounter = { resolvedMessage: 'The keeper nods.', character: { name: 'Keeper' } };
  const { rerender } = render(<RoadResolved state={state({ roadResult: { kind: 'gate', score: 0.5, part: 1, of: 3 } })} encounter={encounter} />);
  expect(screen.getByText(/The gate, 1 of 3: 50 % said cleanly\. Further in, someone else is waiting\./)).toBeTruthy();
  rerender(<RoadResolved state={state({ roadResult: { kind: 'gate', score: 1, part: 3, of: 3, opened: { unitTitle: 'Numbers' } } })} encounter={encounter} />);
  expect(screen.getByText(/Through the gate: all 3 conversations.*A new unit begins: Numbers\./)).toBeTruthy();
});

// The owner (2026-12-05): minimalist mode, the default, shows no narration on the road: the card has no passage, and
// the caption says only what the game is doing.
test('in minimalist mode the road\'s card and caption show no narration', () => {
  const told = road({ current: { character: { name: 'Erasmus Quill' } }, narration: { id: 'ford_thread', segments: [{ text: 'You wade the ford.' }] } });
  render(<RoadCaption state={state({ road: told, display: {}, roadArrived: false, roadBreathing: false })} />);
  expect(screen.getByRole('status').textContent).toBe('On the way to The Patient Meadow…');
  render(<HubCard state={state({ display: {}, road: road({ narration: { id: 'road_first_step', segments: [{ text: 'You step onto the road.' }] } }) })} />);
  expect(screen.queryByText('You step onto the road.')).toBeNull();
});
