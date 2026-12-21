import * as XLSX from 'xlsx';

import { ImportFileError } from './importError';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Tarih biçimli sayı hücrelerinin görünen metnini 'YYYY-AA-GG' yapar. Seri sayı doğrudan
 * çözülür; JS Date'e çevrilmez ki telefonun saat dilimi günü kaydırmasın.
 */
function isoDates(ws: XLSX.WorkSheet): void {
  for (const key of Object.keys(ws)) {
    if (key.startsWith('!')) continue;
    const cell = ws[key] as XLSX.CellObject;
    if (cell.t !== 'n' || typeof cell.v !== 'number' || !cell.z || !XLSX.SSF.is_date(cell.z)) continue;
    const p = XLSX.SSF.parse_date_code(cell.v);
    cell.w = `${p.y}-${pad2(p.m)}-${pad2(p.d)}`;
  }
}

/** Excel dosyasının ilk sayfası; ilk satır başlıktır. Tarih hücreleri 'YYYY-AA-GG' metni olur. */
export function readXlsxRows(bytes: Uint8Array): Record<string, unknown>[] {
  let rows: Record<string, unknown>[];
  try {
    const wb = XLSX.read(bytes, { type: 'array', cellNF: true });
    const first = wb.SheetNames[0];
    if (first === undefined) throw new ImportFileError('empty');
    const ws = wb.Sheets[first];
    isoDates(ws);
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false });
  } catch (e) {
    if (e instanceof ImportFileError) throw e;
    throw new ImportFileError('format');
  }
  if (rows.length === 0) throw new ImportFileError('empty');
  return rows;
}
