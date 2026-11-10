import { DEFAULT_SETTINGS, ValidationError, type Settings } from '../domain/types';
import type { SqlDriver } from './driver';

export interface SettingsRepo {
  /** Kayıt yoksa varsayılanları verir. */
  get(): Promise<Settings>;
  save(s: Settings): Promise<void>;
}

const KEYS = ['workStartMinutes', 'workEndMinutes', 'slotMinutes'] as const;

function validate(s: Settings): void {
  const inDay = (m: number) => Number.isInteger(m) && m >= 0 && m <= 1440;
  if (!inDay(s.workStartMinutes) || !inDay(s.workEndMinutes) || s.workEndMinutes <= s.workStartMinutes) {
    throw new ValidationError('workHours');
  }
  if (![15, 30, 60].includes(s.slotMinutes)) throw new ValidationError('slotMinutes');
}

export function createSettingsRepo(db: SqlDriver): SettingsRepo {
  return {
    async get() {
      const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
      const stored: Record<string, number> = {};
      for (const r of rows) stored[r.key] = Number(r.value);
      return {
        workStartMinutes: stored.workStartMinutes ?? DEFAULT_SETTINGS.workStartMinutes,
        workEndMinutes: stored.workEndMinutes ?? DEFAULT_SETTINGS.workEndMinutes,
        slotMinutes: (stored.slotMinutes ?? DEFAULT_SETTINGS.slotMinutes) as Settings['slotMinutes'],
      };
    },

    async save(s) {
      validate(s);
      await db.transaction(async () => {
        for (const key of KEYS) {
          await db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, String(s[key])]);
        }
      });
    },
  };
}
