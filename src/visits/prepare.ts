import type { Appointment } from '@/domain/types';
import { foldText } from '@/domain/textFold';

import { addMonths, monthOf, nearestWorkDay, sameDayInMonth } from './calendar';
import { lastVisitByFirm } from './lastVisit';
import type { Firm, PlannedVisit } from './types';

/**
 * "Gelecek ayı hazırla": son gidişi bir önceki ayda olan her aylık firma, o ayda kaydı yoksa,
 * ayın aynı gününe (çalışılmayan güne denk gelirse en yakın iş gününe) taslak alır.
 */
export function planMonth(input: {
  month: string;
  firms: Firm[];
  visits: Appointment[];
  offDays: readonly number[];
}): PlannedVisit[] {
  const { month, firms, visits, offDays } = input;
  const previous = addMonths(month, -1);
  const last = lastVisitByFirm(firms, visits);
  const busy = new Set(
    visits.filter((v) => v.firmId !== null && v.deletedAt === null && monthOf(v.date) === month).map((v) => v.firmId),
  );

  const out: PlannedVisit[] = [];
  for (const f of firms) {
    const lastVisit = last.get(f.id) ?? null;
    if (f.deletedAt !== null || !f.monthly || lastVisit === null) continue;
    if (monthOf(lastVisit) !== previous || busy.has(f.id)) continue;
    out.push({
      firmId: f.id,
      date: nearestWorkDay(sameDayInMonth(lastVisit, month), offDays),
      text: f.name,
      phone: f.phone,
      address: f.address,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || foldText(a.text).localeCompare(foldText(b.text)));
}
