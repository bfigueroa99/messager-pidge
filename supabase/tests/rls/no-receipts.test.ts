import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, seedUsers, type Fixture } from '../harness';

/**
 * PRODUCT.md §8: "No online presence, no typing indicators, no read receipts
 * beyond arrival." A receipt starts as a column with a time in it, so every
 * time a signed-in client may select is listed here with what it says.
 */
const TIMES_A_CLIENT_CAN_READ = [
  // When a bird of the caller's own last arrived by a route (0034): the arrival §8 allows.
  'atlas.last_flown_at',
  // Their own list of people they no longer hear from (0013).
  'blocks.created_at',
  // A bird's life, as its owner knew it (0012).
  'columbarium.acquired_at',
  'columbarium.arrives_at',
  'columbarium.departs_at',
  'columbarium.died_at',
  'conversations.created_at',
  // Their own phones only: see the second test.
  'devices.created_at',
  'devices.last_seen_at',
  // The flight itself: when it left, is due, and landed.
  'flight_events.occurs_at',
  'flights.arrives_at',
  'flights.created_at',
  'flights.departs_at',
  'flights.landed_at',
  // When a letter of the caller's own landed (0028): the arrival §8 allows.
  'letters.arrives_at',
  // The same times of the caller's own birds, together (0024).
  'loft.arrives_at',
  'loft.departs_at',
  'loft.due_home_at',
  // `delivered_at` is the one receipt §8 allows: arrival.
  'messages.created_at',
  'messages.delivered_at',
  'messages.lost_at',
  'pigeons.acquired_at',
  'pigeons.died_at',
  // The owner's own bird on its way home (0022). A recipient reads no `pigeons`.
  'pigeons.due_home_at',
  'pigeons.home_departs_at',
];

describe('nobody can tell when a letter was read', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M0-32] no table a client can read holds when a letter was read or a person was last active', async () => {
    const { rows } = await db.query<{ column: string }>(
      `select c.relname || '.' || a.attname as column
         from pg_class c
         join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        where c.relnamespace = 'public'::regnamespace
          and c.relkind in ('r', 'v', 'm', 'p')
          and a.atttypid in ('timestamptz'::regtype, 'timestamp'::regtype, 'date'::regtype)
          and has_column_privilege('authenticated', c.oid, a.attnum, 'select')
          -- A table with no select policy shows a client nothing (0003).
          and (c.relkind <> 'r' or exists (
                select 1 from pg_policy p where p.polrelid = c.oid and p.polcmd in ('r', '*')))
        order by 1`,
    );

    expect(rows.map(({ column }) => column)).toEqual(TIMES_A_CLIENT_CAN_READ);
  });

  it('[M0-32] when a phone was last seen is for its owner alone', async () => {
    await db.query(`insert into devices (user_id, expo_push_token, platform) values ($1, 'ExponentPushToken[a]', 'ios')`, [
      fx.alice,
    ]);

    expect(await asUser(db, fx.alice, `select last_seen_at from devices`)).toHaveLength(1);
    expect(await asUser(db, fx.bob, `select last_seen_at from devices`)).toEqual([]);
  });
});
