import { expect, test } from 'vitest';
import { linesFor } from '../lines.js';

test('a phone keeps the PS1\'s 240 lines; a larger screen has more, as fine on the screen, up to three times', () => {
  expect(linesFor(390, 844)).toBe(240); // an iPhone in portrait
  expect(linesFor(844, 390)).toBe(240); // and in landscape
  expect(linesFor(320, 568)).toBe(240); // never fewer
  expect(linesFor(1440, 900)).toBe(554); // a laptop's window
  expect(linesFor(2560, 1300)).toBe(720); // a large monitor: three times at most
  expect(linesFor(0, 0)).toBe(240);
});
