import * as XLSX from 'xlsx';

import { ImportFileError, readImportRows } from './fileFormats';
import { readXlsxRows } from './xlsxRows';

function workbookBytes(rows: unknown[][]): Uint8Array {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'S1');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}

test('ilk sayfayı başlıklarla okur, tarih hücresi YYYY-AA-GG olur', () => {
  const bytes = workbookBytes([
    ['Ad', 'Son ziyaret'],
    ['Firma A', new Date(2026, 11, 5)],
  ]);
  expect(readXlsxRows(bytes)).toEqual([{ Ad: 'Firma A', 'Son ziyaret': '2026-12-05' }]);
});

test('readImportRows .xlsx uzantısını Excel olarak okur', () => {
  const bytes = workbookBytes([
    ['Firma', 'Telefon'],
    ['Firma A', '0555'],
  ]);
  expect(readImportRows('liste.XLSX', bytes)).toEqual([{ Firma: 'Firma A', Telefon: '0555' }]);
});

test('bozuk Excel dosyası format hatası verir', () => {
  expect(() => readXlsxRows(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toThrow(ImportFileError);
});
