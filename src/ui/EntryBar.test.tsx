import { fireEvent, render, screen } from '@testing-library/react-native';

import { ap } from '../../test/factories';
import { applySuggestion, newDraft } from '../domain/entryDraft';
import { DEFAULT_SETTINGS } from '../domain/types';
import { EntryBar } from './EntryBar';

const base = newDraft('2026-11-10', 990, DEFAULT_SETTINGS);

function handlers() {
  return { onChange: jest.fn(), onSave: jest.fn(), onMore: jest.fn(), onCancel: jest.fn() };
}

test('varsayılan süre seçili gelir ve yazı boşken kaydet kapalıdır', async () => {
  const h = handlers();
  await render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} />);
  expect(screen.getByTestId('duration-30')).toBeSelected();
  expect(screen.getByTestId('duration-60')).not.toBeSelected();
  expect(screen.getByTestId('entry-save')).toBeDisabled();
  expect(screen.getByText('16:30')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('entry-save'));
  expect(h.onSave).not.toHaveBeenCalled();
});

test('yazı yazmak taslağı günceller', async () => {
  const h = handlers();
  await render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} />);
  await fireEvent.changeText(screen.getByTestId('entry-text'), 'İlhan abi');
  expect(h.onChange).toHaveBeenCalledWith({ ...base, text: 'İlhan abi' });
});

test('süre düğmesi tek dokunuşla süreyi değiştirir', async () => {
  const h = handlers();
  await render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} />);
  await fireEvent.press(screen.getByTestId('duration-60'));
  expect(h.onChange).toHaveBeenCalledWith({ ...base, durationMinutes: 60 });
});

test('saate dokununca adım düğmeleri çıkar ve saati 5 dk ilerletir', async () => {
  const h = handlers();
  await render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} />);
  expect(screen.queryByText('+5 dk')).toBeNull();
  await fireEvent.press(screen.getByTestId('entry-time'));
  await fireEvent.press(screen.getByText('+5 dk'));
  expect(h.onChange).toHaveBeenCalledWith({ ...base, startMinutes: 995 });
});

test('"diğer" süreyi adım adım ayarlatır ve seçili süreyi yazıyla gösterir', async () => {
  const h = handlers();
  await render(<EntryBar draft={{ ...base, durationMinutes: 75 }} suggestions={[]} conflicts={[]} {...h} />);
  expect(screen.getByTestId('duration-other')).toBeSelected();
  await fireEvent.press(screen.getByTestId('duration-other'));
  expect(screen.getByText(/1 sa 15 dk/)).toBeTruthy();
  await fireEvent.press(screen.getByText('+5 dk'));
  expect(h.onChange).toHaveBeenCalledWith({ ...base, durationMinutes: 80 });
});

test('öneri seçilince yazı ve süre birlikte gelir', async () => {
  const h = handlers();
  const s = { text: 'Selin Hanım boya', phone: null, address: null, durationMinutes: 120, firmId: null };
  await render(<EntryBar draft={base} suggestions={[s]} conflicts={[]} {...h} />);
  await fireEvent.press(screen.getByTestId('suggestion-0'));
  expect(h.onChange).toHaveBeenCalledWith(applySuggestion(base, s));
});

test('çakışma uyarısı görünür ama kaydetmeyi engellemez', async () => {
  const h = handlers();
  await render(
    <EntryBar draft={{ ...base, text: 'x' }} suggestions={[]} conflicts={[ap({ text: 'Niyazi kesim' })]} {...h} />,
  );
  expect(screen.getByText(/Bu saatte başka randevu var/)).toBeTruthy();
  expect(screen.getByText(/Niyazi kesim/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('entry-save'));
  expect(h.onSave).toHaveBeenCalledTimes(1);
});

test('klavyenin onay tuşu kaydeder; yazı boşsa kaydetmez', async () => {
  const h = handlers();
  const view = await render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} />);
  await fireEvent(screen.getByTestId('entry-text'), 'submitEditing');
  expect(h.onSave).not.toHaveBeenCalled();
  await view.rerender(<EntryBar draft={{ ...base, text: 'İlhan abi' }} suggestions={[]} conflicts={[]} {...h} />);
  await fireEvent(screen.getByTestId('entry-text'), 'submitEditing');
  expect(h.onSave).toHaveBeenCalledTimes(1);
});

test('vazgeç ve ayrıntı düğmeleri bildirir', async () => {
  const h = handlers();
  await render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} />);
  await fireEvent.press(screen.getByTestId('entry-cancel'));
  await fireEvent.press(screen.getByTestId('entry-more'));
  expect(h.onCancel).toHaveBeenCalledTimes(1);
  expect(h.onMore).toHaveBeenCalledTimes(1);
});

test('Saatsiz düğmesi saatsize geçirir; saatsiz taslakta saat ve süre seçimi gizlenir', async () => {
  const h = handlers();
  const onToggleUntimed = jest.fn();
  const view = await render(
    <EntryBar draft={base} suggestions={[]} conflicts={[]} {...h} onToggleUntimed={onToggleUntimed} />,
  );
  expect(screen.getByTestId('untimed-toggle')).not.toBeSelected();
  await fireEvent.press(screen.getByTestId('untimed-toggle'));
  expect(onToggleUntimed).toHaveBeenCalledTimes(1);

  const untimed = { ...base, startMinutes: null, durationMinutes: null };
  await view.rerender(
    <EntryBar draft={untimed} suggestions={[]} conflicts={[]} {...h} onToggleUntimed={onToggleUntimed} />,
  );
  expect(screen.getByTestId('untimed-toggle')).toBeSelected();
  expect(screen.queryByTestId('duration-30')).toBeNull();
  expect(screen.getByTestId('entry-time')).toHaveTextContent('Saatsiz');
  await fireEvent.press(screen.getByTestId('entry-time'));
  expect(onToggleUntimed).toHaveBeenCalledTimes(2);
});

test('Firmalara ekle yalnızca istenince görünür; dokununca seçilir', async () => {
  const h = handlers();
  const onToggle = jest.fn();
  const draft = { ...base, text: 'Yeni Firma' };
  const view = await render(<EntryBar draft={draft} suggestions={[]} conflicts={[]} {...h} />);
  expect(screen.queryByTestId('add-as-firm')).toBeNull();
  await view.rerender(
    <EntryBar draft={draft} suggestions={[]} conflicts={[]} {...h} addAsFirm={{ selected: false, onToggle }} />,
  );
  expect(screen.getByTestId('add-as-firm')).not.toBeSelected();
  expect(screen.getByText('Firmalara ekle')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('add-as-firm'));
  expect(onToggle).toHaveBeenCalledTimes(1);
  await view.rerender(
    <EntryBar draft={draft} suggestions={[]} conflicts={[]} {...h} addAsFirm={{ selected: true, onToggle }} />,
  );
  expect(screen.getByTestId('add-as-firm')).toBeSelected();
});
