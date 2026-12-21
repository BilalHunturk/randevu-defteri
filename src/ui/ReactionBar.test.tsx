import { fireEvent, render, screen } from '@testing-library/react-native';

import { ap } from '../../test/factories';
import { ReactionBar } from './ReactionBar';
import { reactionsFor } from './reactionGeometry';

function setup(over: { status?: 'planned' | 'done' | 'noShow' | 'cancelled'; hovered?: number | null } = {}) {
  const h = { onPick: jest.fn(), onClose: jest.fn() };
  const ui = (
    <ReactionBar
      appointment={ap({ text: 'İlhan abi', status: over.status ?? 'planned' })}
      top={300}
      width={400}
      hovered={over.hovered ?? null}
      {...h}
    />
  );
  return { h, ui };
}

test('dört seçeneği adıyla gösterir', async () => {
  await render(setup().ui);
  for (const id of ['noShow', 'done', 'cancelled', 'delete']) expect(screen.getByTestId(`menu-${id}`)).toBeTruthy();
  expect(screen.getByText('Gelmedi')).toBeTruthy();
  expect(screen.getByText('Tamamlandı')).toBeTruthy();
  expect(screen.getByText('İptal')).toBeTruthy();
  expect(screen.getByText('Sil')).toBeTruthy();
});

test('dokunarak seçilir', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByTestId('menu-cancelled'));
  expect(h.onPick).toHaveBeenCalledWith('cancelled');
});

test('parmağın üstünde durduğu seçenek vurgulanır', async () => {
  await render(setup({ hovered: 1 }).ui);
  expect(screen.getByTestId('menu-done')).toBeSelected();
  expect(screen.getByTestId('menu-noShow')).not.toBeSelected();
});

test('randevunun mevcut durumu işaretli görünür', async () => {
  await render(setup({ status: 'cancelled' }).ui);
  // toBeChecked yalnızca onay kutusu rolündeki öğeleri kabul ediyor; durumu doğrudan okuyoruz.
  expect(screen.getByTestId('menu-cancelled').props.accessibilityState.checked).toBe(true);
  expect(screen.getByTestId('menu-done').props.accessibilityState.checked).toBe(false);
});

test('boşluğa dokunmak çubuğu kapatır', async () => {
  const { h, ui } = setup();
  await render(ui);
  await fireEvent.press(screen.getByTestId('menu-backdrop'));
  expect(h.onClose).toHaveBeenCalledTimes(1);
  expect(h.onPick).not.toHaveBeenCalled();
});

test('firma kartında Gelmedi ve İptal yok, Yarına, Bekleyene ve Gün seç var', async () => {
  const onPick = jest.fn();
  await render(
    <ReactionBar
      appointment={ap({ firmId: 'f1' })}
      reactions={reactionsFor(true)}
      top={300}
      width={400}
      hovered={2}
      onPick={onPick}
      onClose={jest.fn()}
    />,
  );
  expect(screen.queryByText('Gelmedi')).toBeNull();
  expect(screen.queryByText('İptal')).toBeNull();
  for (const label of ['Tamamlandı', 'Yarına', 'Bekleyene', 'Gün seç', 'Sil']) expect(screen.getByText(label)).toBeTruthy();
  expect(screen.getByTestId('menu-waiting')).toBeSelected();
  await fireEvent.press(screen.getByTestId('menu-tomorrow'));
  expect(onPick).toHaveBeenCalledWith('tomorrow');
});
