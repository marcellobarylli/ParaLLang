// Round 242: a gate of the curriculum is always strict. Its objective card says so and shows its hearts whatever the
// setting; the correction card says whether a heart went and what to do, also with none left (the gate goes on).
import React from 'react';
import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import DialoguePanel from '../DialoguePanel.jsx';
import CorrectionCard from '../CorrectionCard.jsx';

afterEach(cleanup);
const italian = { code: 'it', name: 'Italian', tag: 'it-IT' };
const npc = (id, native) => ({ id, role: 'npc', narrative: `Narration ${id}.`, protected: false, dialogue: { speaker: 'Vesna', native, translation: 'x', words: [] } });
const OPEN = [{ id: 'greet', prompt: 'Greet Vesna.' }];
const encounter = (extra = {}) => ({
  id: 'e1', version: 1, state: 'ongoing', committedPlayerTurns: 1, difficulty: 0.4, hints_available: true, hints: { used: 0, remaining: 2, limit: 2 },
  character: { name: 'Vesna' }, hearts: { used: 1, limit: 3 }, gate: true, exchange: { turn: 1, min: 3, max: 3, limit: null },
  currentObjective: OPEN[0], openObjectives: OPEN, transcript: [npc('n1', 'Ciao!')], ...extra,
});

test('a gate under way: the strict note and its hearts, with no count of replies', () => {
  const { container } = render(<DialoguePanel encounter={encounter()} language={italian} isLoading={false} onHelp={() => {}} beginner light={false} />);
  expect(container.querySelector('.gate-note').textContent).toMatch(/A mistake costs a heart, and you say it again; missed accents and small typos cost nothing/);
  expect(container.querySelector('.hearts').textContent).toBe('♥♥♡');
  expect(container.querySelector('.exchange-count')).toBeNull();
});

test('the correction card in a gate: a heart lost and what to do, or a small slip', () => {
  const { rerender, container } = render(<CorrectionCard correction={{ text: 'Mi chiamo Ada.', translation: 'My name is Ada.', heartLost: true, gate: true, mistake: true, heartsLeft: 2 }} language={italian} />);
  expect(container.querySelector('.heart-lost')).toBeTruthy();
  expect(screen.getByText('To get past, say it again in your reply. 2 hearts left.')).toBeTruthy();
  expect(screen.queryByText(/No hearts left/)).toBeNull();
  rerender(<CorrectionCard correction={{ text: 'Mi chiamo Ada.', translation: 'My name is Ada.', heartLost: true, gate: true, mistake: true, heartsLeft: 0 }} language={italian} />);
  expect(screen.getByText('That was the last heart. To get past, say it again in your reply: the gate goes on without hearts.')).toBeTruthy();
  rerender(<CorrectionCard correction={{ text: 'Mi chiamo Ada.', translation: 'My name is Ada.', heartLost: false, gate: true, mistake: true, heartsLeft: 0 }} language={italian} />);
  expect(screen.getByText('No hearts left to lose. To get past, say it again in your reply.')).toBeTruthy();
  expect(container.querySelector('.heart-lost')).toBeNull();
  rerender(<CorrectionCard correction={{ text: 'Sì.', translation: 'Yes.', heartLost: false, gate: true, mistake: false, heartsLeft: 3 }} language={italian} />);
  expect(screen.getByText('Only small slips: no heart lost.')).toBeTruthy();
  expect(container.querySelector('.heart-lost')).toBeNull();
});
