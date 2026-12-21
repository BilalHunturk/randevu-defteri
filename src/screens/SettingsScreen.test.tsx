import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { draft } from '../../test/dbSetup';
import { ap } from '../../test/factories';
import { renderWithData } from '../../test/renderWithData';
import { pickBackupText, shareBackup } from '../data/backupFiles';
import { parseBackup, serializeBackup } from '../domain/backup';
import { DEFAULT_SETTINGS } from '../domain/types';
import { confirmAction, notify } from '../ui/dialogs';
import { SettingsScreen } from './SettingsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('../data/backupFiles', () => ({ shareBackup: jest.fn(), pickBackupText: jest.fn() }));
jest.mock('../ui/dialogs', () => ({
  // Onay penceresinde her zaman "evet" denmiş gibi davranır.
  confirmAction: jest.fn((_message: string, _yes: string, onYes: () => void) => onYes()),
  notify: jest.fn(),
}));

const picked = pickBackupText as jest.Mock;

beforeEach(() => jest.clearAllMocks());

async function open(seed?: Parameters<typeof renderWithData>[1]) {
  const repos = await renderWithData(<SettingsScreen />, seed);
  await screen.findByTestId('slot-30');
  return repos;
}

test('dilim uzunluğu tek dokunuşla değişir ve kaydedilir', async () => {
  const repos = await open();
  expect(screen.getByTestId('slot-30')).toBeSelected();
  await fireEvent.press(screen.getByTestId('slot-15'));
  await waitFor(() => expect(screen.getByTestId('slot-15')).toBeSelected());
  expect((await repos.settings.get()).slotMinutes).toBe(15);
});

test('çalışma saatleri 30 dakikalık adımlarla değişir ve kaydedilir', async () => {
  const repos = await open();
  expect(screen.getByLabelText('Çalışma başlangıcı: 09:00')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('work-start-minus'));
  await fireEvent.press(screen.getByTestId('work-end-plus'));
  expect(await screen.findByLabelText('Çalışma başlangıcı: 08:30')).toBeTruthy();
  expect(await screen.findByLabelText('Çalışma bitişi: 19:30')).toBeTruthy();
  expect(await repos.settings.get()).toEqual({ workStartMinutes: 510, workEndMinutes: 1170, slotMinutes: 30, offDays: [6] });
});

test('bitişi başlangıca eşitleyen değişiklik kaydedilmez ve uyarı gösterilir', async () => {
  const repos = await open(async ({ settings }) => {
    await settings.save({ workStartMinutes: 540, workEndMinutes: 570, slotMinutes: 30, offDays: [6] });
  });
  await fireEvent.press(screen.getByTestId('work-end-minus'));
  expect(await screen.findByText('Bitiş saati başlangıçtan sonra olmalı')).toBeTruthy();
  expect(screen.getByLabelText('Çalışma bitişi: 09:30')).toBeTruthy();
  expect((await repos.settings.get()).workEndMinutes).toBe(570);
});

test('yedek al: silinmişler dahil tüm randevular ve ayarlar paylaşılır', async () => {
  await open(async ({ appointments }) => {
    await appointments.create(draft({ text: 'İlhan abi' }));
    const gone = await appointments.create(draft({ text: 'silinen' }));
    await appointments.remove(gone.id);
  });
  await fireEvent.press(screen.getByTestId('backup-export'));
  await waitFor(() => expect(shareBackup).toHaveBeenCalledTimes(1));
  const file = parseBackup((shareBackup as jest.Mock).mock.calls[0][0]);
  expect(file.appointments.map((a) => a.text).sort()).toEqual(['silinen', 'İlhan abi'].sort());
  expect(file.settings).toEqual(DEFAULT_SETTINGS);
});

test('yedekten yükle: onayda sayılar görünür, randevular ve ayarlar gelir', async () => {
  const repos = await open(async ({ appointments }) => {
    await appointments.create(draft({ text: 'telefondaki' }));
  });
  const incoming = [ap({ id: 'yedek-1', text: 'Çınar Apt. ilaçlama' }), ap({ id: 'yedek-2', text: 'Niyazi kesim' })];
  const settings = { workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15 as const, offDays: [5, 6] };
  picked.mockResolvedValue(serializeBackup(incoming, [], settings, new Date('2026-11-10T10:00:00.000Z')));

  await fireEvent.press(screen.getByTestId('backup-import'));

  await waitFor(() => expect(confirmAction).toHaveBeenCalledTimes(1));
  expect((confirmAction as jest.Mock).mock.calls[0][0]).toBe(
    '2 randevu eklenecek, 0 randevu güncellenecek. Ayarlar yedekteki gibi olacak.',
  );
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Yedek yüklendi'));
  expect((await repos.appointments.listByDate('2026-11-10')).map((a) => a.text).sort()).toEqual(
    ['Niyazi kesim', 'telefondaki', 'Çınar Apt. ilaçlama'].sort(),
  );
  expect(await repos.settings.get()).toEqual(settings);
});

test('bozuk ya da yabancı dosya: hata mesajı çıkar, veri değişmez', async () => {
  const repos = await open(async ({ appointments }) => {
    await appointments.create(draft({ text: 'telefondaki' }));
  });
  picked.mockResolvedValue('{"format":"baska-uygulama"}');
  await fireEvent.press(screen.getByTestId('backup-import'));
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith('Bu dosya bir Randevu Defteri yedeği değil ya da bozuk'),
  );
  expect(confirmAction).not.toHaveBeenCalled();
  expect((await repos.appointments.exportAll()).map((a) => a.text)).toEqual(['telefondaki']);
  expect(await repos.settings.get()).toEqual(DEFAULT_SETTINGS);
});

test('yedekteki her şey zaten telefondaysa hiçbir şey yazılmaz', async () => {
  const repos = await open(async ({ appointments }) => {
    await appointments.create(draft({ text: 'telefondaki' }));
  });
  const same = await repos.appointments.exportAll();
  picked.mockResolvedValue(
    serializeBackup(same, [], { workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15, offDays: [6] }, new Date()),
  );
  await fireEvent.press(screen.getByTestId('backup-import'));
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Yedekteki her şey zaten telefonda'));
  expect(confirmAction).not.toHaveBeenCalled();
  expect(await repos.settings.get()).toEqual(DEFAULT_SETTINGS);
});

test('dosya seçmekten vazgeçilirse hiçbir şey olmaz', async () => {
  await open();
  picked.mockResolvedValue(null);
  await fireEvent.press(screen.getByTestId('backup-import'));
  await waitFor(() => expect(picked).toHaveBeenCalledTimes(1));
  expect(notify).not.toHaveBeenCalled();
  expect(confirmAction).not.toHaveBeenCalled();
});

test('Cumartesi seçilince offDays [5,6] kaydedilir; Firmalar satırı firmalara gider', async () => {
  const { router } = jest.requireMock('expo-router');
  const repos = await open();
  expect(screen.getByTestId('offday-6')).toBeSelected();
  expect(screen.getByTestId('offday-5')).not.toBeSelected();
  await fireEvent.press(screen.getByTestId('offday-5'));
  await waitFor(() => expect(screen.getByTestId('offday-5')).toBeSelected());
  expect((await repos.settings.get()).offDays).toEqual([5, 6]);
  await fireEvent.press(screen.getByTestId('settings-firms'));
  expect(router.push).toHaveBeenCalledWith('/firms');
});
