import { ValidationError, type Settings } from './types';

/** Geçersiz ayarı ValidationError ile reddeder. */
export function validateSettings(s: Settings): void {
  const inDay = (m: unknown) => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m <= 1440;
  if (!inDay(s.workStartMinutes) || !inDay(s.workEndMinutes) || s.workEndMinutes <= s.workStartMinutes) {
    throw new ValidationError('workHours');
  }
  if (![15, 30, 60].includes(s.slotMinutes)) throw new ValidationError('slotMinutes');
}
