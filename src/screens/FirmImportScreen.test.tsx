import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithData } from '../../test/renderWithData';
import { pickImportFile } from '../data/importFiles';
import { FirmImportScreen } from './FirmImportScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('../data/importFiles', () => ({ pickImportFile: jest.fn() }));

const picked = pickImportFile as jest.Mock;
const utf8 = (s: string) => new TextEncoder().encode(s);

beforeEach(() => jest.clearAllMocks());

test('önizleme sayıları doğru; Ekle firmaları yazar', async () => {
  picked.mockResolvedValue({
    name: 'firmalar.csv',
    bytes: utf8('Ad;Telefon;Son gidiş\nFirma A;0555;12.11.2026\nYeni Firma;;\n;0532;\nÜçüncü;;31.02.2026\n'),
  });
  const repos = await renderWithData(<FirmImportScreen />, async ({ firms }) => {
    await firms.create({ name: 'Firma A', phone: null, address: null, note: null, monthly: true });
  });
  expect(await screen.findByText('2 firma bulundu: 1 yeni, 1 mevcut. 2 satır okunamadı')).toBeTruthy();
  expect(screen.getByText('Satır 4: ad yok')).toBeTruthy();
  expect(screen.getByText('Satır 5: son gidiş tarihi okunamadı')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('import-add'));
  await waitFor(async () => expect(await repos.firms.list()).toHaveLength(2));
  const a = (await repos.firms.list()).find((f) => f.name === 'Firma A');
  expect(a).toMatchObject({ phone: '0555', lastVisitHint: '2026-11-12' });
  expect(await screen.findByText('1 firma eklendi, 1 firma güncellendi')).toBeTruthy();
});

test('UTF-8 olmayan dosyada uyarı', async () => {
  picked.mockResolvedValue({ name: 'firmalar.csv', bytes: new Uint8Array([0x41, 0x64, 0x0a, 0x46, 0xfc, 0x0a]) });
  await renderWithData(<FirmImportScreen />);
  expect(await screen.findByText(/UTF-8 değil/)).toBeTruthy();
  expect(screen.queryByTestId('import-add')).toBeNull();
});

test('dosya seçilmezse geri dönülür', async () => {
  const { router } = jest.requireMock('expo-router');
  picked.mockResolvedValue(null);
  await renderWithData(<FirmImportScreen />);
  await waitFor(() => expect(router.back).toHaveBeenCalled());
});
