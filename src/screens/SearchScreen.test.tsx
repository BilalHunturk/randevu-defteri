import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { draft } from '../../test/dbSetup';
import { renderWithData } from '../../test/renderWithData';
import { SearchScreen } from './SearchScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));

async function open() {
  await renderWithData(<SearchScreen />, async ({ appointments }) => {
    await appointments.create(draft({ text: 'İLHAN abi', phone: '0532 123 45 67' }));
    await appointments.create(draft({ text: 'Niyazi kesim', date: '2026-11-12', startMinutes: 1020 }));
  });
  return screen.findByTestId('search-input');
}

test('yazınca eşleşen randevular tarih ve saatiyle listelenir', async () => {
  const input = await open();
  await fireEvent.changeText(input, 'ilhan');
  expect(await screen.findByText('İLHAN abi')).toBeTruthy();
  // Arama yıllar arasında gezdiği için tarih yılıyla yazılır.
  expect(screen.getByText('10 Kasım 2026 Salı · 16:30')).toBeTruthy();
  expect(screen.getByText('0532 123 45 67')).toBeTruthy();
  expect(screen.queryByText('Niyazi kesim')).toBeNull();
});

test('sonuca dokununca randevunun ayrıntısı açılır', async () => {
  const input = await open();
  await fireEvent.changeText(input, 'niyazi');
  await fireEvent.press(await screen.findByText('Niyazi kesim'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/appointment/[id]', params: { id: 'id-2' } });
});

test('eşleşme yoksa "Sonuç yok" yazar; sorgu boşken hiçbir şey yazmaz', async () => {
  const input = await open();
  expect(screen.queryByText('Sonuç yok')).toBeNull();
  await fireEvent.changeText(input, 'zzz');
  expect(await screen.findByText('Sonuç yok')).toBeTruthy();
  await fireEvent.changeText(input, '');
  expect(screen.queryByText('Sonuç yok')).toBeNull();
});

test('% yazınca bütün kayıtlar gelmez', async () => {
  const input = await open();
  await fireEvent.changeText(input, '%');
  expect(await screen.findByText('Sonuç yok')).toBeTruthy();
  expect(screen.queryByText('İLHAN abi')).toBeNull();
});
