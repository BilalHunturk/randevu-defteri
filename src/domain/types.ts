export type AppointmentStatus = 'planned' | 'done' | 'noShow' | 'cancelled';

export interface Appointment {
  /** UUID v4 */
  id: string;
  /** 'YYYY-MM-DD', yerel gün */
  date: string;
  /** 0..1435, 5'in katı; gece yarısından dakika */
  startMinutes: number;
  /** 5..1440, 5'in katı; startMinutes + durationMinutes <= 1440 */
  durationMinutes: number;
  /** kırpılmış, boş olamaz */
  text: string;
  phone: string | null;
  address: string | null;
  price: number | null;
  status: AppointmentStatus;
  /** ISO 8601, UTC */
  createdAt: string;
  /** ISO 8601, UTC */
  updatedAt: string;
  deletedAt: string | null;
}

export interface Settings {
  workStartMinutes: number;
  workEndMinutes: number;
  slotMinutes: 15 | 30 | 60;
}

export const DEFAULT_SETTINGS: Settings = {
  workStartMinutes: 540,
  workEndMinutes: 1140,
  slotMinutes: 30,
};

export interface Suggestion {
  text: string;
  phone: string | null;
  address: string | null;
  durationMinutes: number;
}

export class ValidationError extends Error {
  constructor(public field: string) {
    super(field);
    this.name = 'ValidationError';
  }
}
