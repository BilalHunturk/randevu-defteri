import { monthAction } from './monthAction';

test('ayın son 7 gününde aylık firma varsa gelecek ayı hazırla', () => {
  expect(monthAction({ today: '2026-12-25', selected: '2026-12-25', hasMonthlyFirm: true, draftsInSelectedMonth: 0 })).toEqual({
    kind: 'prepare',
    month: '2027-01',
  });
});

test('son 7 günden önce ya da aylık firma yokken düğme yok', () => {
  expect(monthAction({ today: '2026-12-24', selected: '2026-12-24', hasMonthlyFirm: true, draftsInSelectedMonth: 0 })).toBeNull();
  expect(monthAction({ today: '2026-12-25', selected: '2026-12-25', hasMonthlyFirm: false, draftsInSelectedMonth: 0 })).toBeNull();
});

test('seçili ayda taslak varsa ayı onayla', () => {
  expect(monthAction({ today: '2026-12-25', selected: '2027-01-05', hasMonthlyFirm: true, draftsInSelectedMonth: 3 })).toEqual({
    kind: 'confirm',
    month: '2027-01',
  });
});
