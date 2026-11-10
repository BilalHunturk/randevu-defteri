import { digitsOnly, foldText } from './textFold';

test('foldText Türkçe harfleri sadeleştirir', () => {
  expect(foldText('İLHAN Abi')).toBe('ilhan abi');
  expect(foldText('Işık')).toBe('isik');
  expect(foldText('  Çağrı   ÖZGÜŞ ')).toBe('cagri ozgus');
});

test('digitsOnly yalnızca rakamları bırakır', () => {
  expect(digitsOnly('+90 (532) 123-45 67')).toBe('905321234567');
  expect(digitsOnly('yok')).toBe('');
});
