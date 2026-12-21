import { addDays, fromDateKey } from '@/domain/time';

// Ay 'YYYY-MM', gün 'YYYY-MM-DD'. Haftanın günü 0 = Pazartesi … 6 = Pazar.

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function parseMonth(month: string): { y: number; m: number } {
  const [y, m] = month.split('-').map(Number);
  return { y, m };
}

/** '2026-12-21' → '2026-12' */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const { y, m } = parseMonth(month);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad2((index % 12) + 1)}`;
}

export function firstDayOf(month: string): string {
  return `${month}-01`;
}

export function daysInMonth(month: string): number {
  const { y, m } = parseMonth(month);
  // Bir sonraki ayın 0. günü bu ayın son günüdür.
  return new Date(y, m, 0, 12).getDate();
}

export function weekdayIndex(date: string): number {
  return (fromDateKey(date).getDay() + 6) % 7;
}

export function isWorkDay(date: string, offDays: readonly number[]): boolean {
  return !offDays.includes(weekdayIndex(date));
}

/** Aynı gün numarası verilen ayda; ay daha kısaysa ayın son günü. */
export function sameDayInMonth(date: string, month: string): string {
  const day = Math.min(Number(date.slice(8, 10)), daysInMonth(month));
  return `${month}-${pad2(day)}`;
}

/**
 * Gün çalışılmayan bir güne denk gelirse ay içindeki en yakın iş günü.
 * Eşit uzaklıkta sonraki gün seçilir; ay dışına çıkılmaz. Ayda hiç iş günü yoksa gün değişmez.
 */
export function nearestWorkDay(date: string, offDays: readonly number[]): string {
  if (isWorkDay(date, offDays)) return date;
  const month = monthOf(date);
  for (let d = 1; d <= 31; d++) {
    const later = addDays(date, d);
    if (monthOf(later) === month && isWorkDay(later, offDays)) return later;
    const earlier = addDays(date, -d);
    if (monthOf(earlier) === month && isWorkDay(earlier, offDays)) return earlier;
  }
  return date;
}

/** Ertesi günden başlayarak ilk iş günü; bütün günler kapalıysa ertesi gün. */
export function nextWorkDay(date: string, offDays: readonly number[]): string {
  for (let d = 1; d <= 7; d++) {
    const next = addDays(date, d);
    if (isWorkDay(next, offDays)) return next;
  }
  return addDays(date, 1);
}
