import { ap } from '../../test/factories';
import { BackupError, parseBackup, planRestore, serializeBackup } from './backup';
import { DEFAULT_SETTINGS } from './types';

test('serialize + parse aynı veriyi geri verir', () => {
  const list = [ap({ id: 'a' }), ap({ id: 'b', deletedAt: '2026-11-01T00:00:00.000Z' })];
  const file = parseBackup(serializeBackup(list, DEFAULT_SETTINGS, new Date('2026-11-10T10:00:00.000Z')));
  expect(file).toEqual({
    format: 'randevu-defteri',
    version: 1,
    exportedAt: '2026-11-10T10:00:00.000Z',
    settings: DEFAULT_SETTINGS,
    appointments: list,
  });
});

const valid = {
  format: 'randevu-defteri',
  version: 1,
  exportedAt: '2026-11-10T10:00:00.000Z',
  settings: DEFAULT_SETTINGS,
  appointments: [ap()],
};

test.each([
  ['JSON değil', 'merhaba'],
  ['boş dosya', ''],
  ['JSON ama nesne değil', '[1, 2, 3]'],
  ['başka uygulama', '{"format":"baska","version":1}'],
  ['bilinmeyen sürüm', JSON.stringify({ ...valid, version: 2 })],
  ['eksik alanlı randevu', JSON.stringify({ ...valid, appointments: [{ id: 'a' }] })],
  ['bilinmeyen durum', JSON.stringify({ ...valid, appointments: [{ ...ap(), status: 'belki' }] })],
  ['sayı yerine yazı', JSON.stringify({ ...valid, appointments: [{ ...ap(), startMinutes: '990' }] })],
  ['bozuk tarih', JSON.stringify({ ...valid, appointments: [{ ...ap(), date: '10.11.2026' }] })],
  ['gün dışına taşan saat', JSON.stringify({ ...valid, appointments: [{ ...ap(), startMinutes: 1430, durationMinutes: 60 }] })],
  ['randevular liste değil', JSON.stringify({ ...valid, appointments: 'yok' })],
  ['geçersiz ayarlar', JSON.stringify({ ...valid, settings: { workStartMinutes: 600, workEndMinutes: 500, slotMinutes: 30, offDays: [6] } })],
])('geçersiz yedek reddedilir: %s', (_ad, json) => {
  expect(() => parseBackup(json)).toThrow(BackupError);
});

test('eski yedek telefondaki yeni düzenlemeyi ezmez', () => {
  const local = ap({ id: 'a', text: 'yeni', updatedAt: '2026-11-10T12:00:00.000Z' });
  const old = ap({ id: 'a', text: 'eski', updatedAt: '2026-11-09T12:00:00.000Z' });
  expect(planRestore([local], [old])).toEqual({ toInsert: [], toUpdate: [], unchanged: 1 });
});

test('yeni kayıt eklenir, daha yeni olan güncellenir, yedekte olmayana dokunulmaz', () => {
  const local = [ap({ id: 'a', updatedAt: '2026-11-09T12:00:00.000Z' }), ap({ id: 'yerel' })];
  const newer = ap({ id: 'a', text: 'güncel', updatedAt: '2026-11-10T12:00:00.000Z' });
  const added = ap({ id: 'b' });
  expect(planRestore(local, [newer, added])).toEqual({ toInsert: [added], toUpdate: [newer], unchanged: 0 });
});

test('aynı yedeği ikinci kez yüklemek hiçbir şeyi değiştirmez', () => {
  const list = [ap({ id: 'a' }), ap({ id: 'b' })];
  expect(planRestore(list, list)).toEqual({ toInsert: [], toUpdate: [], unchanged: 2 });
});

test('telefonda silinmiş kayıt, daha eski yedekle geri gelmez', () => {
  const deleted = ap({ id: 'a', deletedAt: '2026-11-10T12:00:00.000Z', updatedAt: '2026-11-10T12:00:00.000Z' });
  const inBackup = ap({ id: 'a', updatedAt: '2026-11-09T12:00:00.000Z' });
  expect(planRestore([deleted], [inBackup])).toEqual({ toInsert: [], toUpdate: [], unchanged: 1 });
});
