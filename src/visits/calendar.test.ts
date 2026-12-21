import { addMonths, daysInMonth, firstDayOf, isWorkDay, monthOf, nearestWorkDay, nextWorkDay, sameDayInMonth, weekdayIndex } from './calendar';

test('ayın aynı günü; kısa ayda son güne düşer', () => {
  expect(sameDayInMonth('2026-12-12', '2027-01')).toBe('2027-01-12');
  expect(sameDayInMonth('2026-12-31', '2027-02')).toBe('2027-02-28');
  expect(sameDayInMonth('2027-12-31', '2028-02')).toBe('2028-02-29');
});

test('ay aritmetiği yıl sınırını geçer', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -1)).toBe('2026-12');
  expect(addMonths('2026-03', -15)).toBe('2024-12');
  expect(monthOf('2026-12-21')).toBe('2026-12');
  expect(firstDayOf('2027-02')).toBe('2027-02-01');
  expect(daysInMonth('2028-02')).toBe(29);
});

test('haftanın günü Pazartesi 0, Pazar 6', () => {
  expect(weekdayIndex('2027-01-18')).toBe(0);
  expect(weekdayIndex('2027-01-17')).toBe(6);
  expect(isWorkDay('2027-01-17', [6])).toBe(false);
  expect(isWorkDay('2027-01-18', [6])).toBe(true);
});

test('en yakın iş günü: eşitlikte sonraki, sonraki ay dışındaysa önceki', () => {
  expect(nearestWorkDay('2027-01-17', [6])).toBe('2027-01-18'); // Pazar → Pazartesi
  expect(nearestWorkDay('2027-01-31', [6])).toBe('2027-01-30'); // ayın son Pazarı
  expect(nearestWorkDay('2027-01-16', [5, 6])).toBe('2027-01-15'); // Cmt: Cuma daha yakın
  expect(nearestWorkDay('2027-01-12', [6])).toBe('2027-01-12');
});

test('sonraki iş günü çalışılmayanı atlar, ay ve yıl geçer', () => {
  expect(nextWorkDay('2027-01-16', [6])).toBe('2027-01-18');
  expect(nextWorkDay('2027-01-30', [6])).toBe('2027-02-01');
  expect(nextWorkDay('2026-12-31', [6])).toBe('2027-01-01');
});

test('bütün günler kapalıysa gün değişmez / ertesi gün', () => {
  expect(nearestWorkDay('2027-01-17', [0, 1, 2, 3, 4, 5, 6])).toBe('2027-01-17');
  expect(nextWorkDay('2027-01-17', [0, 1, 2, 3, 4, 5, 6])).toBe('2027-01-18');
});
