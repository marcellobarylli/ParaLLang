// Round 259: a special character's spot of its own near a dungeon's site (Bambieshart by Micromort's barrels).
import { expect, test } from 'vitest';
import { MICROMORT_MOUNTAIN } from '../dungeon.js';
import { withSpot } from '../dungeonModel.js';
import { arrivalPoints } from '../scene/director.js';
import { SPECIALS } from '../../../server/src/road/eggs.js';

test('the site moves to the spot, faces its way, and the way in goes on to it', () => {
  const part = SPECIALS.bambieshart.parts[1];
  expect([part.dungeon, part.site, part.figure]).toEqual(['micromort_mountain', 'wine_festival', 'slumped']);
  const moved = withSpot(MICROMORT_MOUNTAIN, 'wine_festival', part.spot);
  const festival = moved.sites.find((site) => site.id === 'wine_festival');
  expect(festival.at).toEqual([-20.1, -177.7]);
  expect(festival.faces).toBeCloseTo(Math.PI / 2);
  expect(moved.sites.find((site) => site.id === 'ankle_ledge')).toEqual(MICROMORT_MOUNTAIN.sites.find((site) => site.id === 'ankle_ledge'));
  const index = moved.sites.findIndex((site) => site.id === 'wine_festival');
  const points = arrivalPoints(moved, index);
  // Up the trail as before, through the festival's own place, round the tables, to him.
  expect(points).toContainEqual([-6, -150]);
  expect(points.at(-1)).toEqual([-20.1, -177.7]);
  expect(points.at(-2)).toEqual([-15, -177.6]);
  expect(withSpot(MICROMORT_MOUNTAIN, 'wine_festival', null)).toBe(MICROMORT_MOUNTAIN);
});
