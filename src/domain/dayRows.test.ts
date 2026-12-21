import { ap } from '../../test/factories';
import { buildDayRows, rowStartFor, untimedOf } from './dayRows';
import { DEFAULT_SETTINGS } from './types';

test('rowStartFor saatin düştüğü satırı bulur; sayfanın dışındaysa en yakın ucu verir', () => {
  const rows = buildDayRows(DEFAULT_SETTINGS, []);
  expect(rowStartFor(rows, 1000)).toBe(990);
  expect(rowStartFor(rows, 540)).toBe(540);
  expect(rowStartFor(rows, 300)).toBe(540);
  expect(rowStartFor(rows, 1400)).toBe(1110);
  expect(rowStartFor([], 600)).toBeNull();
});

test('boş gün: 09:00–19:00 arası 20 satır', () => {
  const rows = buildDayRows(DEFAULT_SETTINGS, []);
  expect(rows).toHaveLength(20);
  expect(rows[0].startMinutes).toBe(540);
  expect(rows[19].startMinutes).toBe(1110);
});

test('16:45 başlayan 30 dk randevu 16:30 satırında başlar, 17:00 satırında sürer', () => {
  const a = ap({ startMinutes: 1005, durationMinutes: 30 });
  const rows = buildDayRows(DEFAULT_SETTINGS, [a]);
  expect(rows.find((r) => r.startMinutes === 990)!.starting).toEqual([a]);
  expect(rows.find((r) => r.startMinutes === 1020)!.continuing).toEqual([a]);
  expect(rows.find((r) => r.startMinutes === 1050)!.continuing).toEqual([]);
});

test('çalışma saatleri dışındaki randevu için sayfa uzar', () => {
  const rows = buildDayRows(DEFAULT_SETTINGS, [
    ap({ startMinutes: 430 }),
    ap({ id: 'b', startMinutes: 1110, durationMinutes: 120 }),
  ]);
  expect(rows[0].startMinutes).toBe(420);
  expect(rows[rows.length - 1].startMinutes).toBe(1200);
});

test('iptal başladığı satırda görünür ama sonraki satırı doldurmaz; silinmiş hiç görünmez', () => {
  const c = ap({ status: 'cancelled', startMinutes: 600, durationMinutes: 60 });
  const d = ap({ id: 'd', startMinutes: 660, deletedAt: '2026-11-01T00:00:00.000Z' });
  const rows = buildDayRows(DEFAULT_SETTINGS, [c, d]);
  expect(rows.find((r) => r.startMinutes === 600)!.starting).toEqual([c]);
  expect(rows.find((r) => r.startMinutes === 630)!.continuing).toEqual([]);
  expect(rows.find((r) => r.startMinutes === 660)!.starting).toEqual([]);
});

test('aynı dilimde başlayanlar saate, sonra oluşturulma sırasına göre dizilir', () => {
  const late = ap({ id: 'late', startMinutes: 1000 });
  const second = ap({ id: 'second', startMinutes: 990, createdAt: '2026-11-02T09:00:00.000Z' });
  const first = ap({ id: 'first', startMinutes: 990, createdAt: '2026-11-01T09:00:00.000Z' });
  const rows = buildDayRows(DEFAULT_SETTINGS, [late, second, first]);
  expect(rows.find((r) => r.startMinutes === 990)!.starting.map((x) => x.id)).toEqual(['first', 'second', 'late']);
});

test('saatsiz kayıt satırlara girmez, sayfayı uzatmaz; untimedOf sırayla verir', () => {
  const u1 = ap({ id: 'u1', startMinutes: null, durationMinutes: null, createdAt: '2026-11-01T10:00:00.000Z' });
  const u2 = ap({ id: 'u2', startMinutes: null, durationMinutes: null, createdAt: '2026-11-01T09:00:00.000Z' });
  const gone = ap({ id: 'u3', startMinutes: null, durationMinutes: null, deletedAt: '2026-11-02T09:00:00.000Z' });
  const timed = ap({ id: 't' });
  const rows = buildDayRows(DEFAULT_SETTINGS, [u1, u2, gone, timed]);
  expect(rows).toHaveLength(20);
  expect(rows.flatMap((r) => [...r.starting, ...r.continuing]).map((a) => a.id)).toEqual(['t']);
  expect(untimedOf([u1, u2, gone, timed]).map((a) => a.id)).toEqual(['u2', 'u1']);
});
