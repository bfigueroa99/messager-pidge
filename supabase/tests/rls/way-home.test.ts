import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;
/** Out, a rest of one hour (ADR-012), and the same way back. */
const OUT = 22 * HOUR;
const ROUND_TRIP = OUT + HOUR + OUT;

describe('a bird is unavailable until it has flown home', () => {
  let db: PGlite;
  let fx: Fixture;
  let wren: string;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    wren = await addPigeon(db, fx.alice, { name: 'Wren' });
  });

  afterEach(async () => {
    await db.close();
  });

  const reap = () => db.query(`select public.resolve_due_flights()`);
  const fly = (homeOutcome: 'delivered' | 'died' = 'delivered') =>
    release(db, fx, { pigeonId: wren, durationMs: OUT, homeOutcome, homeDeathFraction: 0.25 });
  const bird = async () =>
    (
      await db.query<{
        is_alive: boolean;
        in_flight: boolean;
        due_home_at: Date | null;
        home_departs_at: Date | null;
        died_at: Date | null;
        distance_flown_km: number;
        flights_completed: number;
      }>(`select * from pigeons where id = $1`, [wren])
    ).rows[0]!;

  it('[M2-02] a bird that has just delivered a note cannot be released again', async () => {
    const flight = await fly();
    await rewind(db, flight, OUT + 1_000);
    await reap();

    const { rows } = await db.query<{ arrives_at: Date }>(`select arrives_at from flights where id = $1`, [flight]);
    const arrivedAtMs = rows[0]!.arrives_at.getTime();
    const now = await bird();
    expect(now.in_flight).toBe(false);
    expect(now.home_departs_at!.getTime()).toBe(arrivedAtMs + HOUR);
    expect(now.due_home_at!.getTime()).toBe(arrivedAtMs + HOUR + OUT);
    await expect(fly()).rejects.toThrow('that pigeon has not flown home yet');
  });

  it('[M2-02] a bird is released again only once its home leg has landed', async () => {
    const flight = await fly();
    await rewind(db, flight, ROUND_TRIP - 60_000);
    await reap();
    await reap();
    await expect(fly()).rejects.toThrow('that pigeon has not flown home yet');

    await rewind(db, flight, 61_000);
    await reap();
    expect(await bird()).toMatchObject({
      is_alive: true,
      due_home_at: null,
      home_departs_at: null,
      flights_completed: 1,
      // Both ways: it flew them both.
      distance_flown_km: 2 * 3935.8,
    });
    await fly();
    expect((await bird()).in_flight).toBe(true);
  });

  it('[M2-02] a bird that dies on the way home is dead, with its death time set, and listed where it fell', async () => {
    const flight = await fly('died');
    await rewind(db, flight, OUT + HOUR);
    await reap();
    // Until it falls it is due home like any other, and still cannot leave.
    const doomed = await bird();
    expect(doomed.is_alive).toBe(true);
    const fellAtMs = doomed.home_departs_at!.getTime() + 0.25 * OUT;

    await rewind(db, flight, 0.25 * OUT + 1_000);
    await expect(fly()).rejects.toThrow('that pigeon has not flown home yet');
    await reap();

    const dead = await bird();
    expect(dead.is_alive).toBe(false);
    expect(dead.died_at!.getTime()).toBe(fellAtMs - 0.25 * OUT - 1_000);
    expect(dead.distance_flown_km).toBe(3935.8);
    await expect(fly()).rejects.toThrow('that pigeon is dead');

    const [row] = await asUser<Record<string, unknown>>(db, fx.alice, `select * from columbarium`);
    // The route flown the other way: from the recipient's loft to its own.
    expect(row).toMatchObject({
      death_flight_id: flight,
      origin_lat: 40.7128,
      origin_lon: -74.006,
      dest_lat: 34.0522,
      dest_lon: -118.2437,
    });
    const [departs, arrives, died] = [row!.departs_at, row!.arrives_at, row!.died_at].map((d) => (d as Date).getTime());
    expect((died! - departs!) / (arrives! - departs!)).toBeCloseTo(0.25, 9);
  });

  it('[M2-02] the recipient never sees the home leg of a bird that carried to them', async () => {
    const seen = async () => ({
      flights: await asUser(
        db,
        fx.bob,
        `select id, message_id, pigeon_id, origin_lat, dest_lat, distance_km, arrives_at - departs_at as took,
                landed_at, status, outcome from flights`,
      ),
      messages: await asUser(db, fx.bob, `select id, delivered_at is not null as delivered, lost_at from messages`),
      bodies: await asUser(db, fx.bob, `select body from message_bodies`),
      events: await asUser(db, fx.bob, `select kind from flight_events`),
      birds: await asUser(db, fx.bob, `select * from pigeons`),
      lost: await asUser(db, fx.bob, `select * from columbarium`),
      told: (await db.query(`select kind from push_outbox where user_id = $1`, [fx.bob])).rows,
    });

    const flight = await fly('died');
    await rewind(db, flight, OUT + 1_000);
    await reap();
    const onArrival = await seen();
    expect(onArrival.birds).toEqual([]);
    expect(onArrival.told).toEqual([{ kind: 'arrived' }]);

    await rewind(db, flight, ROUND_TRIP);
    await reap();
    expect((await bird()).is_alive).toBe(false);
    expect(await seen()).toEqual(onArrival);
    await expect(asUser(db, fx.bob, `select home_outcome from flight_secrets`)).rejects.toThrow(/permission denied/i);
  });

  it('[M2-02] its owner cannot tell a bird that will fall from one that will not', async () => {
    const seen: unknown[] = [];
    for (const fate of ['delivered', 'died'] as const) {
      wren = await addPigeon(db, fx.alice, { name: 'Wren' });
      const flight = await fly(fate);
      await rewind(db, flight, OUT + HOUR + 0.2 * OUT);
      await reap();
      seen.push(
        await asUser(
          db,
          fx.alice,
          `select is_alive, in_flight, died_at, death_flight_id, flights_completed, distance_flown_km,
                  due_home_at - home_departs_at as way, date_trunc('minute', due_home_at - now()) as left
             from pigeons where id = $1`,
          [wren],
        ),
      );
    }
    expect(seen[0]).toEqual(seen[1]);
  });

  it('[M2-02] after an outage one pass brings a bird all the way home, and a release without a way home is refused', async () => {
    const flight = await fly();
    await rewind(db, flight, ROUND_TRIP + HOUR);
    await reap();
    expect(await bird()).toMatchObject({ is_alive: true, due_home_at: null, flights_completed: 1 });

    await expect(
      db.query(
        `select public.release_pigeon($1,$2,$3,'x',0,0,1,1,157,45,177,1000,1,'delivered', p_pigeon_id => $4)`,
        [fx.conversationId, fx.alice, fx.bob, wren],
      ),
    ).rejects.toThrow('needs its way home');
  });
});
