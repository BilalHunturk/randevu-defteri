/** Ekran koordinatında dikdörtgen (measureInWindow ile ölçülür). */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Sürüklenen firmanın bırakılabileceği yerler: hafta şeridinin günleri, Saatsiz satırı ve saat satırları. */
export interface DropZones {
  days: { date: string; rect: Rect }[];
  untimed: Rect | null;
  rows: { startMinutes: number; rect: Rect }[];
}

/** date null: o an açık gün. startMinutes null: saatsiz. */
export interface DropTarget {
  date: string | null;
  startMinutes: number | null;
}

function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
}

/** Parmağın bırakıldığı yerdeki hedef; boş yerse null. */
export function dropTargetAt(zones: DropZones, x: number, y: number): DropTarget | null {
  const day = zones.days.find((d) => inside(d.rect, x, y));
  if (day) return { date: day.date, startMinutes: null };
  if (zones.untimed && inside(zones.untimed, x, y)) return { date: null, startMinutes: null };
  const row = zones.rows.find((r) => inside(r.rect, x, y));
  if (row) return { date: null, startMinutes: row.startMinutes };
  return null;
}

const EDGE = 48;
const MAX_STEP = 16;

/**
 * Sürüklerken sayfanın kendiliğinden kayma miktarı (her harekette, piksel). Parmak sayfanın üst
 * ya da alt kenarına 48 pikselden yakınsa kenara yaklaştıkça hızlanır; sayfanın dışındaysa 0.
 */
export function autoScrollDelta(y: number, page: Rect): number {
  if (y < page.y || y > page.y + page.height) return 0;
  const fromTop = y - page.y;
  const fromBottom = page.y + page.height - y;
  if (fromTop < EDGE) return -Math.ceil(((EDGE - fromTop) / EDGE) * MAX_STEP);
  if (fromBottom < EDGE) return Math.ceil(((EDGE - fromBottom) / EDGE) * MAX_STEP);
  return 0;
}
