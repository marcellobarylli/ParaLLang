// 2026-12-10 (the owner): the hints shown while something loads. The first two are fixed: the game guide, then the
// critical; after them one is drawn at random, never the one just shown.
import { beforeEach, expect, test } from 'vitest';
import { CRITICAL_HINT, GUIDE_HINT, HINTS, nextHint, resetHints } from '../hints.js';

beforeEach(() => resetHints());

test('the game guide comes first, the critical second; then a draw from the pool', () => {
  expect(nextHint()).toBe(GUIDE_HINT);
  expect(nextHint()).toBe(CRITICAL_HINT);
  expect(HINTS).toContain(nextHint(() => 0.5));
  expect(GUIDE_HINT).toMatch(/Game guide/);
  expect(CRITICAL_HINT).toMatch(/critical/);
});

test('a drawn hint is never the one just shown', () => {
  nextHint();
  nextHint(); // the critical
  expect(nextHint(() => 0.05)).not.toBe(CRITICAL_HINT);
  for (let i = 0; i < 50; i += 1) {
    const before = nextHint();
    expect(nextHint()).not.toBe(before);
  }
});
