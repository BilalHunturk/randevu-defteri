import { ap, firm } from '../../test/factories';
import { tr } from '../strings/tr';
import { BackupError, parseBackup, planRestore, serializeBackup } from './backup';
import { DEFAULT_SETTINGS } from './types';

test('serialize + parse aynı veriyi geri verir', () => {
  const list = [ap({ id: 'a' }), ap({ id: 'b', deletedAt: '2026-11-01T00:00:00.000Z' })];
  const file = parseBackup(serializeBackup(list, [], DEFAULT_SETTINGS, new Date('2026-11-10T10:00:00.000Z')));
  expect(file).toEqual({
    format: 'randevu-defteri',
    version: 2,
    exportedAt: '2026-11-10T10:00:00.000Z',
    settings: DEFAULT_SETTINGS,
    appointments: list,
    firms: [],
  });
});

test('2. sürüm yedek firmalar ve saatsiz kayıtla gidip gelir', () => {
  const list = [ap({ id: 'a', startMinutes: null, durationMinutes: null, firmId: 'f1', isDraft: true })];
  const firms = [firm(), firm({ id: 'f2', name: 'Firma B', monthly: false, lastVisitHint: '2026-12-05', waitingSince: '2026-12-21', deletedAt: '2026-12-21T09:00:00.000Z' })];
  const settings = { ...DEFAULT_SETTINGS, offDays: [5, 6] };
  const file = parseBackup(serializeBackup(list, firms, settings, new Date('2026-12-21T10:00:00.000Z')));
  expect(file).toMatchObject({ version: 2, appointments: list, firms, settings });
});

test('1. sürüm yedek okunur: firmalar boş, kayıtlar firmasız ve taslaksız, offDays [6]', () => {
  const { firmId: _f, isDraft: _d, ...old } = ap({ id: 'a' });
  const json = JSON.stringify({
    format: 'randevu-defteri',
    version: 1,
    exportedAt: '2026-11-10T10:00:00.000Z',
    settings: { workStartMinutes: 480, workEndMinutes: 1140, slotMinutes: 15 },
    appointments: [old],
  });
  expect(parseBackup(json)).toEqual({
    format: 'randevu-defteri',
    version: 2,
    exportedAt: '2026-11-10T10:00:00.000Z',
    settings: { workStartMinutes: 480, workEndMinutes: 1140, slotMinutes: 15, offDays: [6] },
    appointments: [ap({ id: 'a' })],
    firms: [],
  });
});

test('geri yükleme onayı firma sayısını yalnızca firma varsa söyler', () => {
  expect(tr.backupConfirm(2, 0, 0)).toBe('2 randevu eklenecek, 0 randevu güncellenecek. Ayarlar yedekteki gibi olacak.');
  expect(tr.backupConfirm(2, 1, 3)).toBe(
    '2 randevu eklenecek, 1 randevu güncellenecek. 3 firma eklenecek ya da güncellenecek. Ayarlar yedekteki gibi olacak.',
  );
});

const valid = {
  format: 'randevu-defteri',
  version: 2,
  firms: [firm()],
  exportedAt: '2026-11-10T10:00:00.000Z',
  settings: DEFAULT_SETTINGS,
  appointments: [ap()],
};

test.each([
  ['JSON değil', 'merhaba'],
  ['boş dosya', ''],
  ['JSON ama nesne değil', '[1, 2, 3]'],
  ['başka uygulama', '{"format":"baska","version":1}'],
  ['bilinmeyen sürüm', JSON.stringify({ ...valid, version: 3 })],
  ['başlangıç null ama süre dolu kayıt', JSON.stringify({ ...valid, appointments: [{ ...ap(), startMinutes: null }] })],
  ['firmalar liste değil', JSON.stringify({ ...valid, firms: {} })],
  ['adsız firma', JSON.stringify({ ...valid, firms: [{ ...firm(), name: ' ' }] })],
  ['aylık evet/hayır değil', JSON.stringify({ ...valid, firms: [{ ...firm(), monthly: 'evet' }] })],
  ['taslak işareti bozuk', JSON.stringify({ ...valid, appointments: [{ ...ap(), isDraft: 1 }] })],
  ['bozuk çalışılmayan gün', JSON.stringify({ ...valid, settings: { ...DEFAULT_SETTINGS, offDays: [9] } })],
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
