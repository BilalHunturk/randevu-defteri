import { draft, setup } from '../../test/dbSetup';
import { ap } from '../../test/factories';
import { ValidationError } from '../domain/types';
import { migrate } from './schema';

test('create kaydeder ve listByDate saat sırasıyla döndürür', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'Niyazi kesim', startMinutes: 1020 }));
  const a = await repo.create(draft({ text: '  İlhan abi ' }));
  expect(a).toMatchObject({ text: 'İlhan abi', status: 'planned', deletedAt: null, phone: null });
  expect((await repo.listByDate('2026-11-10')).map((x) => x.text)).toEqual(['İlhan abi', 'Niyazi kesim']);
});

test('boş yazı reddedilir', async () => {
  const { repo } = await setup();
  await expect(repo.create(draft({ text: '  ' }))).rejects.toThrow(ValidationError);
});

test('update boş yazıyı reddeder ve kaydı değiştirmez', async () => {
  const { repo } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi' }));
  await expect(repo.update(a.id, { text: ' ' })).rejects.toThrow(ValidationError);
  expect((await repo.get(a.id))!.text).toBe('İlhan abi');
});

test('gün sonuna taşan süre kırpılır', async () => {
  const { repo } = await setup();
  const a = await repo.create(draft({ text: 'gece', startMinutes: 1410, durationMinutes: 120 }));
  expect(a.durationMinutes).toBe(30);
});

test('boş telefon ve adres null olarak saklanır', async () => {
  const { repo } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi', phone: '  ', address: '' }));
  expect(a).toMatchObject({ phone: null, address: null });
});

test('update alanı ve updatedAt değerini değiştirir, createdAt aynı kalır', async () => {
  const { repo, clock } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi' }));
  clock.advance(60_000);
  const b = await repo.update(a.id, { status: 'done', startMinutes: 1050 });
  expect(b).toMatchObject({ status: 'done', startMinutes: 1050, createdAt: a.createdAt });
  expect(b.updatedAt > a.updatedAt).toBe(true);
});

test('remove sonrası listede ve get içinde görünmez, exportAll içinde durur', async () => {
  const { repo, clock } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi' }));
  clock.advance(60_000);
  await repo.remove(a.id);
  expect(await repo.listByDate('2026-11-10')).toEqual([]);
  expect(await repo.get(a.id)).toBeNull();
  const kept = (await repo.exportAll())[0];
  expect(kept.deletedAt).not.toBeNull();
  expect(kept.updatedAt > a.updatedAt).toBe(true);
});

test('restore silinen randevuyu geri getirir', async () => {
  const { repo, clock } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi' }));
  await repo.remove(a.id);
  clock.advance(60_000);
  await repo.restore(a.id);
  const back = await repo.get(a.id);
  expect(back).toMatchObject({ text: 'İlhan abi', deletedAt: null });
  expect(back!.updatedAt > a.updatedAt).toBe(true);
});

test('countsByDate iptal ve silinmişi saymaz, boş gün için 0 döner', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'a' }));
  const c = await repo.create(draft({ text: 'c' }));
  await repo.update(c.id, { status: 'cancelled' });
  const d = await repo.create(draft({ text: 'd' }));
  await repo.remove(d.id);
  expect(await repo.countsByDate(['2026-11-10', '2026-11-11'])).toEqual({ '2026-11-10': 1, '2026-11-11': 0 });
});

test('arama Türkçe harfe ve büyük-küçük harfe duyarsızdır; telefon ve adreste de arar', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'İLHAN abi' }));
  await repo.create(draft({ text: 'Işık Apt. ilaçlama', phone: '0532 123 45 67', address: 'Çınar Sok. 5' }));
  expect((await repo.search('ilhan')).map((x) => x.text)).toEqual(['İLHAN abi']);
  expect(await repo.search('isik')).toHaveLength(1);
  expect(await repo.search('05321234567')).toHaveLength(1);
  expect(await repo.search('cinar')).toHaveLength(1);
});

test('arama silinmişi getirmez, en yeni tarihi başa koyar, boş sorguda boş döner', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'İlhan abi', date: '2026-11-09' }));
  await repo.create(draft({ text: 'İlhan abi', date: '2026-11-12' }));
  const gone = await repo.create(draft({ text: 'İlhan abi', date: '2026-11-13' }));
  await repo.remove(gone.id);
  expect((await repo.search('ilhan')).map((x) => x.date)).toEqual(['2026-11-12', '2026-11-09']);
  expect(await repo.search('  ')).toEqual([]);
});

test('aramada %, _ ve tek tırnak düz metindir', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'İlhan abi' }));
  await repo.create(draft({ text: "Ali'nin yeri %50" }));
  expect(await repo.search('%')).toHaveLength(1);
  expect(await repo.search('_')).toHaveLength(0);
  expect(await repo.search("ali'nin")).toHaveLength(1);
});

test('öneri en yeni kaydın telefonunu ve süresini getirir, aynı yazıyı tekrarlamaz', async () => {
  const { repo, clock } = await setup();
  await repo.create(draft({ text: 'Selin Hanım boya', durationMinutes: 60 }));
  clock.advance(60_000);
  await repo.create(draft({ text: 'selin hanım boya', durationMinutes: 120, phone: '0532 123 45 67' }));
  expect(await repo.suggest('sel')).toEqual([
    { text: 'selin hanım boya', phone: '0532 123 45 67', address: null, durationMinutes: 120, firmId: null },
  ]);
  expect(await repo.suggest('s')).toEqual([]);
});

test('upsertMany yeni kaydı ekler, var olanı değiştirir ve aranabilir kılar', async () => {
  const { repo } = await setup();
  const mine = await repo.create(draft({ text: 'İlhan abi' }));
  await repo.upsertMany([
    { ...mine, text: 'İlhan abi sakal', updatedAt: '2026-11-05T09:00:00.000Z' },
    ap({ id: 'yedekten', text: 'Çınar Apt. ilaçlama', date: '2026-11-10', startMinutes: 600 }),
  ]);
  expect((await repo.listByDate('2026-11-10')).map((x) => x.text)).toEqual(['Çınar Apt. ilaçlama', 'İlhan abi sakal']);
  expect(await repo.search('cinar')).toHaveLength(1);
  expect((await repo.get(mine.id))!.updatedAt).toBe('2026-11-05T09:00:00.000Z');
});

test('migrate iki kez çağrılınca veriyi bozmaz', async () => {
  const { repo, db } = await setup();
  await repo.create(draft({ text: 'İlhan abi' }));
  await migrate(db);
  expect(await repo.listByDate('2026-11-10')).toHaveLength(1);
});

test('saatsiz kayıt: başlangıç ve süre birlikte null kalır, gün listesinde önce gelir', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'Saatli', startMinutes: 540 }));
  const u = await repo.create(draft({ text: 'Saatsiz', startMinutes: null, durationMinutes: 30 }));
  expect(u).toMatchObject({ startMinutes: null, durationMinutes: null, isDraft: false, firmId: null });
  expect((await repo.listByDate('2026-11-10')).map((x) => x.text)).toEqual(['Saatsiz', 'Saatli']);
  const timed = await repo.update(u.id, { startMinutes: 600, durationMinutes: 45 });
  expect(timed).toMatchObject({ startMinutes: 600, durationMinutes: 45 });
});

test('createMany taslakları tek işlemde yazar, draftIdsInMonth bulur, setDraft kaldırır', async () => {
  const { repo } = await setup();
  const made = await repo.createMany(
    [
      draft({ text: 'Firma A', date: '2027-01-12', startMinutes: null, durationMinutes: null, firmId: 'f1' }),
      draft({ text: 'Firma B', date: '2027-01-30', startMinutes: null, durationMinutes: null, firmId: 'f2' }),
    ],
    { isDraft: true },
  );
  expect(made.map((a) => [a.firmId, a.isDraft])).toEqual([
    ['f1', true],
    ['f2', true],
  ]);
  await repo.create(draft({ date: '2027-02-01', text: 'Şubat' }));
  expect((await repo.draftIdsInMonth('2027-01')).sort()).toEqual(made.map((a) => a.id).sort());
  await repo.setDraft([made[0].id], false);
  expect(await repo.draftIdsInMonth('2027-01')).toEqual([made[1].id]);
  await repo.removeMany([made[1].id]);
  expect(await repo.draftIdsInMonth('2027-01')).toEqual([]);
  expect(await repo.get(made[1].id)).toBeNull();
});

test('taslakta tarih ya da durum değişince taslak işareti kalkar; yalnızca telefon değişince kalmaz', async () => {
  const { repo } = await setup();
  const [a, b] = await repo.createMany([draft({ text: 'A', firmId: 'f1' }), draft({ text: 'B', firmId: 'f2' })], {
    isDraft: true,
  });
  expect((await repo.update(a.id, { phone: '0555' })).isDraft).toBe(true);
  expect((await repo.update(a.id, { date: '2026-11-11' })).isDraft).toBe(false);
  expect((await repo.update(b.id, { status: 'done' })).isDraft).toBe(false);
  expect((await repo.update(b.id, { isDraft: true, status: 'planned' })).isDraft).toBe(true);
});

test('countsByDate saatsizleri sayar; draftCountsByDate yalnızca taslakları, iptal ve silinen hariç', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'Saatsiz', startMinutes: null }));
  const [d1, d2] = await repo.createMany([draft({ text: 'T1' }), draft({ text: 'T2' }), draft({ text: 'T3' })], {
    isDraft: true,
  });
  await repo.update(d1.id, { status: 'cancelled', isDraft: true });
  await repo.remove(d2.id);
  expect(await repo.countsByDate(['2026-11-10'])).toEqual({ '2026-11-10': 2 });
  expect(await repo.draftCountsByDate(['2026-11-10', '2026-11-11'])).toEqual({ '2026-11-10': 1, '2026-11-11': 0 });
});

test('listWithFirm yalnızca firmalı ve silinmemiş kayıtları verir; listByFirm tarih azalan ve sınırlı', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'Düz' }));
  const a = await repo.create(draft({ text: 'A1', firmId: 'f1', date: '2026-10-01' }));
  await repo.create(draft({ text: 'A2', firmId: 'f1', date: '2026-12-01' }));
  await repo.create(draft({ text: 'A3', firmId: 'f1', date: '2026-11-01' }));
  const gone = await repo.create(draft({ text: 'B', firmId: 'f2' }));
  await repo.remove(gone.id);
  expect((await repo.listWithFirm()).map((x) => x.text).sort()).toEqual(['A1', 'A2', 'A3']);
  expect((await repo.listByFirm('f1', 2)).map((x) => x.text)).toEqual(['A2', 'A3']);
  expect(a.firmId).toBe('f1');
});
