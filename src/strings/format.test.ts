import { formatDuration } from './format';
import { tr } from './tr';

test('formatDuration kısa ve okunur yazar', () => {
  expect(formatDuration(15)).toBe('15 dk');
  expect(formatDuration(45)).toBe('45 dk');
  expect(formatDuration(60)).toBe('1 sa');
  expect(formatDuration(90)).toBe('1,5 sa');
  expect(formatDuration(120)).toBe('2 sa');
  expect(formatDuration(75)).toBe('1 sa 15 dk');
});

test('taşındı mesajı günün adına doğru eki getirir', () => {
  expect(tr.movedTo(0)).toBe("Pazartesi'ye taşındı");
  expect(tr.movedTo(1)).toBe("Salı'ya taşındı");
  expect(tr.movedTo(2)).toBe("Çarşamba'ya taşındı");
  expect(tr.movedTo(3)).toBe("Perşembe'ye taşındı");
  expect(tr.movedTo(4)).toBe("Cuma'ya taşındı");
  expect(tr.movedTo(5)).toBe("Cumartesi'ye taşındı");
  expect(tr.movedTo(6)).toBe("Pazar'a taşındı");
});

test('ay ekleri: Ocak’ı, Şubat’ı, Eylül’ü, Ağustos’u', () => {
  expect(tr.prepareMonth(0)).toBe("Ocak'ı hazırla");
  expect(tr.prepareMonth(1)).toBe("Şubat'ı hazırla");
  expect(tr.prepareMonth(6)).toBe("Temmuz'u hazırla");
  expect(tr.prepareMonth(7)).toBe("Ağustos'u hazırla");
  expect(tr.prepareMonth(8)).toBe("Eylül'ü hazırla");
  expect(tr.prepareMonth(9)).toBe("Ekim'i hazırla");
  expect(tr.prepared(5, 8)).toBe("Eylül'e 5 taslak yazıldı");
  expect(tr.prepared(2, 0)).toBe("Ocak'a 2 taslak yazıldı");
  expect(tr.confirmed(3)).toBe('3 taslak onaylandı');
});
