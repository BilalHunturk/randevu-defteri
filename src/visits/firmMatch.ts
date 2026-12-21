import { foldText } from '@/domain/textFold';
import type { Suggestion } from '@/domain/types';

import type { Firm } from './types';

/** Adı (Türkçe harf ve büyük-küçük farkı yok sayılarak) aynı olan silinmemiş firma. */
export function findFirmByName(firms: Firm[], name: string): Firm | null {
  const key = foldText(name);
  if (key === '') return null;
  return firms.find((f) => f.deletedAt === null && foldText(f.name) === key) ?? null;
}

/** "Firmalara ekle" yalnızca firmasız taslakta, yazı boş değilken ve aynı adlı firma yokken görünür. */
export function canAddAsFirm(text: string, firmId: string | null, firms: Firm[]): boolean {
  return firmId === null && text.trim() !== '' && findFirmByName(firms, text) === null;
}

const LIMIT = 5;

/** Önce firmalar, sonra geçmiş kayıtlar; aynı yazı bir kez, yazılanın aynısı hiç önerilmez. */
export function mergeSuggestions(firms: Firm[], past: Suggestion[], query: string): Suggestion[] {
  const typed = foldText(query);
  const seen = new Set<string>([typed]);
  const out: Suggestion[] = [];
  const fromFirms = firms.map<Suggestion>((f) => ({
    text: f.name,
    phone: f.phone,
    address: f.address,
    durationMinutes: null,
    firmId: f.id,
  }));
  for (const s of [...fromFirms, ...past]) {
    const key = foldText(s.text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length === LIMIT) break;
  }
  return out;
}
