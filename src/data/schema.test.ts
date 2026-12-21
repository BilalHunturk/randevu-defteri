import { createTestDriver } from '../../test/sqljsDriver';
import { createAppointmentsRepo } from './appointmentsRepo';
import { migrate } from './schema';

const deps = { newId: () => 'n', now: () => new Date('2026-12-21T09:00:00.000Z') };

test('1. sürüm veritabanındaki randevular 2. sürüme kayıpsız geçer', async () => {
  const db = await createTestDriver();
  await migrate(db, 1);
  await db.run(
    `INSERT INTO appointments (id, date, start_minutes, duration_minutes, text, search_text, phone, address, price, status, created_at, updated_at, deleted_at)
     VALUES ('x', '2026-11-10', 990, 30, 'İlhan abi', 'ilhan abi', '0555', NULL, 250, 'done', '2026-11-01T09:00:00.000Z', '2026-11-02T09:00:00.000Z', NULL),
            ('y', '2026-11-11', 600, 60, 'Silinen', 'silinen', NULL, NULL, NULL, 'planned', '2026-11-01T09:00:00.000Z', '2026-11-03T09:00:00.000Z', '2026-11-03T09:00:00.000Z')`,
  );
  await migrate(db);

  const repo = createAppointmentsRepo(db, deps);
  expect(await repo.get('x')).toEqual({
    id: 'x',
    date: '2026-11-10',
    startMinutes: 990,
    durationMinutes: 30,
    text: 'İlhan abi',
    phone: '0555',
    address: null,
    price: 250,
    status: 'done',
    firmId: null,
    isDraft: false,
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-11-02T09:00:00.000Z',
    deletedAt: null,
  });
  expect((await repo.exportAll()).map((a) => [a.id, a.deletedAt])).toEqual([
    ['x', null],
    ['y', '2026-11-03T09:00:00.000Z'],
  ]);
  expect(await repo.search('ilhan')).toHaveLength(1);
  expect((await db.all<{ user_version: number }>('PRAGMA user_version'))[0].user_version).toBe(2);

  await migrate(db);
  expect(await repo.exportAll()).toHaveLength(2);
  expect(await db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'firms'")).toHaveLength(1);
});
