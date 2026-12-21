import { fireEvent, render, screen } from '@testing-library/react-native';

import { UndoBar } from './UndoBar';

test('mesajı gösterir ve Geri al bildirir', async () => {
  const onUndo = jest.fn();
  await render(<UndoBar message="İptal edildi" onUndo={onUndo} />);
  expect(screen.getByText('İptal edildi')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('undo-button'));
  expect(onUndo).toHaveBeenCalledTimes(1);
});

test('geri alma yoksa yalnızca mesaj görünür', async () => {
  await render(<UndoBar message="Hazırlanacak firma yok" />);
  expect(screen.getByText('Hazırlanacak firma yok')).toBeTruthy();
  expect(screen.queryByTestId('undo-button')).toBeNull();
});
