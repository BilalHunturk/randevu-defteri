import { ValidationError, type Settings } from './types';

/** Geçersiz ayarı ValidationError ile reddeder. */
export function validateSettings(s: Settings): void {
  const inDay = (m: unknown) => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m <= 1440;
  if (!inDay(s.workStartMinutes) || !inDay(s.workEndMinutes) || s.workEndMinutes <= s.workStartMinutes) {
    throw new ValidationError('workHours');
  }
  if (![15, 30, 60].includes(s.slotMinutes)) throw new ValidationError('slotMinutes');
  const days = s.offDays;
  if (
    !Array.isArray(days) ||
    days.length > 6 ||
    new Set(days).size !== days.length ||
    !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  ) {
    throw new ValidationError('offDays');
  }
}
