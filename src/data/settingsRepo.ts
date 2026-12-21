import { validateSettings } from '../domain/settingsRules';
import { DEFAULT_SETTINGS, type Settings } from '../domain/types';
import type { SqlDriver } from './driver';

export interface SettingsRepo {
  /** Kayıt yoksa varsayılanları verir. */
  get(): Promise<Settings>;
  save(s: Settings): Promise<void>;
}

const KEYS = ['workStartMinutes', 'workEndMinutes', 'slotMinutes'] as const;

/** '5,6' → [5, 6]; '' → []. */
function parseDays(value: string): number[] {
  return value === '' ? [] : value.split(',').map(Number);
}

export function createSettingsRepo(db: SqlDriver): SettingsRepo {
  return {
    async get() {
      const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
      const stored: Record<string, number> = {};
      let offDays = DEFAULT_SETTINGS.offDays;
      for (const r of rows) {
        if (r.key === 'offDays') offDays = parseDays(r.value);
        else stored[r.key] = Number(r.value);
      }
      return {
        workStartMinutes: stored.workStartMinutes ?? DEFAULT_SETTINGS.workStartMinutes,
        workEndMinutes: stored.workEndMinutes ?? DEFAULT_SETTINGS.workEndMinutes,
        slotMinutes: (stored.slotMinutes ?? DEFAULT_SETTINGS.slotMinutes) as Settings['slotMinutes'],
        offDays: [...offDays],
      };
    },

    async save(s) {
      validateSettings(s);
      await db.transaction(async () => {
        for (const key of KEYS) {
          await db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, String(s[key])]);
        }
        await db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['offDays', s.offDays.join(',')]);
      });
    },
  };
}
