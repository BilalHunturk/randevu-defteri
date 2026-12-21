import { firm } from '../../test/factories';
import { planImport, rowsToFirms, type ImportedFirm } from './importRows';

const deps = { newId: () => 'new-1', now: () => new Date('2026-12-21T09:00:00.000Z') };
const imported = (over: Partial<ImportedFirm> = {}): ImportedFirm => ({
  name: 'Firma A',
  phone: null,
  address: null,
  note: null,
  monthly: true,
  lastVisitHint: null,
  ...over,
});

test('başlıklar Türkçe ve büyük harf farkıyla tanınır', () => {
  const out = rowsToFirms([{ FİRMA: 'Firma A', 'Son Ziyaret': '05.12.2026', Aylık: 'hayır', 'GSM ': '0555', Fazla: 'x' }]);
  expect(out).toEqual({ firms: [imported({ phone: '0555', monthly: false, lastVisitHint: '2026-12-05' })], bad: [] });
});

test('son_ziyaret ve her_ay alt çizgiyle; ISO tarih, tek haneli gün, boş aylık açık', () => {
  const out = rowsToFirms([
    { ad: 'Firma A', son_ziyaret: '2026-12-05', her_ay: '' },
    { ad: 'Firma B', 'son gidiş': '5.1.2027', her_ay: 'E' },
  ]);
  expect(out.firms.map((f) => [f.lastVisitHint, f.monthly])).toEqual([
    ['2026-12-05', true],
    ['2027-01-05', true],
  ]);
});

test('adsız ve tarihi bozuk satır, satır numarasıyla bad listesine', () => {
  const out = rowsToFirms([{ ad: 'Firma A' }, { ad: '  ' }, { ad: 'Firma B', son_ziyaret: '31.02.2026' }, { ad: 'Firma C', aylık: 'belki' }]);
  expect(out.firms.map((f) => f.name)).toEqual(['Firma A']);
  expect(out.bad).toEqual([
    { line: 2, reason: 'noName' },
    { line: 3, reason: 'badDate' },
    { line: 4, reason: 'badMonthly' },
  ]);
});

test('aynı dosyada aynı ad: ilk satır kalır, sonraki boş alanları doldurur', () => {
  const out = rowsToFirms([
    { ad: 'Firma A', telefon: '0555' },
    { ad: 'FİRMA A', telefon: '0666', adres: 'Atakum' },
  ]);
  expect(out.firms).toEqual([imported({ phone: '0555', address: 'Atakum' })]);
});

test('büyük-küçük ve Türkçe harf farkıyla aynı firma güncellenir, yeni açılmaz', () => {
  const plan = planImport([firm({ name: 'İLAÇ A.Ş.' })], [imported({ name: 'ilaç a.ş.', phone: '0555' })], deps);
  expect(plan.toInsert).toHaveLength(0);
  expect(plan.toUpdate).toHaveLength(1);
  expect(plan.toUpdate[0].after).toMatchObject({ id: 'f1', name: 'İLAÇ A.Ş.', phone: '0555', updatedAt: '2026-12-21T09:00:00.000Z' });
});

test('dolu alanın üstüne yazılmaz, boş alan dolar, ipucu yenisi olur, aylık değişmez', () => {
  const existing = firm({ phone: '0555', address: null, monthly: false, lastVisitHint: '2026-11-01' });
  const plan = planImport([existing], [imported({ phone: '0666', address: 'Atakum', monthly: true, lastVisitHint: '2026-12-05' })], deps);
  expect(plan.toUpdate[0].after).toMatchObject({ phone: '0555', address: 'Atakum', monthly: false, lastVisitHint: '2026-12-05' });
  expect(plan.toUpdate[0].before).toBe(existing);
  const older = planImport([existing], [imported({ lastVisitHint: '2026-10-01' })], deps);
  expect(older.unchanged).toBe(1);
});

test('hiçbir şey değişmiyorsa unchanged sayılır; yeni firma toInsert ile gelir; silinmiş firma eşleşmez', () => {
  const plan = planImport(
    [firm({ phone: '0555' }), firm({ id: 'f2', name: 'Firma B', deletedAt: '2026-12-01T09:00:00.000Z' })],
    [imported({ phone: '0555' }), imported({ name: 'Firma B', note: 'kapı arkada' })],
    deps,
  );
  expect(plan.unchanged).toBe(1);
  expect(plan.toInsert).toEqual([
    {
      id: 'new-1',
      name: 'Firma B',
      phone: null,
      address: null,
      note: 'kapı arkada',
      monthly: true,
      lastVisitHint: null,
      waitingSince: null,
      createdAt: '2026-12-21T09:00:00.000Z',
      updatedAt: '2026-12-21T09:00:00.000Z',
      deletedAt: null,
    },
  ]);
});
