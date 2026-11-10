import { clampDuration, clampStart, toDateKey } from './time';
import type { Settings, Suggestion } from './types';

/** Henüz kaydedilmemiş randevu. */
export interface EntryDraft {
  date: string;
  startMinutes: number;
  durationMinutes: number;
  text: string;
  phone: string | null;
  address: string | null;
  price: number | null;
}

export const DURATION_PRESETS = [15, 30, 45, 60, 90, 120] as const;

/** Süre, ayarlardaki dilim uzunluğuyla gelir. */
export function newDraft(date: string, startMinutes: number, settings: Settings): EntryDraft {
  const start = clampStart(startMinutes);
  return {
    date,
    startMinutes: start,
    durationMinutes: clampDuration(start, settings.slotMinutes),
    text: '',
    phone: null,
    address: null,
    price: null,
  };
}

/** Başlangıcı kaydırır; süre gün sonuna taşarsa kırpılır. */
export function stepStart(d: EntryDraft, delta: number): EntryDraft {
  const start = clampStart(d.startMinutes + delta);
  return { ...d, startMinutes: start, durationMinutes: clampDuration(start, d.durationMinutes) };
}

export function setDuration(d: EntryDraft, minutes: number): EntryDraft {
  return { ...d, durationMinutes: clampDuration(d.startMinutes, minutes) };
}

export function stepDuration(d: EntryDraft, delta: number): EntryDraft {
  return setDuration(d, d.durationMinutes + delta);
}

/** Önerinin yazısını, telefonunu, adresini ve süresini taslağa alır. */
export function applySuggestion(d: EntryDraft, s: Suggestion): EntryDraft {
  return setDuration({ ...d, text: s.text, phone: s.phone, address: s.address }, s.durationMinutes);
}

export function canSave(d: EntryDraft): boolean {
  return d.text.trim() !== '';
}

/**
 * "Ekle" düğmesinin önerdiği saat: bugünse şu andan sonraki ilk dilim sınırı,
 * başka günse çalışma başlangıcı.
 */
export function defaultStartForAdd(date: string, now: Date, settings: Settings): number {
  if (date !== toDateKey(now)) return settings.workStartMinutes;
  const minutes = now.getHours() * 60 + now.getMinutes();
  return clampStart(Math.ceil(minutes / settings.slotMinutes) * settings.slotMinutes);
}
