/**
 * Türkçe yazımı okur: '1.500' -> 1500, '1500,50' -> 1500.5.
 * Okunamayan ya da negatif değer null döner.
 */
export function parsePrice(input: string): number | null {
  let s = input.replace(/\s|TL|₺/gi, '');
  if (s === '') return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** 1500 -> '1.500 TL', 1500.5 -> '1.500,50 TL'. Intl kullanmaz. */
export function formatPrice(n: number): string {
  const cents = Math.round(n * 100);
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const frac = cents % 100;
  return frac === 0 ? `${whole} TL` : `${whole},${frac < 10 ? '0' : ''}${frac} TL`;
}
