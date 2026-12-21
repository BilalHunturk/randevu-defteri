import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { ap, firm } from '../../test/factories';
import { createTestDriver } from '../../test/sqljsDriver';
import type { BackupFile } from '../domain/backup';
import { newDraft } from '../domain/entryDraft';
import { DEFAULT_SETTINGS } from '../domain/types';
import { planImport } from '../visits/importRows';
import { AppDataProvider, useDayAppointments, useMutations, useRepos, useSettings, useWaiting, useWeekCounts } from './AppData';

const DATE = '2026-11-10';

const backup: BackupFile = {
  format: 'randevu-defteri',
  version: 2,
  firms: [firm({ id: 'yedek-firma', name: 'Firma Y' })],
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

// --- Firmalar, hazırlık, bekleyenler ---

let api: { m: ReturnType<typeof useMutations>; repos: ReturnType<typeof useRepos> };

function Grab({ today }: { today: string }) {
  api = { m: useMutations(), repos: useRepos() };
  const waiting = useWaiting(today);
  return <Text testID="waiting">{waiting.map((w) => w.firm.name).join(',')}</Text>;
}

async function renderGrab(today = '2026-12-21') {
  const driver = await createTestDriver();
  let n = 0;
  let ms = Date.parse('2026-12-21T09:00:00.000Z');
  await render(
    <AppDataProvider driver={driver} deps={{ newId: () => `id-${++n}`, now: () => new Date((ms += 1000)) }}>
      <Grab today={today} />
    </AppDataProvider>,
  );
  await screen.findByTestId('waiting');
  const f = await api.repos.firms.create({ name: 'Firma A', phone: '0555', address: 'Atakum', note: null, monthly: true });
  return f;
}

async function doneVisit(firmId: string, date: string) {
  const a = await api.repos.appointments.create({ ...newDraft(date, 600, DEFAULT_SETTINGS), text: 'Firma A', firmId });
  return api.repos.appointments.update(a.id, { status: 'done' });
}

test('prepareMonth iki kez aynı anda çağrılınca kopya taslak oluşmaz', async () => {
  const f = await renderGrab();
  await doneVisit(f.id, '2026-12-12');
  let results: { count: number }[] = [];
  await act(async () => {
    results = await Promise.all([api.m.prepareMonth('2027-01'), api.m.prepareMonth('2027-01')]);
  });
  expect(results.map((r) => r.count).sort()).toEqual([0, 1]);
  const jan = (await api.repos.appointments.listWithFirm()).filter((a) => a.date.startsWith('2027-01'));
  expect(jan).toEqual([
    expect.objectContaining({ date: '2027-01-12', startMinutes: null, isDraft: true, text: 'Firma A', phone: '0555', firmId: f.id }),
  ]);
});

test('prepareMonth geri alınınca taslaklar silinir', async () => {
  const f = await renderGrab();
  await doneVisit(f.id, '2026-12-12');
  let undo = async () => {};
  await act(async () => {
    undo = (await api.m.prepareMonth('2027-01')).undo;
  });
  await act(() => undo());
  expect(await api.repos.appointments.draftIdsInMonth('2027-01')).toEqual([]);
});

test('confirmMonth taslakları onaylar, geri alma eski hale getirir', async () => {
  const f = await renderGrab();
  await doneVisit(f.id, '2026-12-12');
  await act(async () => void (await api.m.prepareMonth('2027-01')));
  let result = { count: 0, undo: async () => {} };
  await act(async () => {
    result = await api.m.confirmMonth('2027-01');
  });
  expect(result.count).toBe(1);
  expect(await api.repos.appointments.draftIdsInMonth('2027-01')).toEqual([]);
  await act(() => result.undo());
  expect(await api.repos.appointments.draftIdsInMonth('2027-01')).toHaveLength(1);
});

test('sendToWaiting ve geri alması: kayıt ve bekleme işareti eski haline döner', async () => {
  const f = await renderGrab();
  const a = await api.repos.appointments.create({ ...newDraft('2026-12-21', 600, DEFAULT_SETTINGS), text: 'Firma A', firmId: f.id });
  let undo = async () => {};
  await act(async () => {
    undo = await api.m.sendToWaiting(a, '2026-12-21');
  });
  expect(await api.repos.appointments.get(a.id)).toBeNull();
  expect((await api.repos.firms.get(f.id))!.waitingSince).toBe('2026-12-21');
  await waitFor(() => expect(screen.getByTestId('waiting')).toHaveTextContent('Firma A'));
  await act(() => undo());
  expect(await api.repos.appointments.get(a.id)).not.toBeNull();
  expect((await api.repos.firms.get(f.id))!.waitingSince).toBeNull();
  await waitFor(() => expect(screen.getByTestId('waiting')).toHaveTextContent(''));
});

test('dropFirm saatsiz kayıt açar, bekleme işaretini kaldırır, geri alınır', async () => {
  const f = await renderGrab();
  await api.repos.firms.update(f.id, { waitingSince: '2026-12-01' });
  let undo = async () => {};
  await act(async () => {
    undo = await api.m.dropFirm(f.id, '2026-12-23', null);
  });
  const made = await api.repos.appointments.listByDate('2026-12-23');
  expect(made).toEqual([
    expect.objectContaining({ text: 'Firma A', phone: '0555', address: 'Atakum', firmId: f.id, startMinutes: null, isDraft: false }),
  ]);
  expect((await api.repos.firms.get(f.id))!.waitingSince).toBeNull();
  await act(async () => void (await api.m.dropFirm(f.id, '2026-12-24', 600)));
  expect((await api.repos.appointments.listByDate('2026-12-24'))[0]).toMatchObject({ startMinutes: 600, durationMinutes: 30 });
  await act(() => undo());
  expect(await api.repos.appointments.listByDate('2026-12-23')).toEqual([]);
  expect((await api.repos.firms.get(f.id))!.waitingSince).toBe('2026-12-01');
});

test('importFirms geri alınınca eklenen firma silinir, güncellenen eski haline döner', async () => {
  const f = await renderGrab();
  await api.repos.firms.update(f.id, { phone: null });
  const existing = await api.repos.firms.list();
  const plan = planImport(
    existing,
    [
      { name: 'firma a', phone: '0666', address: null, note: null, monthly: true, lastVisitHint: null },
      { name: 'Firma B', phone: null, address: null, note: null, monthly: true, lastVisitHint: null },
    ],
    { newId: () => 'yeni-b', now: () => new Date('2026-12-21T10:00:00.000Z') },
  );
  let undo = async () => {};
  await act(async () => {
    undo = await api.m.importFirms(plan);
  });
  expect((await api.repos.firms.list()).map((x) => [x.name, x.phone])).toEqual([
    ['Firma A', '0666'],
    ['Firma B', null],
  ]);
  await act(() => undo());
  expect((await api.repos.firms.list()).map((x) => [x.name, x.phone])).toEqual([['Firma A', null]]);
});

test('yedekten yükleme firmaları da birleştirir', async () => {
  await renderGrab();
  await act(() => api.m.restore(backup));
  expect((await api.repos.firms.list()).map((x) => x.name)).toEqual(['Firma A', 'Firma Y']);
});

test('createEntry: Firmalara ekle seçiliyse firma açılır ve kayıt ona bağlanır; aynı adlı firmaya kendiliğinden bağlanır', async () => {
  const f = await renderGrab();
  const base = { ...newDraft('2026-12-22', 600, DEFAULT_SETTINGS) };
  let made = await act(() => api.m.createEntry({ ...base, text: 'Yeni Firma', phone: '0532' }, { addAsFirm: true }));
  const created = (await api.repos.firms.list()).find((x) => x.name === 'Yeni Firma')!;
  expect(created).toMatchObject({ phone: '0532', monthly: true });
  expect(made.firmId).toBe(created.id);
  made = await act(() => api.m.createEntry({ ...base, text: 'firma a' }, { addAsFirm: false }));
  expect(made.firmId).toBe(f.id);
  made = await act(() => api.m.createEntry({ ...base, text: 'İlhan abi' }, { addAsFirm: false }));
  expect(made.firmId).toBeNull();
  expect(await api.repos.firms.list()).toHaveLength(2);
});
