import type { PGlite } from '@electric-sql/pglite';
import { freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * PRODUCT.md §4, pillar 5: "Three notifications exist: your pigeon arrived,
 * your pigeon did not, and a pigeon is arriving for you." The third is M2-09,
 * blocked on Q-007.
 */
describe('no more than three notifications', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M2-08] a lost bird notifies only its sender', async () => {
    const doomed = await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    await rewind(db, doomed, 23 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    const { rows } = await db.query<{ user_id: string; kind: string }>(
      `select user_id, kind from push_outbox where data ->> 'flight_id' = $1`,
      [doomed],
    );
    expect(rows).toEqual([{ user_id: fx.alice, kind: 'lost' }]);
  });

  it('[M2-08] a fourth notification kind is refused by the database', async () => {
    for (const kind of ['reminder', 'digest', 'streak', 'Arrived']) {
      await expect(
        db.query(`insert into push_outbox (user_id, kind, title, body) values ($1, $2, 't', 'b')`, [fx.bob, kind]),
      ).rejects.toThrow(/push_outbox_kind_is_one_of_three/);
    }
    for (const kind of ['arrived', 'lost', 'arriving']) {
      await db.query(`insert into push_outbox (user_id, kind, title, body) values ($1, $2, 't', 'b')`, [fx.bob, kind]);
    }
  });
});
