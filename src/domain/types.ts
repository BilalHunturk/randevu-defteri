export type AppointmentStatus = 'planned' | 'done' | 'noShow' | 'cancelled';

export interface Appointment {
  /** UUID v4 */
  id: string;
  /** 'YYYY-MM-DD', yerel gün */
  date: string;
  /** 0..1435, 5'in katı; gece yarısından dakika. null: saatsiz kayıt. */
  startMinutes: number | null;
  /** 5..1440, 5'in katı; startMinutes + durationMinutes <= 1440. Saatsiz kayıtta null. */
  durationMinutes: number | null;
  /** kırpılmış, boş olamaz */
  text: string;
  phone: string | null;
  address: string | null;
  price: number | null;
  status: AppointmentStatus;
  /** Bağlı olduğu firma; düz randevuda null. */
  firmId: string | null;
  /** "Gelecek ayı hazırla" ile yazılmış, henüz bakılmamış kayıt. */
  isDraft: boolean;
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
  /** Çalışılmayan günler; 0 = Pazartesi … 6 = Pazar. */
  offDays: number[];
}

export const DEFAULT_SETTINGS: Settings = {
  workStartMinutes: 540,
  workEndMinutes: 1140,
  slotMinutes: 30,
  offDays: [6],
};

export interface Suggestion {
  text: string;
  phone: string | null;
  address: string | null;
  /** Saatsiz kayıttan gelen öneride null: taslağın saati değişmez. */
  durationMinutes: number | null;
  /** Firmadan ya da firmalı bir kayıttan geliyorsa o firma. */
  firmId: string | null;
}

export class ValidationError extends Error {
  constructor(public field: string) {
    super(field);
    this.name = 'ValidationError';
  }
}
