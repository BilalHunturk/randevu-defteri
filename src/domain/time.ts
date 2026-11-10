const DAY_MINUTES = 1440;
const STEP = 5;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 990 -> '16:30' */
export function formatMinutes(m: number): string {
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

/** Yerel güne göre 'YYYY-MM-DD'. */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * O günün yerel 12:00'si. Öğlen kullanılır ki yaz saati geçişinde
 * gün eklerken tarih bir gün kaymasın.
 */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(key: string, n: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

/** Pazartesi..Pazar, 7 gün anahtarı. */
export function weekOf(key: string): string[] {
  const sinceMonday = (fromDateKey(key).getDay() + 6) % 7;
  const monday = addDays(key, -sinceMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

function roundToStep(m: number): number {
  return Math.round(m / STEP) * STEP;
}

/** 5'e yuvarlar, 0..1435 arasına sıkıştırır. */
export function clampStart(m: number): number {
  return Math.min(DAY_MINUTES - STEP, Math.max(0, roundToStep(m)));
}

/** 5'e yuvarlar; en az 5, en çok gün sonuna kadar. */
export function clampDuration(start: number, d: number): number {
  return Math.min(DAY_MINUTES - start, Math.max(STEP, roundToStep(d)));
}
