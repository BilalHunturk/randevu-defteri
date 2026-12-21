import { draft } from '../../test/dbSetup';
import { createTestDriver } from '../../test/sqljsDriver';
import { createAppointmentsRepo } from './appointmentsRepo';
import { serializeTransactions } from './driver';
import { migrate } from './schema';
import { createSettingsRepo } from './settingsRepo';

test('aynı anda başlatılan iki kayıt işlemi çakışmaz, ikisi de yazılır', async () => {
  const db = serializeTransactions(await createTestDriver());
  await migrate(db);
  const settings = createSettingsRepo(db);
  const repo = createAppointmentsRepo(db, { newId: () => 'yedek-1', now: () => new Date('2026-11-01T09:00:00.000Z') });
  const a = await repo.create(draft({ text: 'İlhan abi' }));

  // Ayarlar düğmesine hızlı basış ve yedek yükleme aynı ana denk gelirse:
  await Promise.all([
    settings.save({ workStartMinutes: 480, workEndMinutes: 1140, slotMinutes: 30, offDays: [6] }),
    repo.upsertMany([{ ...a, text: 'İlhan abi sakal' }]),
    settings.save({ workStartMinutes: 480, workEndMinutes: 1200, slotMinutes: 15, offDays: [6] }),
  ]);

  expect(await settings.get()).toEqual({ workStartMinutes: 480, workEndMinutes: 1200, slotMinutes: 15, offDays: [6] });
  expect((await repo.get(a.id))!.text).toBe('İlhan abi sakal');
});

test('başarısız bir işlem sıradakini engellemez', async () => {
  const db = serializeTransactions(await createTestDriver());
  await migrate(db);
  const settings = createSettingsRepo(db);
  const failing = db.transaction(async () => {
    throw new Error('yarıda kaldı');
  });
  const next = settings.save({ workStartMinutes: 600, workEndMinutes: 1140, slotMinutes: 60, offDays: [6] });
  await expect(failing).rejects.toThrow('yarıda kaldı');
  await next;
  expect((await settings.get()).workStartMinutes).toBe(600);
});
