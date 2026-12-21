import { randomUUID } from 'expo-crypto';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { createAppointmentsRepo, type AppointmentPatch, type AppointmentsRepo } from '@/data/appointmentsRepo';
import type { SqlDriver } from '@/data/driver';
import { createFirmsRepo, type FirmDraft, type FirmPatch, type FirmsRepo } from '@/data/firmsRepo';
import { migrate } from '@/data/schema';
import { createSettingsRepo, type SettingsRepo } from '@/data/settingsRepo';
import { planRestore, type BackupFile } from '@/domain/backup';
import type { EntryDraft } from '@/domain/entryDraft';
import type { Appointment, Settings } from '@/domain/types';
import { canAddAsFirm, findFirmByName } from '@/visits/firmMatch';
import { planImport, type ImportedFirm, type ImportPlan } from '@/visits/importRows';
import { lastVisitByFirm } from '@/visits/lastVisit';
import { planMonth } from '@/visits/prepare';
import type { Firm, WaitingItem } from '@/visits/types';
import { waitingList } from '@/visits/waiting';

interface Deps {
  newId: () => string;
  now: () => Date;
}

/** Bir işlemi geri alır. */
export type Undo = () => Promise<void>;

interface Value {
  appointments: AppointmentsRepo;
  settingsRepo: SettingsRepo;
  firms: FirmsRepo;
  settings: Settings;
  setSettings(s: Settings): void;
  /** Her yazmadan sonra artar; okuma hook'ları buna bakarak yeniden sorgular. */
  version: number;
  bump(): void;
  /** Okuyup yazan işlemleri sıraya sokar: biri bitmeden diğeri başlamaz. */
  serial<T>(fn: () => Promise<T>): Promise<T>;
  now(): Date;
  newId(): string;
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
    () => ({
      appointments: createAppointmentsRepo(driver, deps),
      settingsRepo: createSettingsRepo(driver),
      firms: createFirmsRepo(driver, deps),
    }),
    [driver, deps],
  );
  const [settings, setSettings] = useState<Settings | null>(null);
  const [version, setVersion] = useState(0);
  const tail = useRef<Promise<unknown>>(Promise.resolve());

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
        serial<T>(fn: () => Promise<T>): Promise<T> {
          const result = tail.current.then(fn);
          // Başarısız bir işlem sıradakileri engellemesin.
          tail.current = result.catch(() => {});
          return result;
        },
        now: deps.now,
        newId: deps.newId,
      },
    [repos, settings, version, deps],
  );

  if (!value) return null;
  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

function useValue(): Value {
  const value = useContext(Ctx);
  if (!value) throw new Error('AppDataProvider eksik');
  return value;
}

export function useRepos(): { appointments: AppointmentsRepo; settings: SettingsRepo; firms: FirmsRepo } {
  const { appointments, settingsRepo, firms } = useValue();
  return useMemo(() => ({ appointments, settings: settingsRepo, firms }), [appointments, settingsRepo, firms]);
}

export function useSettings(): Settings {
  return useValue().settings;
}

/** Her yazmadan sonra değişen sayı; kendi sorgusunu yenilemek isteyen ekranlar için. */
export function useDataVersion(): number {
  return useValue().version;
}

/**
 * Her yazmadan sonra yenilenen sorgu. `key` değişince eski sonuç bir an bile gösterilmez,
 * yenisi gelene kadar `initial` döner.
 */
function useQuery<T>(key: string, initial: T, load: (v: Value) => Promise<T>): T {
  const value = useValue();
  const { version } = value;
  const [loaded, setLoaded] = useState<{ key: string; data: T } | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let alive = true;
    loadRef.current(value).then((data) => {
      if (alive) setLoaded({ key, data });
    });
    return () => {
      alive = false;
    };
    // value her yazmada değişir; sorgu yalnızca anahtar ya da sürüm değişince yenilenir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, value.appointments, value.firms]);
  return loaded && loaded.key === key ? loaded.data : initial;
}

const EMPTY: Appointment[] = [];
const NO_FIRMS: Firm[] = [];
const NO_WAITING: WaitingItem[] = [];
const NO_LAST: Record<string, string | null> = {};

/** O günün silinmemiş randevuları; her yazmadan sonra yenilenir. */
export function useDayAppointments(date: string): Appointment[] {
  return useQuery(date, EMPTY, (v) => v.appointments.listByDate(date));
}

/** Verilen günlerin (iptal ve silinmiş hariç) randevu sayıları. */
export function useWeekCounts(dates: string[]): Record<string, number> {
  const key = dates.join(',');
  const counts = useQuery(key, null as Record<string, number> | null, (v) =>
    v.appointments.countsByDate(key === '' ? [] : key.split(',')),
  );
  return counts ?? {};
}

/** useWeekCounts gibi, yalnızca taslaklar. */
export function useWeekDraftCounts(dates: string[]): Record<string, number> {
  const key = dates.join(',');
  const counts = useQuery(`drafts:${key}`, null as Record<string, number> | null, (v) =>
    v.appointments.draftCountsByDate(key === '' ? [] : key.split(',')),
  );
  return counts ?? {};
}

/** 'YYYY-MM' ayındaki taslak sayısı. */
export function useDraftCount(month: string): number {
  return useQuery(`draft-month:${month}`, 0, async (v) => (await v.appointments.draftIdsInMonth(month)).length);
}

/** Silinmemiş firmalar, ada göre. */
export function useFirms(): Firm[] {
  return useQuery('firms', NO_FIRMS, (v) => v.firms.list());
}

/** Bekleyenler listesi (elle eklenenler ve zamanı geçmiş aylık firmalar). */
export function useWaiting(today: string): WaitingItem[] {
  return useQuery(`waiting:${today}`, NO_WAITING, async (v) =>
    waitingList({ today, firms: await v.firms.list(), visits: await v.appointments.listWithFirm() }),
  );
}

/** Her firmanın son gidişi (yapılmış kayıt ya da dosyadan gelen ipucu); hiç yoksa null. */
export function useLastVisits(): Record<string, string | null> {
  return useQuery('last-visits', NO_LAST, async (v) =>
    Object.fromEntries(lastVisitByFirm(await v.firms.list(), await v.appointments.listWithFirm())),
  );
}

/** Firmanın son 12 kaydı, en yeni önce. */
export function useFirmVisits(firmId: string): Appointment[] {
  return useQuery(`firm-visits:${firmId}`, EMPTY, (v) => v.appointments.listByFirm(firmId, 12));
}

export function useMutations() {
  const { appointments, settingsRepo, firms, setSettings, bump, serial, now, newId } = useValue();
  return useMemo(() => {
    const stamp = () => now().toISOString();
    /** Yazar, ekranları yeniler; dönen geri alma da yazınca yeniler. */
    const done = <T,>(result: T): T => {
      bump();
      return result;
    };
    const undoable = (fn: () => Promise<void>): Undo => async () => {
      await fn();
      bump();
    };

    return {
      async create(d: EntryDraft): Promise<Appointment> {
        return done(await appointments.create(d));
      },
      /**
       * Girişten kayıt: "Firmalara ekle" seçiliyse önce firma açılır; firmasız taslak aynı adlı
       * bir firmaya kendiliğinden bağlanır.
       */
      async createEntry(d: EntryDraft, opts: { addAsFirm: boolean }): Promise<Appointment> {
        let firmId = d.firmId;
        if (firmId === null) {
          const list = await firms.list();
          if (opts.addAsFirm && canAddAsFirm(d.text, null, list)) {
            const f = await firms.create({ name: d.text, phone: d.phone, address: d.address, note: null, monthly: true });
            firmId = f.id;
          } else {
            firmId = findFirmByName(list, d.text)?.id ?? null;
          }
        }
        return done(await appointments.create({ ...d, firmId }));
      },
      async update(id: string, patch: AppointmentPatch): Promise<Appointment> {
        return done(await appointments.update(id, patch));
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
        const firmPlan = planRestore(await firms.exportAll(), file.firms);
        await firms.upsertMany([...firmPlan.toInsert, ...firmPlan.toUpdate]);
        await appointments.upsertMany([...plan.toInsert, ...plan.toUpdate]);
        await settingsRepo.save(file.settings);
        setSettings(file.settings);
        bump();
      },

      async createFirm(d: FirmDraft): Promise<Firm> {
        return done(await firms.create(d));
      },
      async updateFirm(id: string, patch: FirmPatch): Promise<Firm> {
        return done(await firms.update(id, patch));
      },
      /** Yalnızca firmayı siler; kayıtları yerinde kalır. */
      async removeFirm(id: string): Promise<Undo> {
        await firms.remove(id);
        return done(undoable(() => firms.restore(id)));
      },
      /** Dosyadan okunan firmaları mevcutlarla karşılaştırır; henüz hiçbir şey yazmaz. */
      async planFirmImport(incoming: ImportedFirm[]): Promise<ImportPlan> {
        return planImport(await firms.exportAll(), incoming, { newId, now });
      },
      /** Dosyadan alınan firmaları yazar; geri alma eklenenleri siler, güncellenenleri eski haline getirir. */
      async importFirms(plan: ImportPlan): Promise<Undo> {
        await firms.upsertMany([...plan.toInsert, ...plan.toUpdate.map((u) => u.after)]);
        return done(
          undoable(async () => {
            const at = stamp();
            await firms.upsertMany([
              ...plan.toInsert.map((f) => ({ ...f, deletedAt: at, updatedAt: at })),
              ...plan.toUpdate.map((u) => ({ ...u.before, updatedAt: at })),
            ]);
          }),
        );
      },

      /** "Gelecek ayı hazırla": veriler sırayla ve taze okunur ki art arda basış kopya üretmesin. */
      async prepareMonth(month: string): Promise<{ count: number; undo: Undo }> {
        const made = await serial(async () => {
          const settings = await settingsRepo.get();
          const planned = planMonth({
            month,
            firms: await firms.list(),
            visits: await appointments.listWithFirm(),
            offDays: settings.offDays,
          });
          return appointments.createMany(
            planned.map((p) => ({
              date: p.date,
              startMinutes: null,
              durationMinutes: null,
              text: p.text,
              phone: p.phone,
              address: p.address,
              price: null,
              firmId: p.firmId,
            })),
            { isDraft: true },
          );
        });
        const ids = made.map((a) => a.id);
        return done({ count: ids.length, undo: undoable(() => appointments.removeMany(ids)) });
      },
      async confirmMonth(month: string): Promise<{ count: number; undo: Undo }> {
        const ids = await serial(async () => {
          const found = await appointments.draftIdsInMonth(month);
          await appointments.setDraft(found, false);
          return found;
        });
        return done({ count: ids.length, undo: undoable(() => appointments.setDraft(ids, true)) });
      },

      /** Ziyareti siler ve firmayı beklemeye alır. */
      async sendToWaiting(a: Appointment, day: string): Promise<Undo> {
        if (a.firmId === null) throw new Error('firmasız kayıt beklemeye alınamaz');
        const firmId = a.firmId;
        const before = (await firms.get(firmId))?.waitingSince ?? null;
        await appointments.remove(a.id);
        await firms.update(firmId, { waitingSince: day });
        return done(
          undoable(async () => {
            await appointments.restore(a.id);
            await firms.update(firmId, { waitingSince: before });
          }),
        );
      },
      /** Bekleyen firmayı bir güne (saat verilirse o saate) yazar. */
      async dropFirm(firmId: string, date: string, startMinutes: number | null): Promise<Undo> {
        const f = await firms.get(firmId);
        if (!f) throw new Error(`firm not found: ${firmId}`);
        const settings = await settingsRepo.get();
        const made = await appointments.create({
          date,
          startMinutes,
          durationMinutes: startMinutes === null ? null : settings.slotMinutes,
          text: f.name,
          phone: f.phone,
          address: f.address,
          price: null,
          firmId,
        });
        await firms.update(firmId, { waitingSince: null });
        return done(
          undoable(async () => {
            await appointments.remove(made.id);
            await firms.update(firmId, { waitingSince: f.waitingSince });
          }),
        );
      },
    };
  }, [appointments, settingsRepo, firms, setSettings, bump, serial, now, newId]);
}
