/** Dosya firma listesi olarak okunamadı. */
export class ImportFileError extends Error {
  constructor(public reason: 'encoding' | 'format' | 'empty') {
    super(reason);
    this.name = 'ImportFileError';
  }
}

/**
 * UTF-8 çözer; bozuk bayt '\uFFFD' olur. Telefonun JS motorunda TextDecoder'ın varlığı
 * garanti olmadığı için elle yazıldı.
 */
export function decodeUtf8(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    let need = 0;
    let code = 0;
    if (b < 0x80) {
      out += String.fromCharCode(b);
      i += 1;
      continue;
    } else if (b >= 0xc2 && b <= 0xdf) [need, code] = [1, b & 0x1f];
    else if (b >= 0xe0 && b <= 0xef) [need, code] = [2, b & 0x0f];
    else if (b >= 0xf0 && b <= 0xf4) [need, code] = [3, b & 0x07];
    else {
      out += '\uFFFD';
      i += 1;
      continue;
    }
    let ok = i + need < bytes.length;
    for (let k = 1; ok && k <= need; k++) {
      const c = bytes[i + k];
      if ((c & 0xc0) !== 0x80) ok = false;
      else code = (code << 6) | (c & 0x3f);
    }
    const min = need === 1 ? 0x80 : need === 2 ? 0x800 : 0x10000;
    if (!ok || code < min || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
      out += '\uFFFD';
      i += 1;
      continue;
    }
    out += String.fromCodePoint(code);
    i += need + 1;
  }
  return out;
}

/** CSV satırları; alanlar tırnaklı olabilir, tırnak içinde ayırıcı ve satır sonu bulunabilir. */
function splitCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/** Başlık satırlı CSV; ayırıcı başlıkta ';' ',' den fazlaysa ';'. */
export function parseCsv(text: string): Record<string, string>[] {
  if (text.includes('\uFFFD')) throw new ImportFileError('encoding');
  const clean = text.replace(/^\uFEFF/, '');
  const headerLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const count = (ch: string) => headerLine.split(ch).length - 1;
  const delimiter = count(';') > count(',') ? ';' : ',';
  const [header, ...rows] = splitCsv(clean, delimiter);
  if (!header || rows.length === 0) throw new ImportFileError('empty');
  return rows.map((cells) => {
    const out: Record<string, string> = {};
    header.forEach((h, i) => {
      out[h] = cells[i] ?? '';
    });
    return out;
  });
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Nesnelerden oluşan bir JSON dizisi. */
export function parseJsonRows(text: string): Record<string, unknown>[] {
  if (text.includes('\uFFFD')) throw new ImportFileError('encoding');
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new ImportFileError('format');
  }
  if (!Array.isArray(raw) || !raw.every(isRecord)) throw new ImportFileError('format');
  if (raw.length === 0) throw new ImportFileError('empty');
  return raw;
}

/** Uzantıya göre: .csv/.txt → CSV, .json → JSON, .xlsx → Excel. Bilinmeyen uzantıda içeriğe bakılır. */
export function readImportRows(fileName: string, bytes: Uint8Array): Record<string, unknown>[] {
  const ext = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase() ?? '';
  if (ext === 'xlsx') throw new ImportFileError('format');
  const text = decodeUtf8(bytes);
  if (ext === 'json') return parseJsonRows(text);
  if (ext === 'csv' || ext === 'txt') return parseCsv(text);
  return text.replace(/^\uFEFF/, '').trimStart().startsWith('[') ? parseJsonRows(text) : parseCsv(text);
}
