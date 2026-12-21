import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { createAppointmentsRepo, type AppointmentsRepo } from '../src/data/appointmentsRepo';
import { createFirmsRepo, type FirmsRepo } from '../src/data/firmsRepo';
import { migrate } from '../src/data/schema';
import { createSettingsRepo, type SettingsRepo } from '../src/data/settingsRepo';
import { AppDataProvider } from '../src/state/AppData';
import { createTestDriver } from './sqljsDriver';

/**
 * Ekranı gerçek depolarla (bellekte SQLite) çizer. `seed` ekran açılmadan önce
 * veri eklemek içindir; dönen depolar ekranın yazdıklarını okumaya yarar.
 */
export async function renderWithData(
  ui: ReactElement,
  seed?: (repos: { appointments: AppointmentsRepo; settings: SettingsRepo; firms: FirmsRepo }) => Promise<void>,
) {
  const driver = await createTestDriver();
  await migrate(driver);
  let n = 0;
  let nowMs = Date.parse('2026-11-01T09:00:00.000Z');
  const deps = { newId: () => `id-${++n}`, now: () => new Date((nowMs += 1000)) };
  const repos = {
    appointments: createAppointmentsRepo(driver, deps),
    settings: createSettingsRepo(driver),
    firms: createFirmsRepo(driver, deps),
  };
  if (seed) await seed(repos);
  await render(
    <AppDataProvider driver={driver} deps={deps}>
      {ui}
    </AppDataProvider>,
  );
  return repos;
}
