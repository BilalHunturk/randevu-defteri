import type { Appointment } from '@/domain/types';
import { foldText } from '@/domain/textFold';

import { firstDayOf, monthOf } from './calendar';
import { lastVisitByFirm } from './lastVisit';
import type { Firm, WaitingItem } from './types';

/**
 * Bekleyenler: elle beklemeye alınanlar ve zamanı geçmiş aylık firmalar (son gidişi bu aydan
 * önce, bugün ya da sonrası için planlanmış kaydı yok). Hiç gidilmemiş olan önce, sonra en eski
 * son gidiş.
 */
export function waitingList(input: { today: string; firms: Firm[]; visits: Appointment[] }): WaitingItem[] {
  const { today, firms, visits } = input;
  const monthStart = firstDayOf(monthOf(today));
  const last = lastVisitByFirm(firms, visits);
  const planned = new Set(
    visits
      .filter((v) => v.firmId !== null && v.deletedAt === null && v.status === 'planned' && v.date >= today)
      .map((v) => v.firmId),
  );

  const out: WaitingItem[] = [];
  for (const f of firms) {
    if (f.deletedAt !== null) continue;
    const lastVisit = last.get(f.id) ?? null;
    if (f.waitingSince !== null) {
      out.push({ firm: f, lastVisit, reason: 'manual' });
    } else if (f.monthly && lastVisit !== null && lastVisit < monthStart && !planned.has(f.id)) {
      out.push({ firm: f, lastVisit, reason: 'monthly' });
    }
  }
  return out.sort((a, b) => {
    if (a.lastVisit !== b.lastVisit) {
      if (a.lastVisit === null) return -1;
      if (b.lastVisit === null) return 1;
      return a.lastVisit.localeCompare(b.lastVisit);
    }
    return foldText(a.firm.name).localeCompare(foldText(b.firm.name));
  });
}
