import { ap, firm } from '../../test/factories';
import { lastVisitByFirm } from './lastVisit';
import { planMonth } from './prepare';

const done = (date: string, over = {}) => ap({ id: `v-${date}`, firmId: 'f1', date, status: 'done', ...over });

test("Aralık 12'de yapılan aylık firma Ocak 12'ye taslak alır", () => {
  expect(planMonth({ month: '2027-01', firms: [firm()], visits: [done('2026-12-12')], offDays: [6] })).toEqual([
    { firmId: 'f1', date: '2027-01-12', text: 'Firma A', phone: null, address: null },
  ]);
});

test("Pazar'a düşen taslak Pazartesi'ye kayar", () => {
  const out = planMonth({ month: '2027-01', firms: [firm()], visits: [done('2026-12-17')], offDays: [6] });
  expect(out.map((p) => p.date)).toEqual(['2027-01-18']);
});

test("aylık kapalı, silinmiş ya da Kasım'da gidilmiş firma taslak almaz", () => {
  const visits = [done('2026-12-12')];
  const run = (f = firm(), v = visits) => planMonth({ month: '2027-01', firms: [f], visits: v, offDays: [6] });
  expect(run(firm({ monthly: false }))).toEqual([]);
  expect(run(firm({ deletedAt: '2026-12-20T09:00:00.000Z' }))).toEqual([]);
  expect(run(firm(), [done('2026-11-12')])).toEqual([]);
});

test('H ayında silinmemiş kaydı olan firma ikinci taslak almaz; silinmiş kayıt engellemez', () => {
  const base = [done('2026-12-12')];
  const planned = ap({ id: 'p', firmId: 'f1', date: '2027-01-20', status: 'planned', isDraft: true });
  const deleted = { ...planned, id: 'd', deletedAt: '2026-12-21T09:00:00.000Z' };
  expect(planMonth({ month: '2027-01', firms: [firm()], visits: [...base, planned], offDays: [6] })).toEqual([]);
  expect(planMonth({ month: '2027-01', firms: [firm()], visits: [...base, deleted], offDays: [6] })).toHaveLength(1);
});

test('planlanmış kayıt son gidiş sayılmaz; ipucu daha yeniyse ipucu kullanılır', () => {
  const visits = [done('2026-11-20'), ap({ id: 'p', firmId: 'f1', date: '2026-12-28', status: 'planned' })];
  const f = firm({ lastVisitHint: '2026-12-05' });
  expect(lastVisitByFirm([f], visits).get('f1')).toBe('2026-12-05');
  expect(planMonth({ month: '2027-01', firms: [f], visits, offDays: [6] }).map((p) => p.date)).toEqual(['2027-01-05']);
});

test('son gidiş: silinmiş yapılmış kayıt sayılmaz, hiç yoksa null', () => {
  const visits = [done('2026-12-12', { deletedAt: '2026-12-13T09:00:00.000Z' }), done('2026-11-02')];
  expect(lastVisitByFirm([firm(), firm({ id: 'f2' })], visits)).toEqual(
    new Map([
      ['f1', '2026-11-02'],
      ['f2', null],
    ]),
  );
});

test('çıktı tarih, sonra ad sırasıyla; telefon ve adres firmadan gelir', () => {
  const firms = [firm({ id: 'f1', name: 'Firma B' }), firm({ id: 'f2', name: 'Firma A', phone: '0555', address: 'Atakum' })];
  const visits = [done('2026-12-12'), ap({ id: 'x', firmId: 'f2', date: '2026-12-12', status: 'done' })];
  const out = planMonth({ month: '2027-01', firms, visits, offDays: [6] });
  expect(out.map((p) => p.text)).toEqual(['Firma A', 'Firma B']);
  expect(out[0]).toMatchObject({ phone: '0555', address: 'Atakum' });
});
