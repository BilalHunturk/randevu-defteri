import type { Appointment } from '../src/domain/types';
import type { Firm } from '../src/visits/types';

/** Tam alanlı test randevusu: 2026-11-10, 16:30, 30 dk, planned. */
export function ap(over: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a',
    date: '2026-11-10',
    startMinutes: 990,
    durationMinutes: 30,
    text: 'İlhan abi',
    phone: null,
    address: null,
    price: null,
    status: 'planned',
    firmId: null,
    isDraft: false,
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
    deletedAt: null,
    ...over,
  };
}

/** Tam alanlı test firması: 'Firma A', aylık. */
export function firm(over: Partial<Firm> = {}): Firm {
  return {
    id: 'f1',
    name: 'Firma A',
    phone: null,
    address: null,
    note: null,
    monthly: true,
    lastVisitHint: null,
    waitingSince: null,
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
    deletedAt: null,
    ...over,
  };
}
