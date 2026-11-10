import { setup } from '../../test/dbSetup';
import { DEFAULT_SETTINGS, ValidationError, type Settings } from '../domain/types';

test('kayıt yokken varsayılanı verir, kaydedileni geri okur', async () => {
  const { settings } = await setup();
  expect(await settings.get()).toEqual(DEFAULT_SETTINGS);
  await settings.save({ workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15 });
  expect(await settings.get()).toEqual({ workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15 });
});

test('bitişi başlangıçtan önce olan çalışma saati reddedilir', async () => {
  const { settings } = await setup();
  await expect(settings.save({ workStartMinutes: 600, workEndMinutes: 600, slotMinutes: 30 })).rejects.toThrow(
    ValidationError,
  );
  expect(await settings.get()).toEqual(DEFAULT_SETTINGS);
});

test('15/30/60 dışındaki dilim reddedilir', async () => {
  const { settings } = await setup();
  const bad = { workStartMinutes: 540, workEndMinutes: 1140, slotMinutes: 20 } as unknown as Settings;
  await expect(settings.save(bad)).rejects.toThrow(ValidationError);
});
