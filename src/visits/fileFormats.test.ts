import { ImportFileError, parseCsv, parseJsonRows, readImportRows } from './fileFormats';

test('Türkçe Excel CSV: BOM, noktalı virgül, tırnak içinde ; ve satır sonu, CRLF', () => {
  const text = '\uFEFFAd;Telefon;Adres\r\n"Firma A; Şube";0555;"Atakum\r\nSamsun"\r\n';
  expect(parseCsv(text)).toEqual([{ Ad: 'Firma A; Şube', Telefon: '0555', Adres: 'Atakum\r\nSamsun' }]);
});

test('virgüllü CSV ve "" kaçışı; boş satır atlanır', () => {
  const text = 'ad,not\n"Firma ""A""",ilk kat\n\nFirma B,\n';
  expect(parseCsv(text)).toEqual([
    { ad: 'Firma "A"', not: 'ilk kat' },
    { ad: 'Firma B', not: '' },
  ]);
});

test('yalnızca başlık varsa boş dosya hatası', () => {
  expect(() => parseCsv('ad;telefon\r\n')).toThrow(ImportFileError);
});

test('UTF-8 olmayan bayt reddedilir', () => {
  let error: unknown;
  try {
    readImportRows('a.csv', new Uint8Array([0x41, 0x64, 0x0a, 0xdd, 0x0a]));
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(ImportFileError);
  expect((error as ImportFileError).reason).toBe('encoding');
});

test('JSON dizi değilse format hatası', () => {
  expect(() => parseJsonRows('{"ad":"Firma A"}')).toThrow(ImportFileError);
  expect(() => parseJsonRows('[1,2]')).toThrow(ImportFileError);
  expect(parseJsonRows('[{"ad":"Firma A"}]')).toEqual([{ ad: 'Firma A' }]);
});

test('uzantı bilinmiyorsa içerik [ ile başlıyorsa JSON, değilse CSV', () => {
  const bytes = (s: string) => new TextEncoder().encode(s);
  expect(readImportRows('liste', bytes(' [{"ad":"Firma A"}]'))).toEqual([{ ad: 'Firma A' }]);
  expect(readImportRows('liste', bytes('ad\nFirma A\n'))).toEqual([{ ad: 'Firma A' }]);
});

test('UTF-8 Türkçe harfler ve 4 baytlık karakter doğru çözülür', () => {
  const rows = readImportRows('a.csv', new TextEncoder().encode('ad;not\nŞükrü İlaç Ğ;🐜\n'));
  expect(rows).toEqual([{ ad: 'Şükrü İlaç Ğ', not: '🐜' }]);
});
