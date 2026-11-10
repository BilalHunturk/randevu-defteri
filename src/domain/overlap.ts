import type { Appointment } from './types';

export interface TimeSpan {
  id?: string;
  date: string;
  startMinutes: number;
  durationMinutes: number;
}

/**
 * Adayla aynı gün kesişen randevular. Adayın kendisi, iptal edilenler ve
 * silinenler sayılmaz; uç uca değen (biri biterken diğeri başlayan) çakışmaz.
 */
export function findOverlaps(candidate: TimeSpan, others: Appointment[]): Appointment[] {
  const start = candidate.startMinutes;
  const end = start + candidate.durationMinutes;
  return others.filter(
    (o) =>
      o.id !== candidate.id &&
      o.date === candidate.date &&
      o.status !== 'cancelled' &&
      o.deletedAt === null &&
      o.startMinutes < end &&
      start < o.startMinutes + o.durationMinutes,
  );
}
