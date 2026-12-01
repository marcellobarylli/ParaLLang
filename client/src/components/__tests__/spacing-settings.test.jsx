// Round 255: Settings' "Developer" has the graph's spacing (the server's) and the Hollow's spread (this browser's).
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsSheet from '../SettingsSheet.jsx';
import { hollowSpread } from '../../devSettings.js';

afterEach(() => { cleanup(); globalThis.localStorage?.removeItem('parallang.hollowSpread'); });

const base = { settings: { serverUrl: 'https://s.example', token: 't' }, onSave() {}, onClose() {}, onDev() {}, site: { build: 'b', latestBuild: async () => 'b', reload() {}, viewport: () => ({ installed: false, window: [390, 844], layoutHeight: 844, unitHeight: 844, screen: [390, 844], gap: 0 }) } };

test('the spacing and the spread are shown in developer mode only; the spacing asks the server, the spread is kept here', async () => {
  const user = userEvent.setup();
  const onSpacing = vi.fn(async () => true);
  const view = render(<SettingsSheet {...base} onSpacing={onSpacing} />);
  expect(screen.queryByLabelText('Spacing of the road\'s sites')).toBe(null);
  expect(screen.queryByLabelText('Spread of the Hollow')).toBe(null);
  view.rerender(<SettingsSheet {...base} dev spacing={1} onSpacing={onSpacing} />);
  const spacing = screen.getByLabelText('Spacing of the road\'s sites');
  expect([...spacing.options].map((option) => option.textContent)).toEqual(['1× (88 m)', '2× (176 m)', '2.5× (220 m)']);
  expect(spacing.value).toBe('1');
  await user.selectOptions(spacing, '2.5');
  expect(onSpacing).toHaveBeenLastCalledWith(2.5);
  expect(await screen.findByText(/sites are 220 m apart/)).toBeTruthy();
  onSpacing.mockResolvedValueOnce(false);
  await user.selectOptions(spacing, '2');
  expect(await screen.findByText(/could not be changed/)).toBeTruthy();

  const spread = screen.getByLabelText('Spread of the Hollow');
  expect(spread.value).toBe('2.5'); // the owner's default
  await user.selectOptions(spread, '1');
  expect(hollowSpread()).toBe(1);
  expect(spread.value).toBe('1');
});
