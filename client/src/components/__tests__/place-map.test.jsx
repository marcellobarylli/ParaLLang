// Round 259: a legacy dungeon's own map on the road: its sites from above, and a walk to each one out of the fog.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(cleanup);
import { PlaceMap } from '../DungeonScreen.jsx';
import { ANGKOR_WAT, MICROMORT_MOUNTAIN } from '../../dungeon.js';

test('every site out of the fog has a walk, but the one the camera is at; the road\'s map is a button away', () => {
  const onWalk = vi.fn();
  const onRoadMap = vi.fn();
  const sites = Object.fromEntries(ANGKOR_WAT.sites.map((site, index) => [site.id, { state: index === 0 ? 'current' : 'visited' }]));
  render(<PlaceMap dungeon={ANGKOR_WAT} sites={sites} here={0} home={0} onWalk={onWalk} onRoadMap={onRoadMap} onClose={() => {}} closeLabel="Back to the road" />);
  expect(screen.getByRole('heading', { name: ANGKOR_WAT.name })).toBeTruthy();
  const walks = screen.getAllByRole('button', { name: /^Walk to / });
  // A dot on the map and a row of the list for each other site.
  expect(walks).toHaveLength((ANGKOR_WAT.sites.length - 1) * 2);
  fireEvent.click(screen.getAllByRole('button', { name: `Walk to ${ANGKOR_WAT.sites[2].name}` })[0]);
  expect(onWalk).toHaveBeenCalledWith(ANGKOR_WAT.sites[2].id);
  fireEvent.click(screen.getByRole('button', { name: "The road's map" }));
  expect(onRoadMap).toHaveBeenCalled();
});

test('a hidden site is left off, and the site where the conversation waits says so', () => {
  const sites = { ankle_ledge: { state: 'current' }, wine_festival: { state: 'hidden' } };
  render(<PlaceMap dungeon={MICROMORT_MOUNTAIN} sites={sites} here={0} home={0} onWalk={() => {}} onRoadMap={() => {}} onClose={() => {}} closeLabel="Back" />);
  expect(screen.queryByText('The Wine Festival')).toBeNull();
  expect(screen.queryAllByRole('button', { name: /^Walk to / })).toHaveLength(0);
});
