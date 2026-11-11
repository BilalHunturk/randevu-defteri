import { fireEvent, render, screen } from '@testing-library/react-native';

import { ap } from '../../test/factories';
import { AppointmentMenu } from './AppointmentMenu';

function setup(status: 'planned' | 'done' | 'noShow' | 'cancelled' = 'planned') {
  const h = { onStatus: jest.fn(), onDelete: jest.fn(), onClose: jest.fn() };
  return { h, ui: <AppointmentMenu appointment={ap({ text: 'İlhan abi', status })} {...h} /> };
}

test('randevunun yazısını ve dört seçeneği gösterir', async () => {
  await render(setup().ui);
  expect(screen.getByText('İlhan abi')).toBeTruthy();
  expect(screen.getByTestId('menu-done')).toBeTruthy();
  expect(screen.getByTestId('menu-noShow')).toBeTruthy();
  expect(screen.getByTestId('menu-cancelled')).toBeTruthy();
  expect(screen.getByTestId('menu-delete')).toBeTruthy();
});

test('İptal tek dokunuşla durumu bildirir', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByTestId('menu-cancelled'));
  expect(h.onStatus).toHaveBeenCalledWith('cancelled');
});

test('seçili duruma dokunmak durumu kaldırır', async () => {
  const { h, ui } = setup('cancelled');
  await render(ui);
  expect(screen.getByTestId('menu-cancelled')).toBeSelected();
  await fireEvent.press(screen.getByTestId('menu-cancelled'));
  expect(h.onStatus).toHaveBeenCalledWith('planned');
});

test('Sil ve boşluğa dokunma bildirir', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByTestId('menu-delete'));
  await fireEvent.press(screen.getByTestId('menu-backdrop'));
  expect(h.onDelete).toHaveBeenCalledTimes(1);
  expect(h.onClose).toHaveBeenCalledTimes(1);
});
