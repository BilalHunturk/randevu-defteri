import { ap } from '../../test/factories';
import { findOverlaps } from './overlap';

test('kesişen randevuyu bulur, uç uca değeni bulmaz', () => {
  const a = ap({ id: 'a', startMinutes: 990, durationMinutes: 30 });
  expect(findOverlaps({ date: a.date, startMinutes: 1005, durationMinutes: 30 }, [a])).toEqual([a]);
  expect(findOverlaps({ date: a.date, startMinutes: 1020, durationMinutes: 30 }, [a])).toEqual([]);
  expect(findOverlaps({ date: a.date, startMinutes: 960, durationMinutes: 30 }, [a])).toEqual([]);
});

test('iptal, silinmiş, başka gün ve kendisi sayılmaz', () => {
  const base = { date: '2026-11-10', startMinutes: 990, durationMinutes: 30 };
  expect(findOverlaps(base, [ap({ status: 'cancelled' })])).toEqual([]);
  expect(findOverlaps(base, [ap({ deletedAt: '2026-11-01T00:00:00.000Z' })])).toEqual([]);
  expect(findOverlaps(base, [ap({ date: '2026-11-11' })])).toEqual([]);
  expect(findOverlaps({ ...base, id: 'a' }, [ap({ id: 'a' })])).toEqual([]);
});

test('saatsiz kayıt çakışmaya girmez', () => {
  const timed = ap({ id: 'a', startMinutes: 990, durationMinutes: 30 });
  const untimed = ap({ id: 'u', startMinutes: null, durationMinutes: null });
  expect(findOverlaps({ date: timed.date, startMinutes: 990, durationMinutes: 30 }, [timed, untimed])).toEqual([timed]);
  expect(findOverlaps({ date: timed.date, startMinutes: null, durationMinutes: null }, [timed, untimed])).toEqual([]);
});
