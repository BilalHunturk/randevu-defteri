import type { AppointmentStatus } from '@/domain/types';

/** Düz randevuda çubukta soldan sağa. Tamamlandı ortaya yakın, Sil en sağda. */
export const REACTIONS = ['noShow', 'done', 'cancelled', 'delete'] as const;
/** Firma kartında: Gelmedi ve İptal yerine erteleme seçenekleri. */
const FIRM_REACTIONS = ['done', 'tomorrow', 'waiting', 'pickDay', 'delete'] as const;
export type Reaction = (typeof REACTIONS)[number] | (typeof FIRM_REACTIONS)[number];
export type StatusReaction = Extract<Reaction, AppointmentStatus>;

export function reactionsFor(isFirmCard: boolean): readonly Reaction[] {
  return isFirmCard ? FIRM_REACTIONS : REACTIONS;
}

export const BAR_HEIGHT = 76;
const SIDE_MARGIN = 16;
/** Parmakla çubuk arasındaki boşluk: ilk basılan yer seçim alanının dışında kalsın. */
const GAP = 48;
/** Çubuğun altı ve üstünde parmağın hâlâ "çubukta" sayıldığı pay. */
const TOLERANCE = 32;

export interface BarGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Çubuğun üst kenarı: parmağın üstünde; yer yoksa altında. Ekran koordinatlarında. */
export function placeBar(fingerY: number, screenHeight: number, topInset: number): number {
  const above = fingerY - GAP - BAR_HEIGHT;
  if (above >= topInset + 8) return above;
  return Math.min(fingerY + GAP, screenHeight - BAR_HEIGHT - 8);
}

export function barGeometry(screenWidth: number, top: number): BarGeometry {
  return { left: SIDE_MARGIN, top, width: screenWidth - SIDE_MARGIN * 2, height: BAR_HEIGHT };
}

/** Parmağın altındaki seçeneğin sırası; çubuğun dışındaysa null. */
export function hoveredIndex(g: BarGeometry, x: number, y: number, count: number = REACTIONS.length): number | null {
  if (y < g.top - TOLERANCE || y > g.top + g.height + TOLERANCE) return null;
  if (x < g.left || x >= g.left + g.width) return null;
  return Math.floor(((x - g.left) / g.width) * count);
}

/**
 * Çubuk açıkken parmak hafta şeridine çıktı mı? Çubuğun payı içindeki parmak
 * seçim yapıyordur; yalnızca payın dışına çıkıp şeridin alt kenarını geçen
 * parmak kartı sürüklemeye başlar. Çubuk parmağın altına açıldığında, kartla
 * şerit arasındaki boşlukta oynayan parmak da tetiklemez.
 */
export function leavesBarTowardStrip(g: BarGeometry, stripBottom: number, x: number, y: number): boolean {
  void x;
  if (y >= g.top - TOLERANCE && y <= g.top + g.height + TOLERANCE) return false;
  return y < stripBottom;
}

/**
 * Firma kartının çubuğu: hafta şeridinin üstüne açılmaz, yoksa şeride
 * sürüklenen parmak çubukta bir seçeneğe denk gelirdi. Şeridin altında yer
 * yoksa parmağın altında açılır.
 */
export function placeFirmBar(fingerY: number, screenHeight: number, topInset: number, stripBottom: number | null): number {
  return placeBar(fingerY, screenHeight, Math.max(topInset, stripBottom ?? 0));
}
