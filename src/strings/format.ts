import { fromDateKey } from '@/domain/time';

import { tr } from './tr';

/** '2026-11-10' -> '10 Kasım Salı'; yıl istenirse '10 Kasım 2026 Salı' */
export function formatDayTitle(dateKey: string, withYear = false): string {
  const day = fromDateKey(dateKey);
  const year = withYear ? ` ${day.getFullYear()}` : '';
  return `${day.getDate()} ${tr.months[day.getMonth()]}${year} ${tr.weekdaysLong[(day.getDay() + 6) % 7]}`;
}

/** '2026-11-12' -> '12 Kas' */
export function formatShortDate(dateKey: string): string {
  const day = fromDateKey(dateKey);
  return `${day.getDate()} ${tr.monthsShort[day.getMonth()]}`;
}

/** 15 -> '15 dk', 60 -> '1 sa', 90 -> '1,5 sa', 75 -> '1 sa 15 dk' */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} ${tr.minutesShort}`;
  if (rest === 0) return `${hours} ${tr.hoursShort}`;
  if (rest === 30) return `${hours},5 ${tr.hoursShort}`;
  return `${hours} ${tr.hoursShort} ${rest} ${tr.minutesShort}`;
}
