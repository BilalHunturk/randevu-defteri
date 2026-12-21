import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { draft } from '../../test/dbSetup';
import { renderWithData } from '../../test/renderWithData';
import { FirmsScreen } from './FirmsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('../ui/dialogs', () => ({ confirmAction: jest.fn(), notify: jest.fn() }));

test('firmalar son gidişle listelenir, arama süzer', async () => {
  await renderWithData(<FirmsScreen />, async ({ firms, appointments }) => {
    const a = await firms.create({ name: 'Firma A', phone: null, address: null, note: null, monthly: true });
    await firms.create({ name: 'Bakkal B', phone: null, address: null, note: null, monthly: false });
    const visit = await appointments.create(draft({ date: '2026-11-12', text: 'Firma A', firmId: a.id }));
    await appointments.update(visit.id, { status: 'done' });
  });
  expect(await screen.findByText('Firma A')).toBeTruthy();
  expect(screen.getByText('son gidiş: 12 Kas')).toBeTruthy();
  expect(screen.getByText('hiç gidilmedi')).toBeTruthy();
  expect(screen.getAllByText('aylık')).toHaveLength(1);

  await fireEvent.changeText(screen.getByTestId('firm-search'), 'bakkal');
  await waitFor(() => expect(screen.queryByText('Firma A')).toBeNull());
  expect(screen.getByText('Bakkal B')).toBeTruthy();
});
