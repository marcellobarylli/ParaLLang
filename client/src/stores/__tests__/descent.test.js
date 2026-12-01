// Round 255: the descent into the Hollow in the store: the follower below is not a follower to be played coming up
// (voidKey), and the descent and the rise wait for the last line to be read (readTime).
import { describe, expect, test } from 'vitest';
import { readTime, voidKey } from '../roadSlice.js';

describe('the descent in the store', () => {
  test('the conversation below has no coming up to play', () => {
    expect(voidKey({ at: '1,2', step: 4, current: { kind: 'void', part: null } })).toBe('1,2#4');
    expect(voidKey({ at: '1,2', step: 5, current: { kind: 'void', part: 'hollow' } })).toBe(null);
    expect(voidKey({ at: '1,2', step: 5, current: null })).toBe(null);
  });

  test('the last line is left long enough to read, and not for ever', () => {
    const said = (text) => ({ transcript: [{ role: 'npc', narrative: 'It waits.', dialogue: { native: text } }] });
    expect(readTime(said('Seguimi.'))).toBe(6000);
    const long = readTime(said('Forse il vuoto è soltanto vuoto, e a noi va bene così. Nessuno sa se abbiamo ragione. Vuoi continuare la cucitura? Be\', in ogni caso, non hai scelta.'));
    expect(long).toBeGreaterThan(6000);
    expect(long).toBeLessThanOrEqual(16000);
    expect(readTime(null)).toBe(6000);
  });
});
