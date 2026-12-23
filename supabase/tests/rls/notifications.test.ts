import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * PRODUCT.md §4, pillar 5: "Three notifications exist: your pigeon arrived,
 * your pigeon did not, and a pigeon is arriving for you." All three are told when
 * the bird's moment comes and never before (M2-09, Q-007).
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

  const told = async (flight: string) =>
    (
      await db.query<{ user_id: string; title: string }>(
        `select user_id, title from push_outbox where data ->> 'flight_id' = $1 order by title`,
        [flight],
      )
    ).rows;
  const reap = () => db.query(`select public.resolve_due_flights()`);

  it('[M2-09] when a bird lands its sender and its recipient are each told once', async () => {
    const flight = await release(db, fx, { durationMs: 22 * HOUR });
    await rewind(db, flight, 23 * HOUR);
    await reap();
    await reap();
    // Each their own words, and what the letter says is in neither.
    expect(await told(flight)).toEqual([
      { user_id: fx.bob, title: 'A pigeon has arrived' },
      { user_id: fx.alice, title: 'Your pigeon arrived' },
    ]);
    expect((await db.query(`select 1 from push_outbox where body like '%coffee%' or data::text like '%coffee%'`)).rows).toEqual([]);
  });

  it('[M2-09] until it lands, and if it never does, the recipient is told nothing', async () => {
    const safe = await release(db, fx, { durationMs: 22 * HOUR });
    const doomed = await release(db, fx, { durationMs: 22 * HOUR, outcome: 'died', deathFraction: 0.5 });
    await reap();
    expect([...(await told(safe)), ...(await told(doomed))]).toEqual([]);

    // The doomed one falls first; the other is still out, and says nothing of itself.
    for (const flight of [safe, doomed]) await rewind(db, flight, 12 * HOUR);
    await reap();
    expect(await told(safe)).toEqual([]);
    expect(await told(doomed)).toEqual([{ user_id: fx.alice, title: 'Your pigeon did not arrive' }]);
  });

  it('[M2-09] a bird from someone the recipient has blocked does not announce itself to them', async () => {
    const flight = await release(db, fx, { durationMs: 22 * HOUR });
    await asUser(db, fx.bob, `insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.bob, fx.alice]);
    await rewind(db, flight, 23 * HOUR);
    await reap();
    // The sender's own notice is the same as ever: silence would tell them.
    expect(await told(flight)).toEqual([{ user_id: fx.alice, title: 'Your pigeon arrived' }]);
  });
});
