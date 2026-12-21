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
