import type { Firm } from '../visits/types';
import { validateSettings } from './settingsRules';
import { DEFAULT_SETTINGS, type Appointment, type AppointmentStatus, type Settings } from './types';

/** 1. sürüm yedekler de okunur; okunan dosya her zaman 2. sürüm biçimindedir. */
export interface BackupFile {
  format: 'randevu-defteri';
  version: 2;
  exportedAt: string;
  settings: Settings;
  appointments: Appointment[];
  firms: Firm[];
}

/** Dosya bir Randevu Defteri yedeği değil ya da bozuk. */
export class BackupError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'BackupError';
  }
}

export function serializeBackup(appointments: Appointment[], firms: Firm[], settings: Settings, now: Date): string {
  const file: BackupFile = {
    format: 'randevu-defteri',
    version: 2,
    exportedAt: now.toISOString(),
    settings,
    appointments,
    firms,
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

function isDay(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function parseAppointment(v: unknown, index: number, version: 1 | 2): Appointment {
  const bad = (field: string) => new BackupError(`appointments[${index}].${field}`);
  if (!isRecord(v)) throw bad('');
  if (typeof v.id !== 'string' || v.id === '') throw bad('id');
  if (!isDay(v.date)) throw bad('date');
  // Saatsiz kayıtta ikisi birlikte null; 1. sürümde saatsiz kayıt yoktur.
  const untimed = version === 2 && v.startMinutes === null && v.durationMinutes === null;
  if (!untimed) {
    if (!isInt(v.startMinutes) || v.startMinutes < 0 || v.startMinutes > 1435) throw bad('startMinutes');
    if (!isInt(v.durationMinutes) || v.durationMinutes < 1 || v.startMinutes + v.durationMinutes > 1440) {
      throw bad('durationMinutes');
    }
  }
  const firmId = version === 1 ? null : v.firmId;
  const isDraft = version === 1 ? false : v.isDraft;
  if (firmId !== null && (typeof firmId !== 'string' || firmId === '')) throw bad('firmId');
  if (typeof isDraft !== 'boolean') throw bad('isDraft');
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
    startMinutes: v.startMinutes as number | null,
    durationMinutes: v.durationMinutes as number | null,
    text: v.text,
    phone: v.phone,
    address: v.address,
    price: v.price,
    status: v.status as AppointmentStatus,
    firmId,
    isDraft,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    deletedAt: v.deletedAt,
  };
}

function parseFirm(v: unknown, index: number): Firm {
  const bad = (field: string) => new BackupError(`firms[${index}].${field}`);
  if (!isRecord(v)) throw bad('');
  if (typeof v.id !== 'string' || v.id === '') throw bad('id');
  if (typeof v.name !== 'string' || v.name.trim() === '') throw bad('name');
  if (!isTextOrNull(v.phone)) throw bad('phone');
  if (!isTextOrNull(v.address)) throw bad('address');
  if (!isTextOrNull(v.note)) throw bad('note');
  if (typeof v.monthly !== 'boolean') throw bad('monthly');
  if (v.lastVisitHint !== null && !isDay(v.lastVisitHint)) throw bad('lastVisitHint');
  if (v.waitingSince !== null && !isDay(v.waitingSince)) throw bad('waitingSince');
  if (!isStamp(v.createdAt)) throw bad('createdAt');
  if (!isStamp(v.updatedAt)) throw bad('updatedAt');
  if (v.deletedAt !== null && !isStamp(v.deletedAt)) throw bad('deletedAt');
  return {
    id: v.id,
    name: v.name,
    phone: v.phone,
    address: v.address,
    note: v.note,
    monthly: v.monthly,
    lastVisitHint: v.lastVisitHint,
    waitingSince: v.waitingSince,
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
    // 1. sürüm yedekte yoktur.
    offDays: v.offDays === undefined ? [...DEFAULT_SETTINGS.offDays] : v.offDays,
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
  const version = raw.version;
  if (version !== 1 && version !== 2) throw new BackupError('version');
  if (!isStamp(raw.exportedAt)) throw new BackupError('exportedAt');
  if (!Array.isArray(raw.appointments)) throw new BackupError('appointments');
  if (version === 2 && !Array.isArray(raw.firms)) throw new BackupError('firms');
  return {
    format: 'randevu-defteri',
    version: 2,
    exportedAt: raw.exportedAt,
    settings: parseSettings(raw.settings),
    appointments: raw.appointments.map((a, i) => parseAppointment(a, i, version)),
    firms: version === 2 ? (raw.firms as unknown[]).map(parseFirm) : [],
  };
}

export interface RestorePlan<T> {
  toInsert: T[];
  toUpdate: T[];
  unchanged: number;
}

/**
 * Yedeği telefondaki veriyle birleştirir: olmayan kayıt eklenir, yedekteki
 * daha yeniyse güncellenir. Telefonda olup yedekte olmayana dokunulmaz.
 */
export function planRestore<T extends { id: string; updatedAt: string }>(existing: T[], incoming: T[]): RestorePlan<T> {
  const byId = new Map(existing.map((a) => [a.id, a]));
  const plan: RestorePlan<T> = { toInsert: [], toUpdate: [], unchanged: 0 };
  for (const item of incoming) {
    const local = byId.get(item.id);
    if (!local) plan.toInsert.push(item);
    else if (Date.parse(item.updatedAt) > Date.parse(local.updatedAt)) plan.toUpdate.push(item);
    else plan.unchanged += 1;
  }
  return plan;
}
