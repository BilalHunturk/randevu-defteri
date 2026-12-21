import { clampDuration, clampStart, toDateKey } from './time';
import type { Settings, Suggestion } from './types';

/** Henüz kaydedilmemiş randevu. startMinutes ve durationMinutes birlikte null: saatsiz kayıt. */
export interface EntryDraft {
  date: string;
  startMinutes: number | null;
  durationMinutes: number | null;
  text: string;
  phone: string | null;
  address: string | null;
  price: number | null;
  firmId: string | null;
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
    firmId: null,
  };
}

/** Saatsize geçirir ya da ayardaki çalışma başlangıcı ve dilim süresiyle saate döndürür. */
export function setUntimed(d: EntryDraft, untimed: boolean, settings: Settings): EntryDraft {
  if (untimed) return { ...d, startMinutes: null, durationMinutes: null };
  if (d.startMinutes !== null) return d;
  const start = clampStart(settings.workStartMinutes);
  return { ...d, startMinutes: start, durationMinutes: clampDuration(start, settings.slotMinutes) };
}

/** Başlangıcı kaydırır; süre gün sonuna taşarsa kırpılır. Saatsiz taslak değişmez. */
export function stepStart(d: EntryDraft, delta: number): EntryDraft {
  if (d.startMinutes === null) return d;
  const start = clampStart(d.startMinutes + delta);
  return { ...d, startMinutes: start, durationMinutes: clampDuration(start, d.durationMinutes ?? 0) };
}

export function setDuration(d: EntryDraft, minutes: number): EntryDraft {
  if (d.startMinutes === null) return d;
  return { ...d, durationMinutes: clampDuration(d.startMinutes, minutes) };
}

export function stepDuration(d: EntryDraft, delta: number): EntryDraft {
  if (d.durationMinutes === null) return d;
  return setDuration(d, d.durationMinutes + delta);
}

/** Önerinin yazısını, telefonunu, adresini ve süresini taslağa alır. */
export function applySuggestion(d: EntryDraft, s: Suggestion): EntryDraft {
  const next = { ...d, text: s.text, phone: s.phone, address: s.address, firmId: s.firmId };
  return s.durationMinutes === null ? next : setDuration(next, s.durationMinutes);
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
