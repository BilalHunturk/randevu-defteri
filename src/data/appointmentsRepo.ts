import type { EntryDraft } from '../domain/entryDraft';
import { digitsOnly, foldText } from '../domain/textFold';
import { clampDuration, clampStart } from '../domain/time';
import { ValidationError, type Appointment, type AppointmentStatus, type Suggestion } from '../domain/types';
import type { SqlDriver, SqlParam } from './driver';

export type AppointmentPatch = Partial<
  Pick<Appointment, 'date' | 'startMinutes' | 'durationMinutes' | 'text' | 'phone' | 'address' | 'price' | 'status'>
>;

export interface AppointmentsRepo {
  create(draft: EntryDraft): Promise<Appointment>;
  update(id: string, patch: AppointmentPatch): Promise<Appointment>;
  /** Kaydı silindi diye işaretler. */
  remove(id: string): Promise<void>;
  /** Silindi işaretini kaldırır ("Geri al" için). */
  restore(id: string): Promise<void>;
  /** Silinmişse null. */
  get(id: string): Promise<Appointment | null>;
  /** Silinmemişler, başlangıca göre. */
  listByDate(date: string): Promise<Appointment[]>;
  /** İptal ve silinmiş hariç; istenen her gün için bir sayı döner. */
  countsByDate(dates: string[]): Promise<Record<string, number>>;
  /** Tarih ve saat azalan. */
  search(query: string, limit?: number): Promise<Appointment[]>;
  /** En yeniden; aynı yazı bir kez. */
  suggest(query: string, limit?: number): Promise<Suggestion[]>;
  /** Silinmişler dahil. */
  exportAll(): Promise<Appointment[]>;
  /** Tek işlemde ekler ya da üstüne yazar. */
  upsertMany(items: Appointment[]): Promise<void>;
}

interface Row {
  id: string;
  date: string;
  start_minutes: number;
  duration_minutes: number;
  text: string;
  phone: string | null;
  address: string | null;
  price: number | null;
  status: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const COLS =
  'id, date, start_minutes, duration_minutes, text, phone, address, price, status, created_at, updated_at, deleted_at';

function fromRow(r: Row): Appointment {
  return {
    id: r.id,
    date: r.date,
    startMinutes: r.start_minutes,
    durationMinutes: r.duration_minutes,
    text: r.text,
    phone: r.phone,
    address: r.address,
    price: r.price,
    status: r.status as AppointmentStatus,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

function blankToNull(s: string | null): string | null {
  return s === null || s.trim() === '' ? null : s.trim();
}

/** Yazıyı kırpar, saat ve süreyi geçerli aralığa çeker; yazı boşsa reddeder. */
function normalize<T extends Pick<Appointment, 'text' | 'startMinutes' | 'durationMinutes' | 'phone' | 'address'>>(a: T): T {
  const text = a.text.trim();
  if (text === '') throw new ValidationError('text');
  const startMinutes = clampStart(a.startMinutes);
  return {
    ...a,
    text,
    startMinutes,
    durationMinutes: clampDuration(startMinutes, a.durationMinutes),
    phone: blankToNull(a.phone),
    address: blankToNull(a.address),
  };
}

function searchTextOf(a: Appointment): string {
  return foldText(`${a.text} ${a.phone ?? ''} ${digitsOnly(a.phone ?? '')} ${a.address ?? ''}`);
}

/** Kullanıcı metnini LIKE içinde düz metin yapar. */
function likePattern(folded: string): string {
  return `%${folded.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

export function createAppointmentsRepo(
  db: SqlDriver,
  deps: { newId: () => string; now: () => Date },
): AppointmentsRepo {
  async function write(a: Appointment): Promise<void> {
    const params: SqlParam[] = [
      a.id,
      a.date,
      a.startMinutes,
      a.durationMinutes,
      a.text,
      a.phone,
      a.address,
      a.price,
      a.status,
      a.createdAt,
      a.updatedAt,
      a.deletedAt,
      searchTextOf(a),
    ];
    await db.run(
      `INSERT OR REPLACE INTO appointments (${COLS}, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params,
    );
  }

  async function get(id: string): Promise<Appointment | null> {
    const rows = await db.all<Row>(`SELECT ${COLS} FROM appointments WHERE id = ? AND deleted_at IS NULL`, [id]);
    return rows[0] ? fromRow(rows[0]) : null;
  }

  return {
    get,

    async create(draft) {
      const stamp = deps.now().toISOString();
      const a: Appointment = normalize({
        id: deps.newId(),
        date: draft.date,
        startMinutes: draft.startMinutes,
        durationMinutes: draft.durationMinutes,
        text: draft.text,
        phone: draft.phone,
        address: draft.address,
        price: draft.price,
        status: 'planned',
        createdAt: stamp,
        updatedAt: stamp,
        deletedAt: null,
      });
      await write(a);
      return a;
    },

    async update(id, patch) {
      const existing = await get(id);
      if (!existing) throw new Error(`appointment not found: ${id}`);
      const next = normalize({ ...existing, ...patch, updatedAt: deps.now().toISOString() });
      await write(next);
      return next;
    },

    async remove(id) {
      const stamp = deps.now().toISOString();
      // updated_at de yazılır ki eski bir yedek silinmiş kaydı geri getirmesin.
      await db.run('UPDATE appointments SET deleted_at = ?, updated_at = ? WHERE id = ?', [stamp, stamp, id]);
    },

    async restore(id) {
      await db.run('UPDATE appointments SET deleted_at = NULL, updated_at = ? WHERE id = ?', [
        deps.now().toISOString(),
        id,
      ]);
    },

    async listByDate(date) {
      const rows = await db.all<Row>(
        `SELECT ${COLS} FROM appointments WHERE date = ? AND deleted_at IS NULL ORDER BY start_minutes, created_at`,
        [date],
      );
      return rows.map(fromRow);
    },

    async countsByDate(dates) {
      const counts: Record<string, number> = {};
      for (const d of dates) counts[d] = 0;
      if (dates.length === 0) return counts;
      const marks = dates.map(() => '?').join(', ');
      const rows = await db.all<{ date: string; n: number }>(
        `SELECT date, COUNT(*) AS n FROM appointments
         WHERE date IN (${marks}) AND deleted_at IS NULL AND status != 'cancelled' GROUP BY date`,
        dates,
      );
      for (const r of rows) counts[r.date] = r.n;
      return counts;
    },

    async search(query, limit = 100) {
      const q = foldText(query);
      if (q === '') return [];
      const rows = await db.all<Row>(
        `SELECT ${COLS} FROM appointments
         WHERE deleted_at IS NULL AND search_text LIKE ? ESCAPE '\\'
         ORDER BY date DESC, start_minutes DESC LIMIT ?`,
        [likePattern(q), limit],
      );
      return rows.map(fromRow);
    },

    async suggest(query, limit = 5) {
      const q = foldText(query);
      if (q.length < 2) return [];
      const rows = await db.all<Row>(
        `SELECT ${COLS} FROM appointments
         WHERE deleted_at IS NULL AND search_text LIKE ? ESCAPE '\\'
         ORDER BY created_at DESC LIMIT 50`,
        [likePattern(q)],
      );
      const seen = new Set<string>();
      const out: Suggestion[] = [];
      for (const r of rows) {
        const key = foldText(r.text);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ text: r.text, phone: r.phone, address: r.address, durationMinutes: r.duration_minutes });
        if (out.length === limit) break;
      }
      return out;
    },

    async exportAll() {
      const rows = await db.all<Row>(`SELECT ${COLS} FROM appointments ORDER BY date, start_minutes, created_at`);
      return rows.map(fromRow);
    },

    async upsertMany(items) {
      await db.transaction(async () => {
        for (const item of items) await write(item);
      });
    },
  };
}
