import type { Appointment } from '@/domain/types';

import type { Firm } from './types';

/**
 * Her firmanın son gidişi: o firmaya bağlı, silinmemiş ve "yapıldı" kayıtların en yeni tarihi
 * ile dosyadan gelen ipucunun yenisi. İkisi de yoksa null.
 */
export function lastVisitByFirm(firms: Firm[], visits: Appointment[]): Map<string, string | null> {
  const out = new Map<string, string | null>();
  for (const f of firms) out.set(f.id, f.lastVisitHint);
  for (const v of visits) {
    if (v.firmId === null || v.deletedAt !== null || v.status !== 'done' || !out.has(v.firmId)) continue;
    const current = out.get(v.firmId) ?? null;
    if (current === null || v.date > current) out.set(v.firmId, v.date);
  }
  return out;
}
