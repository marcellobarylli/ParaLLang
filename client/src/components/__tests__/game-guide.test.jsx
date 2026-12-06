// @vitest-environment jsdom
// The game guide (the owner, 2026-12-06): a question goes to the server with the conversation so far, the answer is
// shown under it, and a failure gives the question back with the reason.
import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GameGuide from '../GameGuide.jsx';

afterEach(cleanup);

test('a question is sent with the conversation so far, and the answer is shown', async () => {
  const user = userEvent.setup();
  const ask = vi.fn()
    .mockResolvedValueOnce({ answer: 'Yes: Menu, then Settings, then "Music".' })
    .mockResolvedValueOnce({ answer: 'The Effects slider.' });
  render(<GameGuide onClose={() => {}} ask={ask} />);
  expect(screen.getByRole('dialog', { name: 'Game guide' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Can I turn the music off?' }));
  expect(await screen.findByText('Yes: Menu, then Settings, then "Music".')).toBeTruthy();
  expect(ask.mock.calls[0][0]).toEqual([{ role: 'user', text: 'Can I turn the music off?' }]);
  await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'And the sounds?{Enter}');
  expect(await screen.findByText('The Effects slider.')).toBeTruthy();
  expect(ask.mock.calls[1][0]).toEqual([
    { role: 'user', text: 'Can I turn the music off?' },
    { role: 'guide', text: 'Yes: Menu, then Settings, then "Music".' },
    { role: 'user', text: 'And the sounds?' },
  ]);
  await user.click(screen.getByRole('button', { name: 'Start a new conversation' }));
  expect(screen.queryByText('The Effects slider.')).toBeNull();
});

test('a failed question comes back to the box with the reason', async () => {
  const user = userEvent.setup();
  const ask = vi.fn().mockRejectedValue(new Error('The game guide needs a Claude API key on the server (CLAUDE_API_KEY).'));
  render(<GameGuide onClose={() => {}} ask={ask} />);
  await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'Is there a dark mode?');
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  expect((await screen.findByRole('alert')).textContent).toContain('CLAUDE_API_KEY');
  expect(screen.getByRole('textbox', { name: 'Your question' }).value).toBe('Is there a dark mode?');
});
