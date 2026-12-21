import { ap, firm } from '../../test/factories';
import { waitingList } from './waiting';

const today = '2026-12-21';
const done = (firmId: string, date: string) => ap({ id: `${firmId}-${date}`, firmId, date, status: 'done' });

test("Kasım'da gidilmiş, ileride kaydı olmayan aylık firma düşer", () => {
  const out = waitingList({ today, firms: [firm()], visits: [done('f1', '2026-11-14')] });
  expect(out).toEqual([{ firm: firm(), lastVisit: '2026-11-14', reason: 'monthly' }]);
});

test('ileride planlanmış kaydı olan düşmez; geçmişte kalan planlanmış kayıt engellemez', () => {
  const visits = [done('f1', '2026-11-14')];
  const future = ap({ id: 'p1', firmId: 'f1', date: '2026-12-21', status: 'planned' });
  const past = ap({ id: 'p2', firmId: 'f1', date: '2026-12-20', status: 'planned' });
  expect(waitingList({ today, firms: [firm()], visits: [...visits, future] })).toEqual([]);
  expect(waitingList({ today, firms: [firm()], visits: [...visits, past] })).toHaveLength(1);
});

test('bu ay gidilmiş aylık firma düşmez', () => {
  expect(waitingList({ today, firms: [firm()], visits: [done('f1', '2026-12-01')] })).toEqual([]);
});

test('hiç gidilmemiş ve ipucu olmayan aylık firma düşmez', () => {
  expect(waitingList({ today, firms: [firm()], visits: [] })).toEqual([]);
});

test('elle beklemeye alınan aylık olmasa da düşer, iki sebep varsa bir kez ve manual', () => {
  const a = firm({ id: 'f1', monthly: false, waitingSince: '2026-12-10' });
  const b = firm({ id: 'f2', name: 'Firma B', waitingSince: '2026-12-10' });
  const out = waitingList({ today, firms: [a, b], visits: [done('f2', '2026-10-01')] });
  expect(out.map((i) => [i.firm.id, i.reason])).toEqual([
    ['f1', 'manual'],
    ['f2', 'manual'],
  ]);
});

test('silinmiş firma listeye girmez', () => {
  const f = firm({ waitingSince: '2026-12-10', deletedAt: '2026-12-11T09:00:00.000Z' });
  expect(waitingList({ today, firms: [f], visits: [] })).toEqual([]);
});

test('sıra: hiç gidilmemiş önce, sonra en eski son gidiş, eşitlikte ad', () => {
  const firms = [
    firm({ id: 'f1', name: 'Çiçek' }),
    firm({ id: 'f2', name: 'Bal' }),
    firm({ id: 'f3', name: 'Ağaç' }),
    firm({ id: 'f4', name: 'Yeni', waitingSince: '2026-12-01' }),
  ];
  const visits = [done('f1', '2026-10-05'), done('f2', '2026-11-01'), done('f3', '2026-11-01')];
  expect(waitingList({ today, firms, visits }).map((i) => i.firm.name)).toEqual(['Yeni', 'Çiçek', 'Ağaç', 'Bal']);
});

test('elle beklemeye alındıktan sonra firmaya yeni kayıt açılınca firma bekleyenlerden çıkar', () => {
  const f = firm({ waitingSince: '2026-12-10' });
  const after = ap({ id: 'n1', firmId: 'f1', date: '2027-01-05', status: 'planned', createdAt: '2026-12-12T08:00:00.000Z' });
  const before = ap({ id: 'o1', firmId: 'f1', date: '2027-01-05', status: 'planned', createdAt: '2026-12-01T08:00:00.000Z' });
  const removed = { ...after, id: 'n2', deletedAt: '2026-12-13T08:00:00.000Z' };
  expect(waitingList({ today, firms: [f], visits: [after] })).toEqual([]);
  expect(waitingList({ today, firms: [f], visits: [before] })).toHaveLength(1);
  expect(waitingList({ today, firms: [f], visits: [removed] })).toHaveLength(1);
});
