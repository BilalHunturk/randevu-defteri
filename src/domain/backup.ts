import { validateSettings } from './settingsRules';
import type { Appointment, AppointmentStatus, Settings } from './types';

export interface BackupFile {
  format: 'randevu-defteri';
  version: 1;
  exportedAt: string;
  settings: Settings;
  appointments: Appointment[];
}

/** Dosya bir Randevu Defteri yedeği değil ya da bozuk. */
export class BackupError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'BackupError';
  }
}

export function serializeBackup(appointments: Appointment[], settings: Settings, now: Date): string {
  const file: BackupFile = {
    format: 'randevu-defteri',
    version: 1,
    exportedAt: now.toISOString(),
    settings,
    appointments,
  };
  return JSON.stringify(file);
}

const STATUSES: AppointmentStatus[] = ['planned', 'done', 'noShow', 'cancelled'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v);
}

function isStamp(v: unknown): v is string {
  return typeof v === 'string' && !Number.isNaN(Date.parse(v));
}

function isTextOrNull(v: unknown): v is string | null {
  return v === null || typeof v === 'string';
}

function parseAppointment(v: unknown, index: number): Appointment {
  const bad = (field: string) => new BackupError(`appointments[${index}].${field}`);
  if (!isRecord(v)) throw bad('');
  if (typeof v.id !== 'string' || v.id === '') throw bad('id');
  if (typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) throw bad('date');
  if (!isInt(v.startMinutes) || v.startMinutes < 0 || v.startMinutes > 1435) throw bad('startMinutes');
  if (!isInt(v.durationMinutes) || v.durationMinutes < 1 || v.startMinutes + v.durationMinutes > 1440) {
    throw bad('durationMinutes');
  }
  if (typeof v.text !== 'string' || v.text.trim() === '') throw bad('text');
  if (!isTextOrNull(v.phone)) throw bad('phone');
  if (!isTextOrNull(v.address)) throw bad('address');
  if (v.price !== null && (typeof v.price !== 'number' || !Number.isFinite(v.price))) throw bad('price');
  if (!STATUSES.includes(v.status as AppointmentStatus)) throw bad('status');
  if (!isStamp(v.createdAt)) throw bad('createdAt');
  if (!isStamp(v.updatedAt)) throw bad('updatedAt');
  if (v.deletedAt !== null && !isStamp(v.deletedAt)) throw bad('deletedAt');
  return {
    id: v.id,
    date: v.date,
    startMinutes: v.startMinutes,
    durationMinutes: v.durationMinutes,
    text: v.text,
    phone: v.phone,
    address: v.address,
    price: v.price,
    status: v.status as AppointmentStatus,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    deletedAt: v.deletedAt,
  };
}

function parseSettings(v: unknown): Settings {
  if (!isRecord(v)) throw new BackupError('settings');
  const s = {
    workStartMinutes: v.workStartMinutes,
    workEndMinutes: v.workEndMinutes,
    slotMinutes: v.slotMinutes,
  } as Settings;
  try {
    validateSettings(s);
  } catch {
    throw new BackupError('settings');
  }
  return s;
}

/** Tek bir bozuk satır bütün dosyayı reddettirir; yarım yükleme yapılmaz. */
export function parseBackup(json: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError('not json');
  }
  if (!isRecord(raw)) throw new BackupError('not an object');
  if (raw.format !== 'randevu-defteri') throw new BackupError('format');
  if (raw.version !== 1) throw new BackupError('version');
  if (!isStamp(raw.exportedAt)) throw new BackupError('exportedAt');
  if (!Array.isArray(raw.appointments)) throw new BackupError('appointments');
  return {
    format: 'randevu-defteri',
    version: 1,
    exportedAt: raw.exportedAt,
    settings: parseSettings(raw.settings),
    appointments: raw.appointments.map(parseAppointment),
  };
}

export interface RestorePlan {
  toInsert: Appointment[];
  toUpdate: Appointment[];
  unchanged: number;
}

/**
 * Yedeği telefondaki veriyle birleştirir: olmayan kayıt eklenir, yedekteki
 * daha yeniyse güncellenir. Telefonda olup yedekte olmayana dokunulmaz.
 */
export function planRestore(existing: Appointment[], incoming: Appointment[]): RestorePlan {
  const byId = new Map(existing.map((a) => [a.id, a]));
  const plan: RestorePlan = { toInsert: [], toUpdate: [], unchanged: 0 };
  for (const item of incoming) {
    const local = byId.get(item.id);
    if (!local) plan.toInsert.push(item);
    else if (Date.parse(item.updatedAt) > Date.parse(local.updatedAt)) plan.toUpdate.push(item);
    else plan.unchanged += 1;
  }
  return plan;
}
