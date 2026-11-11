import { randomUUID } from 'expo-crypto';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { createAppointmentsRepo, type AppointmentPatch, type AppointmentsRepo } from '@/data/appointmentsRepo';
import type { SqlDriver } from '@/data/driver';
import { migrate } from '@/data/schema';
import { createSettingsRepo, type SettingsRepo } from '@/data/settingsRepo';
import { planRestore, type BackupFile } from '@/domain/backup';
import type { EntryDraft } from '@/domain/entryDraft';
import { DEFAULT_SETTINGS, type Appointment, type Settings } from '@/domain/types';

interface Deps {
  newId: () => string;
  now: () => Date;
}

interface Value {
  appointments: AppointmentsRepo;
  settingsRepo: SettingsRepo;
  settings: Settings;
  setSettings(s: Settings): void;
  /** Her yazmadan sonra artar; okuma hook'ları buna bakarak yeniden sorgular. */
  version: number;
  bump(): void;
}

const Ctx = createContext<Value | null>(null);

const defaultDeps: Deps = { newId: randomUUID, now: () => new Date() };

/** Tabloları kurar, depoları oluşturur ve ekranlara sunar. Hazır olana kadar hiçbir şey çizmez. */
export function AppDataProvider(props: {
  driver: SqlDriver;
  deps?: Deps;
  /** Tablolar kurulamaz ya da ayarlar okunamazsa çağrılır; ekran boş kalmasın diye. */
  onError?: (error: unknown) => void;
  children: ReactNode;
}) {
  const { driver, deps = defaultDeps, onError } = props;
  const repos = useMemo(
    () => ({ appointments: createAppointmentsRepo(driver, deps), settingsRepo: createSettingsRepo(driver) }),
    [driver, deps],
  );
  const [settings, setSettings] = useState<Settings | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    migrate(driver)
      .then(() => repos.settingsRepo.get())
      .then((s) => {
        if (alive) setSettings(s);
      })
      .catch((error: unknown) => {
        if (alive) onError?.(error);
      });
    return () => {
      alive = false;
    };
  }, [driver, repos, onError]);

  const value = useMemo<Value | null>(
    () =>
      settings && {
        ...repos,
        settings,
        setSettings,
        version,
        bump: () => setVersion((v) => v + 1),
      },
    [repos, settings, version],
  );

  if (!value) return null;
  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

function useValue(): Value {
  const value = useContext(Ctx);
  if (!value) throw new Error('AppDataProvider eksik');
  return value;
}

export function useRepos(): { appointments: AppointmentsRepo; settings: SettingsRepo } {
  const { appointments, settingsRepo } = useValue();
  return useMemo(() => ({ appointments, settings: settingsRepo }), [appointments, settingsRepo]);
}

export function useSettings(): Settings {
  return useValue().settings;
}

/** Her yazmadan sonra değişen sayı; kendi sorgusunu yenilemek isteyen ekranlar için. */
export function useDataVersion(): number {
  return useValue().version;
}

/** O günün silinmemiş randevuları; her yazmadan sonra yenilenir. */
export function useDayAppointments(date: string): Appointment[] {
  const { appointments, version } = useValue();
  const [loaded, setLoaded] = useState<{ date: string; list: Appointment[] }>({ date, list: [] });
  useEffect(() => {
    let alive = true;
    appointments.listByDate(date).then((list) => {
      if (alive) setLoaded({ date, list });
    });
    return () => {
      alive = false;
    };
  }, [appointments, date, version]);
  // Gün değişince eski günün listesi bir an bile gösterilmez.
  return loaded.date === date ? loaded.list : EMPTY;
}

const EMPTY: Appointment[] = [];

/** Verilen günlerin (iptal ve silinmiş hariç) randevu sayıları. */
export function useWeekCounts(dates: string[]): Record<string, number> {
  const { appointments, version } = useValue();
  const key = dates.join(',');
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    appointments.countsByDate(key === '' ? [] : key.split(',')).then((c) => {
      if (alive) setCounts(c);
    });
    return () => {
      alive = false;
    };
  }, [appointments, key, version]);
  return counts;
}

export function useMutations() {
  const { appointments, settingsRepo, setSettings, bump } = useValue();
  return useMemo(
    () => ({
      async create(d: EntryDraft): Promise<Appointment> {
        const a = await appointments.create(d);
        bump();
        return a;
      },
      async update(id: string, patch: AppointmentPatch): Promise<Appointment> {
        const a = await appointments.update(id, patch);
        bump();
        return a;
      },
      async remove(id: string): Promise<void> {
        await appointments.remove(id);
        bump();
      },
      /** Silinen randevuyu geri getirir. */
      async undoRemove(id: string): Promise<void> {
        await appointments.restore(id);
        bump();
      },
      async saveSettings(s: Settings): Promise<void> {
        await settingsRepo.save(s);
        setSettings(s);
      },
      /** Yedeği birleştirir: yeni kayıtlar eklenir, daha yeni olanlar güncellenir, ayarlar yedekteki gibi olur. */
      async restore(file: BackupFile): Promise<void> {
        const plan = planRestore(await appointments.exportAll(), file.appointments);
        await appointments.upsertMany([...plan.toInsert, ...plan.toUpdate]);
        await settingsRepo.save(file.settings);
        setSettings(file.settings);
        bump();
      },
    }),
    [appointments, settingsRepo, setSettings, bump],
  );
}
