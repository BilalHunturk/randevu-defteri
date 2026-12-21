import { addMonths, daysInMonth, monthOf } from './calendar';
import type { MonthAction } from './types';

/**
 * Hafta şeridinin başlığındaki düğme: seçili ayda taslak varsa "Ayı onayla"; yoksa ayın son
 * 7 gününde ve en az bir aylık firma varsa "gelecek ayı hazırla".
 */
export function monthAction(input: {
  today: string;
  selected: string;
  hasMonthlyFirm: boolean;
  draftsInSelectedMonth: number;
}): MonthAction {
  if (input.draftsInSelectedMonth > 0) return { kind: 'confirm', month: monthOf(input.selected) };
  const month = monthOf(input.today);
  const day = Number(input.today.slice(8, 10));
  if (input.hasMonthlyFirm && day > daysInMonth(month) - 7) return { kind: 'prepare', month: addMonths(month, 1) };
  return null;
}
