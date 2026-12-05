// 2026-12-05 (the owner): the practice after a correction is checked, tolerantly (practice.js).
import { expect, test } from 'vitest';
import { nearWord, practiceVerdict } from '../practice.js';

test('word for word is right, whatever the case, accents and punctuation', () => {
  expect(practiceVerdict('buongiorno mi chiamo ada', 'Buongiorno! Mi chiamo Ada.').verdict).toBe('right');
  expect(practiceVerdict('perche', 'Perché?').verdict).toBe('right');
});

test('a slip of a letter is close, and the word is named', () => {
  expect(practiceVerdict('mi kiamo Ada', 'Mi chiamo Ada.')).toEqual({ verdict: 'close', look: ['chiamo'] });
  expect(practiceVerdict('come stai', 'Come stai?').verdict).toBe('right');
  expect(nearWord('chiamo', 'chiami')).toBe(true);
  expect(nearWord('si', 'mi')).toBe(false, 'a two-letter word has no room for a slip');
});

test('one word in five may be wrong, added or left out; in a short sentence none', () => {
  expect(practiceVerdict('ciao mi chiamo Ada e tu come ti chiami', 'Ciao, mi chiamo Ada. E tu, come ti chiami?').verdict).toBe('right');
  expect(practiceVerdict('mi chiamo Ada e tu come chiami', 'Mi chiamo Ada. E tu, come ti chiami?')).toEqual({ verdict: 'close', look: ['ti'] });
  expect(practiceVerdict('me chiamo Ada e tu come ti chiami', 'Mi chiamo Ada. E tu, come ti chiami?')).toEqual({ verdict: 'close', look: ['Mi'] });
  expect(practiceVerdict('come chiami', 'Come ti chiami?').verdict).toBe('off');
  expect(practiceVerdict('me chiamo Ada', 'Mi chiamo Ada.').verdict).toBe('off');
});

test('a wrong word is not right, and is named', () => {
  expect(practiceVerdict('sono di Roma', 'Abito a Roma.')).toMatchObject({ verdict: 'off' });
  expect(practiceVerdict('mi chiamo Ada', 'Ti chiami Ada.')).toEqual({ verdict: 'off', look: ['Ti', 'chiami'] });
  expect(practiceVerdict('', 'Ciao').verdict).toBe('off');
});
