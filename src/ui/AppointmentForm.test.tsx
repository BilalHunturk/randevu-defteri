import { fireEvent, render, screen } from '@testing-library/react-native';

import { ap } from '../../test/factories';
import { mapsUrl } from '../domain/links';
import { AppointmentForm, type FormValue } from './AppointmentForm';

const value: FormValue = {
  date: '2026-11-10',
  startMinutes: 990,
  durationMinutes: 30,
  text: 'İlhan abi',
  phone: null,
  address: null,
  price: null,
  firmId: null,
  status: 'planned',
};

function setup(over: Partial<FormValue> = {}, extra: { isNew?: boolean; conflicts?: ReturnType<typeof ap>[] } = {}) {
  const h = {
    onPatch: jest.fn(),
    onSave: jest.fn(),
    onDelete: jest.fn(),
    onClose: jest.fn(),
    onPickDate: jest.fn(),
    onOpenUrl: jest.fn(),
  };
  const ui = (
    <AppointmentForm
      value={{ ...value, ...over }}
      isNew={extra.isNew ?? false}
      conflicts={extra.conflicts ?? []}
      {...h}
    />
  );
  return { h, ui };
}

test('durum düğmesi tek dokunuşla durumu değiştirir, seçiliye dokunmak geri alır', async () => {
  const a = setup();
  const view = await render(a.ui);
  await fireEvent.press(screen.getByTestId('status-cancelled'));
  expect(a.h.onPatch).toHaveBeenCalledWith({ status: 'cancelled' });

  const b = setup({ status: 'cancelled' });
  await view.rerender(b.ui);
  expect(screen.getByTestId('status-cancelled')).toBeSelected();
  await fireEvent.press(screen.getByTestId('status-cancelled'));
  expect(b.h.onPatch).toHaveBeenCalledWith({ status: 'planned' });
});

test('yazı alandan çıkınca kaydedilir; boş bırakılırsa kaydedilmez ve eski değer döner', async () => {
  const { h, ui } = setup();
  await render(ui);
  const input = screen.getByTestId('form-text');
  await fireEvent.changeText(input, 'İlhan abi sakal');
  expect(h.onPatch).not.toHaveBeenCalled();
  await fireEvent(input, 'blur');
  expect(h.onPatch).toHaveBeenCalledWith({ text: 'İlhan abi sakal' });

  h.onPatch.mockClear();
  await fireEvent.changeText(input, '   ');
  await fireEvent(input, 'blur');
  expect(h.onPatch).not.toHaveBeenCalled();
  expect(input).toHaveDisplayValue('İlhan abi');
});

test('geçerli telefonla ara ve WhatsApp düğmeleri çıkar', async () => {
  const { h, ui } = setup({ phone: '0532 123 45 67' });
  await render(ui);
  await fireEvent.press(screen.getByTestId('action-call'));
  await fireEvent.press(screen.getByTestId('action-whatsapp'));
  expect(h.onOpenUrl.mock.calls).toEqual([['tel:05321234567'], ['https://wa.me/905321234567']]);
});

test('telefon yokken ya da okunamıyorken arama düğmeleri görünmez', async () => {
  const view = await render(setup().ui);
  expect(screen.queryByTestId('action-call')).toBeNull();
  await view.rerender(setup({ phone: 'yok' }).ui);
  expect(screen.queryByTestId('action-call')).toBeNull();
  expect(screen.queryByTestId('action-whatsapp')).toBeNull();
});

test('adres varsa haritada aç düğmesi çıkar', async () => {
  const { h, ui } = setup({ address: 'Yılmaz Apt. D:5' });
  await render(ui);
  await fireEvent.press(screen.getByTestId('action-map'));
  expect(h.onOpenUrl).toHaveBeenCalledWith(mapsUrl('Yılmaz Apt. D:5'));
});

test('ücret Türkçe yazımla okunur; okunamayan değer kaydedilmez, boş değer ücreti siler', async () => {
  const { h, ui } = setup({ price: 200 });
  await render(ui);
  const input = screen.getByTestId('form-price');
  await fireEvent.changeText(input, '1500,50');
  await fireEvent(input, 'blur');
  expect(h.onPatch).toHaveBeenCalledWith({ price: 1500.5 });

  h.onPatch.mockClear();
  await fireEvent.changeText(input, 'abc');
  await fireEvent(input, 'blur');
  expect(h.onPatch).not.toHaveBeenCalled();

  await fireEvent.changeText(input, '');
  await fireEvent(input, 'blur');
  expect(h.onPatch).toHaveBeenCalledWith({ price: null });
});

test('kayıtlı ücret okunur biçimde gösterilir', async () => {
  await render(setup({ price: 1500.5 }).ui);
  expect(screen.getByText('1.500,50 TL')).toBeTruthy();
});

test('saat ve süre adım düğmeleriyle değişir', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByTestId('time-step-5'));
  expect(h.onPatch).toHaveBeenCalledWith({ startMinutes: 995, durationMinutes: 30 });
  await fireEvent.press(screen.getByTestId('duration-step-60'));
  expect(h.onPatch).toHaveBeenCalledWith({ durationMinutes: 90 });
  await fireEvent.press(screen.getByTestId('form-duration-120'));
  expect(h.onPatch).toHaveBeenCalledWith({ durationMinutes: 120 });
});

test('gün sonuna yakın saatte süre gün sonuna kırpılır', async () => {
  const { h, ui } = setup({ startMinutes: 1320, durationMinutes: 120 });
  await render(ui);
  await fireEvent.press(screen.getByTestId('time-step-60'));
  expect(h.onPatch).toHaveBeenCalledWith({ startMinutes: 1380, durationMinutes: 60 });
});

test('tarihe dokununca tarih seçici istenir', async () => {
  const { h, ui } = setup();
  await render(ui);
  expect(screen.getByText('10 Kasım Salı')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('form-date'));
  expect(h.onPickDate).toHaveBeenCalledTimes(1);
});

test('çakışma uyarısı görünür', async () => {
  await render(setup({}, { conflicts: [ap({ id: 'x', text: 'Niyazi kesim' })] }).ui);
  expect(screen.getByText(/Bu saatte başka randevu var/)).toBeTruthy();
  expect(screen.getByText(/Niyazi kesim/)).toBeTruthy();
});

test('sil düğmesi bildirir', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByTestId('form-delete'));
  expect(h.onDelete).toHaveBeenCalledTimes(1);
});

test('kapatırken yarım kalan yazı önce kaydedilir', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.changeText(screen.getByTestId('form-phone'), '0532 123 45 67');
  await fireEvent.press(screen.getByTestId('form-close'));
  expect(h.onPatch).toHaveBeenCalledWith({ phone: '0532 123 45 67' });
  expect(h.onClose).toHaveBeenCalledTimes(1);
});

test('ekran geri tuşuyla kapanırsa (düğmeye basılmadan) yarım kalan yazı yine kaydedilir', async () => {
  const { h, ui } = setup();
  const view = await render(ui);
  await fireEvent.changeText(screen.getByTestId('form-text'), 'İlhan abi sakal');
  await view.unmount();
  expect(h.onPatch).toHaveBeenCalledWith({ text: 'İlhan abi sakal' });
});

test('Geri düğmesiyle kapatınca aynı değişiklik iki kez yazılmaz', async () => {
  const { h, ui } = setup();
  const view = await render(ui);
  await fireEvent.changeText(screen.getByTestId('form-phone'), '0532 123 45 67');
  await fireEvent.press(screen.getByTestId('form-close'));
  await view.unmount();
  expect(h.onPatch).toHaveBeenCalledTimes(1);
});

test('yeni randevuda durum ve sil yoktur; yazdıkça taslak güncellenir; yazı boşken kaydet kapalıdır', async () => {
  const empty = setup({ text: '' }, { isNew: true });
  const view = await render(empty.ui);
  expect(screen.queryByTestId('status-done')).toBeNull();
  expect(screen.queryByTestId('form-delete')).toBeNull();
  expect(screen.getByTestId('form-save')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('form-text'), 'İlhan abi');
  expect(empty.h.onPatch).toHaveBeenCalledWith({ text: 'İlhan abi' });

  const filled = setup({ text: 'İlhan abi' }, { isNew: true });
  await view.rerender(filled.ui);
  await fireEvent.press(screen.getByTestId('form-save'));
  expect(filled.h.onSave).toHaveBeenCalledTimes(1);
});

test('Saatsiz seçeneği: saatsiz kayıtta saat ve süre satırları gizlenir, düğme bildirir', async () => {
  const { h } = setup();
  const onToggleUntimed = jest.fn();
  const view = await render(
    <AppointmentForm value={value} isNew={false} conflicts={[]} {...h} onToggleUntimed={onToggleUntimed} />,
  );
  expect(screen.getByTestId('untimed-toggle')).not.toBeSelected();
  expect(screen.getByTestId('time-step-5')).toBeTruthy();
  await view.rerender(
    <AppointmentForm
      value={{ ...value, startMinutes: null, durationMinutes: null }}
      isNew={false}
      conflicts={[]}
      {...h}
      onToggleUntimed={onToggleUntimed}
    />,
  );
  expect(screen.getByTestId('untimed-toggle')).toBeSelected();
  expect(screen.queryByTestId('time-step-5')).toBeNull();
  expect(screen.queryByTestId('form-duration-30')).toBeNull();
  await fireEvent.press(screen.getByTestId('untimed-toggle'));
  expect(onToggleUntimed).toHaveBeenCalledTimes(1);
});

test('Firmalara ekle satırı yalnızca istenince görünür ve dokununca bildirir', async () => {
  const { h } = setup();
  const onToggle = jest.fn();
  const view = await render(<AppointmentForm value={value} isNew conflicts={[]} {...h} />);
  expect(screen.queryByTestId('add-as-firm')).toBeNull();
  await view.rerender(<AppointmentForm value={value} isNew conflicts={[]} {...h} addAsFirm={{ selected: true, onToggle }} />);
  expect(screen.getByTestId('add-as-firm')).toBeSelected();
  await fireEvent.press(screen.getByTestId('add-as-firm'));
  expect(onToggle).toHaveBeenCalledTimes(1);
});
