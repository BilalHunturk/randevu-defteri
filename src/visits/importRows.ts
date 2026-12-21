import { foldText } from '@/domain/textFold';

import type { Firm } from './types';

export interface ImportedFirm {
  name: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  monthly: boolean;
  lastVisitHint: string | null;
}

export interface BadRow {
  /** Veri satırının 1'den başlayan sırası (başlık sayılmaz). */
  line: number;
  reason: 'noName' | 'badDate' | 'badMonthly';
}

export interface ImportPlan {
  toInsert: Firm[];
  toUpdate: { before: Firm; after: Firm }[];
  unchanged: number;
}

type Field = keyof ImportedFirm;

/** Başlıklar foldText ile, alt çizgi boşluk sayılarak eşlenir. */
const HEADERS: Record<string, Field> = {
  ad: 'name',
  firma: 'name',
  unvan: 'name',
  isim: 'name',
  telefon: 'phone',
  tel: 'phone',
  gsm: 'phone',
  adres: 'address',
  not: 'note',
  aciklama: 'note',
  'son ziyaret': 'lastVisitHint',
  'son gidis': 'lastVisitHint',
  'her ay': 'monthly',
  aylik: 'monthly',
};

const YES = new Set(['evet', 'e', '1', 'true']);
const NO = new Set(['hayir', 'h', '0', 'false']);

function headerField(header: string): Field | null {
  return HEADERS[foldText(header.replace(/_/g, ' '))] ?? null;
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 'YYYY-AA-GG' ya da 'G.A.YYYY' / 'GG.AA.YYYY' → 'YYYY-AA-GG'; geçersizse null. */
function parseDate(s: string): string | null {
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else {
    match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
    if (!match) return null;
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const date = new Date(y, m - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function orNull(s: string): string | null {
  return s === '' ? null : s;
}

/** Dosya satırlarını firma kayıtlarına çevirir; okunamayan satırlar numarasıyla bad listesine. */
export function rowsToFirms(rows: Record<string, unknown>[]): { firms: ImportedFirm[]; bad: BadRow[] } {
  const firms: ImportedFirm[] = [];
  const byName = new Map<string, ImportedFirm>();
  const bad: BadRow[] = [];

  rows.forEach((row, index) => {
    const line = index + 1;
    const cells: Partial<Record<Field, string>> = {};
    for (const [header, value] of Object.entries(row)) {
      const field = headerField(header);
      // Aynı alana iki sütun düşerse ilk dolu olan kalır.
      if (field && !cells[field]) cells[field] = cellText(value);
    }

    const name = cells.name ?? '';
    if (name === '') return void bad.push({ line, reason: 'noName' });

    let lastVisitHint: string | null = null;
    if (cells.lastVisitHint) {
      lastVisitHint = parseDate(cells.lastVisitHint);
      if (lastVisitHint === null) return void bad.push({ line, reason: 'badDate' });
    }

    let monthly = true;
    const monthlyText = foldText(cells.monthly ?? '');
    if (monthlyText !== '') {
      if (YES.has(monthlyText)) monthly = true;
      else if (NO.has(monthlyText)) monthly = false;
      else return void bad.push({ line, reason: 'badMonthly' });
    }

    const firm: ImportedFirm = {
      name,
      phone: orNull(cells.phone ?? ''),
      address: orNull(cells.address ?? ''),
      note: orNull(cells.note ?? ''),
      monthly,
      lastVisitHint,
    };
    const key = foldText(name);
    const first = byName.get(key);
    if (!first) {
      byName.set(key, firm);
      firms.push(firm);
      return;
    }
    first.phone ??= firm.phone;
    first.address ??= firm.address;
    first.note ??= firm.note;
    first.lastVisitHint ??= firm.lastVisitHint;
  });

  return { firms, bad };
}

function newer(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a > b ? a : b;
}

/**
 * Dosyadaki firmaları mevcutlarla birleştirir: aynı ad (foldText) eşleşir; dolu alanın üstüne
 * yazılmaz, yalnızca boş alan dolar; ipucu yenisi olur; "Her ay" mevcut firmada değişmez.
 */
export function planImport(
  existing: Firm[],
  incoming: ImportedFirm[],
  deps: { newId: () => string; now: () => Date },
): ImportPlan {
  const stamp = deps.now().toISOString();
  const byName = new Map(existing.filter((f) => f.deletedAt === null).map((f) => [foldText(f.name), f]));
  const plan: ImportPlan = { toInsert: [], toUpdate: [], unchanged: 0 };

  for (const item of incoming) {
    const before = byName.get(foldText(item.name));
    if (!before) {
      const created: Firm = {
        id: deps.newId(),
        ...item,
        waitingSince: null,
        createdAt: stamp,
        updatedAt: stamp,
        deletedAt: null,
      };
      plan.toInsert.push(created);
      byName.set(foldText(item.name), created);
      continue;
    }
    const after: Firm = {
      ...before,
      phone: before.phone ?? item.phone,
      address: before.address ?? item.address,
      note: before.note ?? item.note,
      lastVisitHint: newer(before.lastVisitHint, item.lastVisitHint),
    };
    const changed =
      after.phone !== before.phone ||
      after.address !== before.address ||
      after.note !== before.note ||
      after.lastVisitHint !== before.lastVisitHint;
    if (changed) plan.toUpdate.push({ before, after: { ...after, updatedAt: stamp } });
    else plan.unchanged += 1;
  }
  return plan;
}
