import { fireEvent, render, screen } from '@testing-library/react-native';

import { ap } from '../../test/factories';
import { buildDayRows } from '../domain/dayRows';
import { DEFAULT_SETTINGS } from '../domain/types';
import { DayPage } from './DayPage';

const noop = { onAddAt: jest.fn(), onOpen: jest.fn(), onToggleDone: jest.fn() };

test('boş dilime dokununca o dilimin saati bildirilir', async () => {
  const onAddAt = jest.fn();
  await render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [])} {...noop} onAddAt={onAddAt} />);
  await fireEvent.press(screen.getByTestId('slot-990'));
  expect(onAddAt).toHaveBeenCalledWith(990);
});

test('randevu yazısı görünür; dokununca açılır, tik ayrı çalışır', async () => {
  const a = ap({ id: 'a', text: 'İlhan abi' });
  const onOpen = jest.fn();
  const onToggleDone = jest.fn();
  await render(
    <DayPage rows={buildDayRows(DEFAULT_SETTINGS, [a])} {...noop} onOpen={onOpen} onToggleDone={onToggleDone} />,
  );
  expect(screen.getByText('İlhan abi')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('appt-a'));
  expect(onOpen).toHaveBeenCalledWith('a');
  expect(onToggleDone).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('tick-a'));
  expect(onToggleDone).toHaveBeenCalledWith('a');
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test('dolu dilimde de boş alana dokunarak ikinci randevu eklenebilir', async () => {
  const onAddAt = jest.fn();
  await render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [ap({ id: 'a' })])} {...noop} onAddAt={onAddAt} />);
  await fireEvent.press(screen.getByTestId('slot-990'));
  expect(onAddAt).toHaveBeenCalledWith(990);
});

test('dilim sınırında başlamayan ya da dilimden uzun randevunun saati yazılır', async () => {
  const offGrid = ap({ id: 'a', text: 'Niyazi kesim', startMinutes: 1005, durationMinutes: 30 });
  const long = ap({ id: 'b', text: 'Selin Hanım boya', startMinutes: 780, durationMinutes: 120 });
  const plain = ap({ id: 'c', text: 'İlhan abi', startMinutes: 600, durationMinutes: 30 });
  await render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [offGrid, long, plain])} {...noop} />);
  expect(screen.getByText('16:45–17:15')).toBeTruthy();
  expect(screen.getByText('13:00–15:00')).toBeTruthy();
  expect(screen.queryByText('10:00–10:30')).toBeNull();
});

test('tamamlanan randevunun tiki işaretli görünür', async () => {
  await render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [ap({ id: 'a', status: 'done' })])} {...noop} />);
  expect(screen.getByTestId('tick-a')).toBeChecked();
});
