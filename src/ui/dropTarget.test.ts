import { autoScrollDelta, dropTargetAt, type DropZones } from './dropTarget';

const zones: DropZones = {
  days: [
    { date: '2026-12-21', rect: { x: 0, y: 100, width: 50, height: 60 } },
    { date: '2026-12-24', rect: { x: 150, y: 100, width: 50, height: 60 } },
  ],
  untimed: { x: 0, y: 170, width: 400, height: 50 },
  rows: [
    { startMinutes: 540, rect: { x: 0, y: 220, width: 400, height: 56 } },
    { startMinutes: 600, rect: { x: 0, y: 276, width: 400, height: 56 } },
  ],
};

test('hafta şeridindeki gün saatsiz hedef verir', () => {
  expect(dropTargetAt(zones, 170, 130)).toEqual({ date: '2026-12-24', startMinutes: null });
});

test('Saatsiz satırı o güne saatsiz', () => {
  expect(dropTargetAt(zones, 200, 190)).toEqual({ date: null, startMinutes: null });
});

test('saat satırı o saati verir', () => {
  expect(dropTargetAt(zones, 200, 300)).toEqual({ date: null, startMinutes: 600 });
  expect(dropTargetAt(zones, 200, 276)).toEqual({ date: null, startMinutes: 600 });
});

test('boş yer null', () => {
  expect(dropTargetAt(zones, 100, 130)).toBeNull();
  expect(dropTargetAt(zones, 200, 700)).toBeNull();
  expect(dropTargetAt({ ...zones, untimed: null }, 200, 190)).toBeNull();
});

test('kenara yakınken kaydırma işaretli, ortada 0', () => {
  const page = { x: 0, y: 170, width: 400, height: 600 };
  expect(autoScrollDelta(180, page)).toBeLessThan(0);
  expect(autoScrollDelta(760, page)).toBeGreaterThan(0);
  expect(autoScrollDelta(470, page)).toBe(0);
  // Sayfanın dışında (hafta şeridinin üstünde) kaydırma yok: parmak bir güne bırakılmak üzere.
  expect(autoScrollDelta(130, page)).toBe(0);
  expect(Math.abs(autoScrollDelta(171, page))).toBeGreaterThan(Math.abs(autoScrollDelta(210, page)));
});
