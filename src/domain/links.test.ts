import { mapsUrl, telUrl, whatsappUrl } from './links';

test('telUrl', () => {
  expect(telUrl('0532 123 45 67')).toBe('tel:05321234567');
  expect(telUrl('yok')).toBeNull();
});

test('whatsappUrl Türkiye numarasını uluslararası yapar', () => {
  const u = 'https://wa.me/905321234567';
  expect(whatsappUrl('0532 123 45 67')).toBe(u);
  expect(whatsappUrl('532 123 45 67')).toBe(u);
  expect(whatsappUrl('+90 532 123 45 67')).toBe(u);
  expect(whatsappUrl('+49 151 2345678')).toBe('https://wa.me/491512345678');
  expect(whatsappUrl('12')).toBeNull();
});

test('mapsUrl adresi kodlar', () => {
  expect(mapsUrl('Yılmaz Apt. D:5')).toBe(
    'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Yılmaz Apt. D:5'),
  );
});
