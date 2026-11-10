// Harf eşlemesi elle yapılır: telefonun JS motorunda toLocaleLowerCase('tr')
// desteği garanti değildir ve 'İ'.toLowerCase() birleşik noktalı 'i̇' üretir.
const FOLD: Record<string, string> = {
  İ: 'i',
  I: 'i',
  ı: 'i',
  Ş: 's',
  ş: 's',
  Ğ: 'g',
  ğ: 'g',
  Ü: 'u',
  ü: 'u',
  Ö: 'o',
  ö: 'o',
  Ç: 'c',
  ç: 'c',
};

/** Küçük harf, Türkçe harfler sade, boşluklar tek; arama ve eşleştirme için. */
export function foldText(s: string): string {
  let out = '';
  for (const ch of s) out += FOLD[ch] ?? ch;
  return out.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function digitsOnly(s: string): string {
  return s.replace(/\D/g, '');
}
