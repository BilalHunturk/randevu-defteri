import type { Appointment, Settings } from './types';

const DAY_MINUTES = 1440;

/** Saati olan kayıt: başlangıç ve süre dolu. */
type Timed = Appointment & { startMinutes: number; durationMinutes: number };

function isTimed(a: Appointment): a is Timed {
  return a.startMinutes !== null && a.durationMinutes !== null;
}

/** O günün silinmemiş saatsiz kayıtları, oluşturulma sırasıyla. */
export function untimedOf(appointments: Appointment[]): Appointment[] {
  return appointments
    .filter((a) => a.deletedAt === null && !isTimed(a))
    .sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}

export interface DayRow {
  startMinutes: number;
  /** Bu dilimde başlayanlar (iptaller dahil). */
  starting: Appointment[];
  /** Daha önce başlayıp bu dilimde hâlâ süren, iptal olmayanlar. */
  continuing: Appointment[];
}

/** Verilen saatin düştüğü satırın başlangıcı; sayfanın dışındaysa en yakın uçtaki satır. */
export function rowStartFor(rows: DayRow[], minutes: number): number | null {
  if (rows.length === 0) return null;
  let found = rows[0].startMinutes;
  for (const row of rows) {
    if (row.startMinutes <= minutes) found = row.startMinutes;
  }
  return found;
}

/**
 * Gün sayfasının satırları. Aralık çalışma saatleridir; daha erken başlayan
 * ya da daha geç biten randevu varsa onu kapsayacak kadar uzar.
 */
export function buildDayRows(settings: Settings, appointments: Appointment[]): DayRow[] {
  const slot = settings.slotMinutes;
  // Saatsiz kayıtlar satırlara girmez; sayfanın üstündeki Saatsiz satırında çizilir.
  const visible = appointments.filter((a): a is Timed => a.deletedAt === null && isTimed(a));

  let earliest = settings.workStartMinutes;
  let latest = settings.workEndMinutes;
  for (const a of visible) {
    earliest = Math.min(earliest, a.startMinutes);
    // İptal edilen yalnızca başladığı satırda görünür; sayfayı süresi kadar uzatmaz.
    const end = a.status === 'cancelled' ? a.startMinutes + 1 : a.startMinutes + a.durationMinutes;
    latest = Math.max(latest, end);
  }

  // Satırlar çalışma başlangıcına hizalıdır; erken randevu için geriye doğru uzar.
  const slotsBefore = Math.ceil((settings.workStartMinutes - earliest) / slot);
  const from = Math.max(0, settings.workStartMinutes - slotsBefore * slot);
  const to = Math.min(DAY_MINUTES, latest);

  const rows: DayRow[] = [];
  for (let start = from; start < to; start += slot) {
    const end = start + slot;
    rows.push({
      startMinutes: start,
      starting: visible
        .filter((a) => a.startMinutes >= start && a.startMinutes < end)
        .sort((x, y) => x.startMinutes - y.startMinutes || x.createdAt.localeCompare(y.createdAt)),
      continuing: visible.filter(
        (a) => a.status !== 'cancelled' && a.startMinutes < start && a.startMinutes + a.durationMinutes > start,
      ),
    });
  }
  return rows;
}
