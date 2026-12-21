import { firm } from '../../test/factories';
import { canAddAsFirm, findFirmByName, mergeSuggestions } from './firmMatch';

const firms = [firm({ id: 'f1', name: 'İLAÇ A.Ş.', phone: '0555' }), firm({ id: 'f2', name: 'Firma B', deletedAt: '2026-12-01T09:00:00.000Z' })];

test('ad Türkçe ve büyük-küçük harf farkıyla eşleşir; silinmiş firma eşleşmez', () => {
  expect(findFirmByName(firms, '  ilaç a.ş. ')?.id).toBe('f1');
  expect(findFirmByName(firms, 'Firma B')).toBeNull();
});

test('listede olmayan adda Firmalara ekle görünür, listede olan adda ya da firmalı taslakta görünmez', () => {
  expect(canAddAsFirm('Yeni Firma', null, firms)).toBe(true);
  expect(canAddAsFirm('ilac a.s.', null, firms)).toBe(false);
  expect(canAddAsFirm('Yeni Firma', 'f1', firms)).toBe(false);
  expect(canAddAsFirm('   ', null, firms)).toBe(false);
});

test('öneriler: önce firmalar, aynı yazı bir kez, yazılanın aynısı önerilmez, en çok 5', () => {
  const past = [
    { text: 'ilaç a.ş.', phone: null, address: null, durationMinutes: 30, firmId: null },
    { text: 'İlaç deposu', phone: null, address: null, durationMinutes: 60, firmId: null },
    ...['1', '2', '3', '4'].map((n) => ({ text: `İlaçlama ${n}`, phone: null, address: null, durationMinutes: 30, firmId: null })),
  ];
  const out = mergeSuggestions([firms[0]], past, 'ila');
  expect(out.map((s) => s.text)).toEqual(['İLAÇ A.Ş.', 'İlaç deposu', 'İlaçlama 1', 'İlaçlama 2', 'İlaçlama 3']);
  expect(out[0]).toEqual({ text: 'İLAÇ A.Ş.', phone: '0555', address: null, durationMinutes: null, firmId: 'f1' });
  expect(mergeSuggestions([firms[0]], past, 'İlaç A.Ş.').map((s) => s.text)).not.toContain('İLAÇ A.Ş.');
});
