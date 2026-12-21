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

test('randevuya uzun basınca menü istenir, ayrıntı açılmaz', async () => {
  const onMenu = jest.fn();
  const onOpen = jest.fn();
  await render(
    <DayPage rows={buildDayRows(DEFAULT_SETTINGS, [ap({ id: 'a' })])} {...noop} onOpen={onOpen} onMenu={onMenu} />,
  );
  await fireEvent(screen.getByTestId('appt-a'), 'longPress', { nativeEvent: { pageX: 120, pageY: 480 } });
  expect(onMenu).toHaveBeenCalledWith('a', 480);
  expect(onOpen).not.toHaveBeenCalled();
});

test('şimdi çizgisi yalnızca saat verilince ve o saatin satırında görünür', async () => {
  const rows = buildDayRows(DEFAULT_SETTINGS, []);
  const view = await render(<DayPage rows={rows} {...noop} />);
  expect(screen.queryByTestId('now-line')).toBeNull();
  await view.rerender(<DayPage rows={rows} {...noop} nowMinutes={1000} />);
  expect(screen.getByTestId('now-line')).toBeTruthy();
  expect(screen.getByTestId('row-990')).toContainElement(screen.getByTestId('now-line'));
  await view.rerender(<DayPage rows={rows} {...noop} nowMinutes={300} />);
  expect(screen.queryByTestId('now-line')).toBeNull();
});

test('tamamlanan randevunun tiki işaretli görünür', async () => {
  await render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [ap({ id: 'a', status: 'done' })])} {...noop} />);
  expect(screen.getByTestId('tick-a')).toBeChecked();
});

test('showUntimed doğruyken Saatsiz satırı kartlarla görünür; yanlışken hiç yoktur', async () => {
  const u = ap({ id: 'u', text: 'Firma A', startMinutes: null, durationMinutes: null });
  const onAddUntimed = jest.fn();
  const onOpen = jest.fn();
  const rows = buildDayRows(DEFAULT_SETTINGS, [u]);
  const view = await render(
    <DayPage rows={rows} untimed={[u]} showUntimed onAddUntimed={onAddUntimed} {...noop} onOpen={onOpen} />,
  );
  expect(screen.getByTestId('untimed-row')).toBeTruthy();
  expect(screen.getByText('Saatsiz')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('appt-u'));
  expect(onOpen).toHaveBeenCalledWith('u');
  await fireEvent.press(screen.getByTestId('untimed-add'));
  expect(onAddUntimed).toHaveBeenCalledTimes(1);
  await view.rerender(<DayPage rows={rows} untimed={[]} showUntimed={false} {...noop} />);
  expect(screen.queryByTestId('untimed-row')).toBeNull();
});

test('taslak kart draft- testID’si ve soluk görünümle çizilir', async () => {
  const d = ap({ id: 'd', text: 'Firma A', isDraft: true });
  const plain = ap({ id: 'p', text: 'İlhan abi', startMinutes: 600 });
  const rows = buildDayRows(DEFAULT_SETTINGS, [d, plain]);
  await render(<DayPage rows={rows} {...noop} />);
  expect(screen.getByTestId('draft-d')).toBeTruthy();
  expect(screen.queryByTestId('draft-p')).toBeNull();
  expect(screen.getByTestId('appt-d')).toBeTruthy();
});
