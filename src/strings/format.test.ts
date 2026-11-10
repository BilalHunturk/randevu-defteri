import { formatDuration } from './format';

test('formatDuration kısa ve okunur yazar', () => {
  expect(formatDuration(15)).toBe('15 dk');
  expect(formatDuration(45)).toBe('45 dk');
  expect(formatDuration(60)).toBe('1 sa');
  expect(formatDuration(90)).toBe('1,5 sa');
  expect(formatDuration(120)).toBe('2 sa');
  expect(formatDuration(75)).toBe('1 sa 15 dk');
});
