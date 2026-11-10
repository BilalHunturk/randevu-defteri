import { createAppointmentsRepo } from '../src/data/appointmentsRepo';
import { migrate } from '../src/data/schema';
import { createSettingsRepo } from '../src/data/settingsRepo';
import { newDraft, type EntryDraft } from '../src/domain/entryDraft';
import { DEFAULT_SETTINGS } from '../src/domain/types';
import { createTestDriver } from './sqljsDriver';

/** Boş bir bellek veritabanı; kimlikler sayaçlı, saat yalnızca clock.advance ile ilerler. */
export async function setup() {
  const db = await createTestDriver();
  await migrate(db);
  let counter = 0;
  let nowMs = Date.parse('2026-11-01T09:00:00.000Z');
  const clock = {
    advance(ms: number) {
      nowMs += ms;
    },
  };
  const repo = createAppointmentsRepo(db, {
    newId: () => `id-${++counter}`,
    now: () => new Date(nowMs),
  });
  const settings = createSettingsRepo(db);
  return { db, repo, settings, clock };
}

export function draft(over: Partial<EntryDraft> = {}): EntryDraft {
  return { ...newDraft('2026-11-10', 990, DEFAULT_SETTINGS), ...over };
}
