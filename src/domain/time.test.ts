import { addDays, clampDuration, clampStart, formatMinutes, fromDateKey, toDateKey, weekOf } from './time';

test('formatMinutes', () => {
  expect(formatMinutes(990)).toBe('16:30');
  expect(formatMinutes(5)).toBe('00:05');
});

test('addDays ay ve yıl sınırını geçer', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // Avrupa'da yaz saati geçişi
});

test('weekOf Pazartesi ile başlar', () => {
  const w = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'];
  expect(weekOf('2026-11-10')).toEqual(w);
  expect(weekOf('2026-11-15')).toEqual(w); // Pazar aynı haftadadır
});

test('toDateKey ve fromDateKey birbirinin tersidir', () => {
  expect(toDateKey(fromDateKey('2026-11-10'))).toBe('2026-11-10');
});

test('clampStart', () => {
  expect(clampStart(992)).toBe(990);
  expect(clampStart(-10)).toBe(0);
  expect(clampStart(1439)).toBe(1435);
});

test('clampDuration gün sonuna kırpar', () => {
  expect(clampDuration(1410, 120)).toBe(30); // 23:30 + 2 sa -> 24:00'te biter
  expect(clampDuration(600, 0)).toBe(5);
  expect(clampDuration(600, 47)).toBe(45);
});
