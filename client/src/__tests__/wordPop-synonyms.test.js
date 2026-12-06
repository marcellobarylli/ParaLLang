import { expect, test } from 'vitest';
import { newPop } from '../wordPop.js';

test('two words that share a meaning are never dealt in one turn', () => {
  const words = [
    { id: 'ciao', target: 'ciao', meaning: 'hello', meanings: ['hello', 'bye'] },
    { id: 'salve', target: 'salve', meaning: 'hello', meanings: ['hello'] },
    { id: 'grazie', target: 'grazie', meaning: 'thank you', meanings: ['thank you'] },
    { id: 'acqua', target: 'acqua', meaning: 'water', meanings: ['water'] },
    { id: 'pane', target: 'pane', meaning: 'bread', meanings: ['bread'] },
  ];
  for (let seed = 1; seed <= 200; seed += 1) {
    let x = seed;
    const random = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
    const game = newPop({ words, random });
    const ids = [game.prompt.id, ...game.options.map((option) => option.id ?? option.word?.id)].filter(Boolean);
    expect(ids.includes('ciao') && ids.includes('salve')).toBe(false);
  }
});
