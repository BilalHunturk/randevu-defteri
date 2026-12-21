import { DEFAULT_SETTINGS } from './types';

test('varsayılan ayarlar 09:00–19:00, 30 dk', () => {
  expect(DEFAULT_SETTINGS).toEqual({ workStartMinutes: 540, workEndMinutes: 1140, slotMinutes: 30, offDays: [6] });
});
