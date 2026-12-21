import { fireEvent, render, screen } from '@testing-library/react-native';

import { WeekStrip } from './WeekStrip';

const base = {
  selected: '2026-11-10',
  today: '2026-11-10',
  counts: { '2026-11-10': 3, '2026-11-12': 1 },
  onSelect: jest.fn(),
  onShiftWeek: jest.fn(),
  onPickDate: jest.fn(),
};

test('haftanın yedi gününü, ayı ve günlerin randevu sayısını gösterir', async () => {
  await render(<WeekStrip {...base} />);
  expect(screen.getByText('Kasım 2026')).toBeTruthy();
  expect(screen.getByText('Pzt')).toBeTruthy();
  expect(screen.getByText('Paz')).toBeTruthy();
  // Sayı nokta olarak çizilir; ekran okuyucu için etikette yazılıdır.
  expect(screen.getByTestId('day-2026-11-10').props.accessibilityLabel).toBe('Salı 10, 3 randevu');
  expect(screen.getByTestId('day-2026-11-11').props.accessibilityLabel).toBe('Çarşamba 11');
  expect(screen.getAllByTestId('dot-2026-11-10')).toHaveLength(3);
  expect(screen.queryAllByTestId('dot-2026-11-11')).toHaveLength(0);
  expect(screen.getByTestId('day-2026-11-10')).toBeSelected();
  expect(screen.getByTestId('day-2026-11-11')).not.toBeSelected();
});

test('güne dokununca o gün seçilir', async () => {
  const onSelect = jest.fn();
  await render(<WeekStrip {...base} onSelect={onSelect} />);
  await fireEvent.press(screen.getByTestId('day-2026-11-12'));
  expect(onSelect).toHaveBeenCalledWith('2026-11-12');
});

test('oklar haftayı değiştirir, ay adı tarih seçiciyi açar', async () => {
  const onShiftWeek = jest.fn();
  const onPickDate = jest.fn();
  await render(<WeekStrip {...base} onShiftWeek={onShiftWeek} onPickDate={onPickDate} />);
  await fireEvent.press(screen.getByTestId('week-prev'));
  await fireEvent.press(screen.getByTestId('week-next'));
  await fireEvent.press(screen.getByTestId('month-label'));
  expect(onShiftWeek.mock.calls).toEqual([[-1], [1]]);
  expect(onPickDate).toHaveBeenCalledTimes(1);
});

test('taslaklar soluk nokta, toplam en çok üç', async () => {
  await render(
    <WeekStrip
      {...base}
      counts={{ '2026-11-10': 4, '2026-11-12': 2 }}
      draftCounts={{ '2026-11-10': 3, '2026-11-12': 2 }}
    />,
  );
  expect(screen.getAllByTestId('dot-2026-11-10')).toHaveLength(1);
  expect(screen.getAllByTestId('draftdot-2026-11-10')).toHaveLength(2);
  expect(screen.queryAllByTestId('dot-2026-11-12')).toHaveLength(0);
  expect(screen.getAllByTestId('draftdot-2026-11-12')).toHaveLength(2);
});

test('action verilince başlıkta düğme görünür ve basılır', async () => {
  const onPress = jest.fn();
  const view = await render(<WeekStrip {...base} />);
  expect(screen.queryByTestId('month-action')).toBeNull();
  await view.rerender(<WeekStrip {...base} action={{ label: 'Ayı onayla', onPress }} />);
  expect(screen.getByText('Ayı onayla')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('month-action'));
  expect(onPress).toHaveBeenCalledTimes(1);
});
