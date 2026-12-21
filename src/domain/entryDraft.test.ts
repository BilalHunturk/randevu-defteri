import {
  applySuggestion,
  canSave,
  defaultStartForAdd,
  newDraft,
  setDuration,
  setUntimed,
  stepDuration,
  stepStart,
} from './entryDraft';
import { DEFAULT_SETTINGS } from './types';

const s = DEFAULT_SETTINGS;

test('yeni taslak varsayılan süreyle gelir ve boşken kaydedilemez', () => {
  const d = newDraft('2026-11-10', 990, s);
  expect(d.durationMinutes).toBe(30);
  expect(canSave(d)).toBe(false);
  expect(canSave({ ...d, text: '   ' })).toBe(false);
  expect(canSave({ ...d, text: 'İlhan abi' })).toBe(true);
});

test('saat adımı süreyi gün sonuna kırpar', () => {
  const d = setDuration(newDraft('2026-11-10', 1320, s), 120); // 22:00, 2 sa
  expect(stepStart(d, 60)).toMatchObject({ startMinutes: 1380, durationMinutes: 60 });
  expect(stepStart(newDraft('2026-11-10', 0, s), -5).startMinutes).toBe(0);
});

test('süre adımı 5 dakikanın altına inmez', () => {
  expect(stepDuration(setDuration(newDraft('2026-11-10', 600, s), 5), -5).durationMinutes).toBe(5);
});

test('gün sonuna yakın başlayan taslağın süresi baştan kırpılır', () => {
  expect(newDraft('2026-11-10', 1425, s).durationMinutes).toBe(15);
});

test('öneri yazıyı, telefonu, adresi ve süreyi getirir', () => {
  const d = applySuggestion(newDraft('2026-11-10', 780, s), {
    text: 'Selin Hanım boya',
    phone: '0532 123 45 67',
    address: null,
    durationMinutes: 120,
    firmId: null,
  });
  expect(d).toMatchObject({ text: 'Selin Hanım boya', phone: '0532 123 45 67', durationMinutes: 120, startMinutes: 780 });
});

test('ekle düğmesinin varsayılan saati', () => {
  expect(defaultStartForAdd('2026-11-10', new Date(2026, 10, 10, 14, 10), s)).toBe(870); // 14:30
  expect(defaultStartForAdd('2026-11-12', new Date(2026, 10, 10, 14, 10), s)).toBe(540);
  expect(defaultStartForAdd('2026-11-10', new Date(2026, 10, 10, 23, 58), s)).toBe(1435);
});

test('setUntimed saatsize geçer ve ayardaki saatle geri döner', () => {
  const d = { ...newDraft('2026-11-10', 990, s), text: 'Firma A' };
  const u = setUntimed(d, true, s);
  expect(u).toMatchObject({ startMinutes: null, durationMinutes: null, text: 'Firma A' });
  expect(stepStart(u, 5)).toBe(u);
  expect(stepDuration(u, 5)).toBe(u);
  expect(setUntimed(u, false, s)).toMatchObject({ startMinutes: s.workStartMinutes, durationMinutes: s.slotMinutes });
  expect(newDraft('2026-11-10', 990, s).firmId).toBeNull();
});

test('firma önerisi firmId ve iletişim bilgilerini alır, saati değiştirmez', () => {
  const base = newDraft('2026-11-10', 780, s);
  const d = applySuggestion(base, { text: 'Firma A', phone: '0555', address: 'Atakum', durationMinutes: null, firmId: 'f1' });
  expect(d).toEqual({ ...base, text: 'Firma A', phone: '0555', address: 'Atakum', firmId: 'f1' });
  const plain = applySuggestion(d, { text: 'İlhan abi', phone: null, address: null, durationMinutes: 60, firmId: null });
  expect(plain).toMatchObject({ firmId: null, durationMinutes: 60 });
});
