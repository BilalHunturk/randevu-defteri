import { formatPrice, parsePrice } from './price';

test('parsePrice Türkçe yazımı okur', () => {
  expect(parsePrice('1500')).toBe(1500);
  expect(parsePrice('1.500')).toBe(1500);
  expect(parsePrice('1500,50')).toBe(1500.5);
  expect(parsePrice('')).toBeNull();
  expect(parsePrice('abc')).toBeNull();
  expect(parsePrice('-5')).toBeNull();
});

test('formatPrice', () => {
  expect(formatPrice(1500)).toBe('1.500 TL');
  expect(formatPrice(1500.5)).toBe('1.500,50 TL');
});
