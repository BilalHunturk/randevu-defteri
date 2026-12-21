import { digitsOnly, foldText } from '../domain/textFold';
import { ValidationError } from '../domain/types';
import type { Firm } from '../visits/types';
import type { SqlDriver, SqlParam } from './driver';

export interface FirmDraft {
  name: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  monthly: boolean;
  lastVisitHint?: string | null;
}

export type FirmPatch = Partial<
  Pick<Firm, 'name' | 'phone' | 'address' | 'note' | 'monthly' | 'lastVisitHint' | 'waitingSince'>
>;

export interface FirmsRepo {
  create(d: FirmDraft): Promise<Firm>;
  update(id: string, patch: FirmPatch): Promise<Firm>;
  /** Firmayı silindi diye işaretler; kayıtları yerinde kalır. */
  remove(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  /** Silinmişse null. */
  get(id: string): Promise<Firm | null>;
  /** Silinmemişler, ada göre. */
  list(): Promise<Firm[]>;
  /** En az 2 harf; ad, telefon ya da adres içinde. */
  suggest(query: string, limit?: number): Promise<Firm[]>;
  /** Silinmişler dahil. */
  exportAll(): Promise<Firm[]>;
  /** Tek işlemde ekler ya da üstüne yazar. */
  upsertMany(items: Firm[]): Promise<void>;
}

interface Row {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  monthly: number;
  last_visit_hint: string | null;
  waiting_since: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const COLS =
  'id, name, phone, address, note, monthly, last_visit_hint, waiting_since, created_at, updated_at, deleted_at';

function fromRow(r: Row): Firm {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    address: r.address,
    note: r.note,
    monthly: r.monthly === 1,
    lastVisitHint: r.last_visit_hint,
    waitingSince: r.waiting_since,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

function blankToNull(s: string | null): string | null {
  return s === null || s.trim() === '' ? null : s.trim();
}

function searchTextOf(f: Firm): string {
  return foldText(`${f.name} ${f.phone ?? ''} ${digitsOnly(f.phone ?? '')} ${f.address ?? ''}`);
}

function likePattern(folded: string): string {
  return `%${folded.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

function byName(a: Firm, b: Firm): number {
  return foldText(a.name).localeCompare(foldText(b.name));
}

export function createFirmsRepo(db: SqlDriver, deps: { newId: () => string; now: () => Date }): FirmsRepo {
  async function write(f: Firm): Promise<void> {
    const params: SqlParam[] = [
      f.id,
      f.name,
      f.phone,
      f.address,
      f.note,
      f.monthly ? 1 : 0,
      f.lastVisitHint,
      f.waitingSince,
      f.createdAt,
      f.updatedAt,
      f.deletedAt,
      searchTextOf(f),
    ];
    await db.run(`INSERT OR REPLACE INTO firms (${COLS}, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, params);
  }

  async function get(id: string): Promise<Firm | null> {
    const rows = await db.all<Row>(`SELECT ${COLS} FROM firms WHERE id = ? AND deleted_at IS NULL`, [id]);
    return rows[0] ? fromRow(rows[0]) : null;
  }

  async function list(): Promise<Firm[]> {
    const rows = await db.all<Row>(`SELECT ${COLS} FROM firms WHERE deleted_at IS NULL`);
    return rows.map(fromRow).sort(byName);
  }

  /** Adı kırpar, boş alanları null yapar; boş ya da başka bir firmayla aynı adı reddeder. */
  async function normalize(f: Firm): Promise<Firm> {
    const name = f.name.trim();
    if (name === '') throw new ValidationError('name');
    const key = foldText(name);
    const clash = (await list()).some((other) => other.id !== f.id && foldText(other.name) === key);
    if (clash) throw new ValidationError('duplicateName');
    return {
      ...f,
      name,
      phone: blankToNull(f.phone),
      address: blankToNull(f.address),
      note: blankToNull(f.note),
    };
  }

  return {
    get,
    list,

    async create(d) {
      const stamp = deps.now().toISOString();
      const f = await normalize({
        id: deps.newId(),
        name: d.name,
        phone: d.phone,
        address: d.address,
        note: d.note,
        monthly: d.monthly,
        lastVisitHint: d.lastVisitHint ?? null,
        waitingSince: null,
        createdAt: stamp,
        updatedAt: stamp,
        deletedAt: null,
      });
      await write(f);
      return f;
    },

    async update(id, patch) {
      const existing = await get(id);
      if (!existing) throw new Error(`firm not found: ${id}`);
      const next = await normalize({ ...existing, ...patch, updatedAt: deps.now().toISOString() });
      await write(next);
      return next;
    },

    async remove(id) {
      const stamp = deps.now().toISOString();
      await db.run('UPDATE firms SET deleted_at = ?, updated_at = ? WHERE id = ?', [stamp, stamp, id]);
    },

    async restore(id) {
      await db.run('UPDATE firms SET deleted_at = NULL, updated_at = ? WHERE id = ?', [deps.now().toISOString(), id]);
    },

    async suggest(query, limit = 5) {
      const q = foldText(query);
      if (q.length < 2) return [];
      const rows = await db.all<Row>(
        `SELECT ${COLS} FROM firms WHERE deleted_at IS NULL AND search_text LIKE ? ESCAPE '\\'`,
        [likePattern(q)],
      );
      // Adı sorguyla başlayanlar önce.
      const starts = (f: Firm) => (foldText(f.name).startsWith(q) ? 0 : 1);
      return rows
        .map(fromRow)
        .sort((a, b) => starts(a) - starts(b) || byName(a, b))
        .slice(0, limit);
    },

    async exportAll() {
      const rows = await db.all<Row>(`SELECT ${COLS} FROM firms ORDER BY created_at, id`);
      return rows.map(fromRow);
    },

    async upsertMany(items) {
      await db.transaction(async () => {
        for (const item of items) await write(item);
      });
    },
  };
}
