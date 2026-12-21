import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithData } from '../../test/renderWithData';
import { FirmScreen } from './FirmScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('../ui/dialogs', () => ({
  confirmAction: jest.fn((_m: string, _y: string, onYes: () => void) => onYes()),
  notify: jest.fn(),
}));

const blank = { phone: null, address: null, note: null, monthly: true };

test('yeni firma kaydedilir, Her ay varsayılan açık', async () => {
  const repos = await renderWithData(<FirmScreen id="new" today="2026-11-20" />);
  expect(await screen.findByTestId('monthly-switch')).toBeTruthy();
  expect(screen.getByTestId('monthly-switch').props.value).toBe(true);
  await fireEvent.changeText(screen.getByTestId('firm-name'), 'Yeni Firma');
  await fireEvent.changeText(screen.getByTestId('firm-phone'), '0532');
  await fireEvent.press(screen.getByTestId('firm-save'));
  await waitFor(async () => expect(await repos.firms.list()).toHaveLength(1));
  expect((await repos.firms.list())[0]).toMatchObject({ name: 'Yeni Firma', phone: '0532', monthly: true });
});

test('aynı adla ikinci firma uyarı verir', async () => {
  const repos = await renderWithData(<FirmScreen id="new" today="2026-11-20" />, async ({ firms }) => {
    await firms.create({ name: 'Firma A', ...blank });
  });
  await fireEvent.changeText(await screen.findByTestId('firm-name'), 'firma a');
  await fireEvent.press(screen.getByTestId('firm-save'));
  expect(await screen.findByText('Bu adla bir firma zaten var')).toBeTruthy();
  expect(await repos.firms.list()).toHaveLength(1);
});

test('Bekleyenlere ekle bekleme işaretini koyar', async () => {
  let id = '';
  const repos = await renderWithData(<FirmScreen id="id-1" today="2026-11-20" />, async ({ firms }) => {
    id = (await firms.create({ name: 'Firma A', ...blank })).id;
  });
  expect(id).toBe('id-1');
  await fireEvent.press(await screen.findByText('Bekleyenlere ekle'));
  await waitFor(async () => expect((await repos.firms.get(id))?.waitingSince).toBe('2026-11-20'));
  expect(await screen.findByText('Bekleyenlerden çıkar')).toBeTruthy();
});
