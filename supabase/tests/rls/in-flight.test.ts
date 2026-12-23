import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * What the "in the air" list reads (M5-02), as one query over what the
 * migrations already allow: no view, no policy and no column was added for it.
 * `InFlightRow` in `apps/mobile/src/data/in-flight.ts` has these columns, and
 * M1-11 wires this query to it.
 */
const IN_FLIGHT_SQL = `
  select f.id, f.origin_lat, f.origin_lon, f.dest_lat, f.dest_lon,
         f.distance_km, f.initial_bearing_deg, f.effective_speed_kmh, f.sim_version,
         f.departs_at, f.arrives_at,
         p.display_name as recipient_name, b.name as bird_name
    from flights f
    left join profiles p on p.id = f.recipient_id
    left join pigeons  b on b.id = f.pigeon_id
   where f.sender_id = auth.uid() and f.status = 'in_flight' and f.arrives_at > now()
   order by f.arrives_at`;

interface Row {
  readonly id: string;
  readonly recipient_name: string | null;
  readonly bird_name: string | null;
}

describe('the birds a person has in the air', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const list = (userId: string) => asUser<Row>(db, userId, IN_FLIGHT_SQL);

  it('[M5-02] the sender reads each bird by its name and who it is for, the next to land first', async () => {
    const wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    const slow = await release(db, fx, { pigeonId: wren, durationMs: 30 * HOUR });
    const quick = await release(db, fx, { durationMs: 2 * HOUR });

    const rows = await list(fx.alice);
    expect(rows.map((r) => [r.id, r.bird_name, r.recipient_name])).toEqual([
      [quick, null, 'Bob'],
      [slow, 'Wren', 'Bob'],
    ]);
  });

  it('[M5-02] a bird on its way to someone is not in their list, nor in a stranger\'s', async () => {
    await release(db, fx, { durationMs: 22 * HOUR });
    expect(await list(fx.bob)).toEqual([]);
    expect(await list(fx.carol)).toEqual([]);
  });

  it('[M5-02] a doomed bird reads exactly like any other until it falls, and then is gone', async () => {
    const doomed = await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    expect((await list(fx.alice)).map((r) => r.id)).toEqual([doomed]);

    await rewind(db, doomed, 12 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    expect(await list(fx.alice)).toEqual([]);
  });

  it('[M5-02] the sender\'s list does not change when the recipient blocks them', async () => {
    await release(db, fx, { durationMs: 22 * HOUR });
    const before = await list(fx.alice);
    expect(before).toHaveLength(1);
    await asUser(db, fx.bob, `insert into public.blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.bob, fx.alice]);
    expect(await list(fx.alice)).toEqual(before);
  });
});
