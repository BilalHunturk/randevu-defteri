import { firm } from '../../test/factories';
import { createTestDriver } from '../../test/sqljsDriver';
import { ValidationError } from '../domain/types';
import { createFirmsRepo, type FirmDraft } from './firmsRepo';
import { migrate } from './schema';

async function setupFirms() {
  const db = await createTestDriver();
  await migrate(db);
  let n = 0;
  let nowMs = Date.parse('2026-12-21T09:00:00.000Z');
  const repo = createFirmsRepo(db, { newId: () => `f-${++n}`, now: () => new Date((nowMs += 1000)) });
  return { db, repo };
}

const d = (over: Partial<FirmDraft> = {}): FirmDraft => ({
  name: 'Firma A',
  phone: null,
  address: null,
  note: null,
  monthly: true,
  ...over,
});

test('firma eklenir, düzenlenir, silinir ve geri gelir', async () => {
  const { repo } = await setupFirms();
  const f = await repo.create(d({ name: '  Firma A ', phone: ' ', note: 'kapı arkada' }));
  expect(f).toMatchObject({ id: 'f-1', name: 'Firma A', phone: null, note: 'kapı arkada', monthly: true, lastVisitHint: null, waitingSince: null });
  const g = await repo.update(f.id, { monthly: false, waitingSince: '2026-12-21' });
  expect(g).toMatchObject({ monthly: false, waitingSince: '2026-12-21', createdAt: f.createdAt });
  expect(g.updatedAt > f.updatedAt).toBe(true);
  await repo.remove(f.id);
  expect(await repo.get(f.id)).toBeNull();
  expect(await repo.list()).toEqual([]);
  await repo.restore(f.id);
  expect((await repo.list()).map((x) => x.name)).toEqual(['Firma A']);
});

test('aynı ad büyük-küçük ve Türkçe harf farkıyla reddedilir; silinmiş firmanın adı yeniden kullanılabilir', async () => {
  const { repo } = await setupFirms();
  const f = await repo.create(d({ name: 'İLAÇ A.Ş.' }));
  await expect(repo.create(d({ name: 'ilaç a.ş.' }))).rejects.toThrow(new ValidationError('duplicateName'));
  const other = await repo.create(d({ name: 'Firma B' }));
  await expect(repo.update(other.id, { name: 'Ilac a.s.' })).rejects.toThrow(new ValidationError('duplicateName'));
  await expect(repo.update(f.id, { name: 'İlaç A.Ş.' })).resolves.toMatchObject({ name: 'İlaç A.Ş.' });
  await expect(repo.create(d({ name: '  ' }))).rejects.toThrow(new ValidationError('name'));
  await repo.remove(f.id);
  await expect(repo.create(d({ name: 'ilaç a.ş.' }))).resolves.toMatchObject({ name: 'ilaç a.ş.' });
});

test('list ada göre sıralı; suggest ad başından ya da içinden bulur, silineni vermez', async () => {
  const { repo } = await setupFirms();
  await repo.create(d({ name: 'Çınar Market' }));
  await repo.create(d({ name: 'Ağaç İşleri' }));
  const gone = await repo.create(d({ name: 'Market Kapalı' }));
  await repo.remove(gone.id);
  expect((await repo.list()).map((f) => f.name)).toEqual(['Ağaç İşleri', 'Çınar Market']);
  expect((await repo.suggest('market')).map((f) => f.name)).toEqual(['Çınar Market']);
  expect((await repo.suggest('cinar')).map((f) => f.name)).toEqual(['Çınar Market']);
  expect(await repo.suggest('m')).toEqual([]);
});

test('upsertMany ekler ve üstüne yazar; exportAll silinmişleri de verir', async () => {
  const { repo } = await setupFirms();
  const f = await repo.create(d());
  await repo.upsertMany([
    { ...f, phone: '0555' },
    firm({ id: 'x', name: 'Firma B', deletedAt: '2026-12-01T09:00:00.000Z' }),
  ]);
  expect((await repo.get(f.id))!.phone).toBe('0555');
  expect((await repo.exportAll()).map((x) => x.id).sort()).toEqual(['f-1', 'x']);
  expect((await repo.suggest('0555')).map((x) => x.id)).toEqual(['f-1']);
});
