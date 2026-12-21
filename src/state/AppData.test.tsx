import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { ap } from '../../test/factories';
import { createTestDriver } from '../../test/sqljsDriver';
import type { BackupFile } from '../domain/backup';
import { newDraft } from '../domain/entryDraft';
import { DEFAULT_SETTINGS } from '../domain/types';
import { AppDataProvider, useDayAppointments, useMutations, useSettings, useWeekCounts } from './AppData';

const DATE = '2026-11-10';

const backup: BackupFile = {
  format: 'randevu-defteri',
  version: 1,
  exportedAt: '2026-11-10T10:00:00.000Z',
  settings: { workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15, offDays: [6] },
  appointments: [ap({ id: 'yedekten', text: 'Çınar Apt. ilaçlama', date: DATE })],
};

function Probe() {
  const list = useDayAppointments(DATE);
  const counts = useWeekCounts([DATE]);
  const settings = useSettings();
  const m = useMutations();
  return (
    <>
      <Text testID="count">{counts[DATE] ?? 0}</Text>
      <Text testID="slot">{settings.slotMinutes}</Text>
      {list.map((a) => (
        <Text key={a.id}>{a.text}</Text>
      ))}
      <Pressable testID="add" onPress={() => m.create({ ...newDraft(DATE, 990, DEFAULT_SETTINGS), text: 'İlhan abi' })} />
      <Pressable testID="restore" onPress={() => m.restore(backup)} />
    </>
  );
}

async function renderProbe() {
  const driver = await createTestDriver();
  let n = 0;
  await render(
    <AppDataProvider driver={driver} deps={{ newId: () => `id-${++n}`, now: () => new Date('2026-11-01T09:00:00.000Z') }}>
      <Probe />
    </AppDataProvider>,
  );
  await screen.findByTestId('count');
}

test('yeni randevu kaydedilince liste ve sayı kendiliğinden yenilenir', async () => {
  await renderProbe();
  expect(screen.queryByText('İlhan abi')).toBeNull();
  await fireEvent.press(screen.getByTestId('add'));
  expect(await screen.findByText('İlhan abi')).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('1'));
});

test('veritabanı kurulamazsa sessizce boş kalmaz, hatayı bildirir', async () => {
  const driver = await createTestDriver();
  const broken = { ...driver, all: () => Promise.reject(new Error('disk bozuk')) };
  const onError = jest.fn();
  await render(
    <AppDataProvider driver={broken} onError={onError}>
      <Probe />
    </AppDataProvider>,
  );
  await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId('count')).toBeNull();
});

test('yedekten yükleme randevuları ve ayarları getirir', async () => {
  await renderProbe();
  expect(screen.getByTestId('slot')).toHaveTextContent('30');
  await fireEvent.press(screen.getByTestId('restore'));
  expect(await screen.findByText('Çınar Apt. ilaçlama')).toBeTruthy();
  await waitFor(() => expect(screen.getByTestId('slot')).toHaveTextContent('15'));
});
