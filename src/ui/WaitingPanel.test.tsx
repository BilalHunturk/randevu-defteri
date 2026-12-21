import { fireEvent, render, screen } from '@testing-library/react-native';

import { firm } from '../../test/factories';
import { WaitingPanel } from './WaitingPanel';

const items = [
  { firm: firm({ id: 'f1', name: 'Firma A' }), lastVisit: '2026-10-12', reason: 'monthly' as const },
  { firm: firm({ id: 'f2', name: 'Bakkal B', monthly: false }), lastVisit: null, reason: 'manual' as const },
];

function handlers() {
  return { onToggle: jest.fn(), onOpenFirm: jest.fn(), onStartDrag: jest.fn() };
}

test('sekme sayıyı gösterir, açılınca satırlar son gidişle görünür', async () => {
  const h = handlers();
  const view = await render(<WaitingPanel items={items} open={false} {...h} />);
  expect(screen.getByTestId('waiting-tab')).toHaveTextContent(/2$/);
  expect(screen.queryByTestId('waiting-f1')).toBeNull();
  await fireEvent.press(screen.getByTestId('waiting-tab'));
  expect(h.onToggle).toHaveBeenCalledTimes(1);

  await view.rerender(<WaitingPanel items={items} open {...h} />);
  expect(screen.getByText('Firma A')).toBeTruthy();
  expect(screen.getByText('son gidiş: 12 Eki')).toBeTruthy();
  expect(screen.getByText('hiç gidilmedi')).toBeTruthy();
  expect(screen.getAllByText('aylık')).toHaveLength(1);
});

test('kısa dokunuş firmayı açar, uzun basış sürüklemeyi başlatır', async () => {
  const h = handlers();
  await render(<WaitingPanel items={items} open {...h} />);
  await fireEvent.press(screen.getByTestId('waiting-f2'));
  expect(h.onOpenFirm).toHaveBeenCalledWith('f2');
  await fireEvent(screen.getByTestId('waiting-f1'), 'longPress', { nativeEvent: { pageX: 300, pageY: 400 } });
  expect(h.onStartDrag).toHaveBeenCalledWith(items[0].firm, 300, 400);
});
