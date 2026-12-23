import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, release, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * INV-5: "No client can learn whether a bird survives before the moment it
 * resolves. Enforced by RLS gated on now()." `flights` hid the outcome
 * ('pending') but still showed two columns that give it away:
 *
 *   resolve_at — min(arrives_at, death_at). For a doomed bird it is earlier
 *                than arrives_at, and it is the moment of death.
 *   seed       — the per-flight seed the engine rolls the fate from
 *                (plan.ts: `streamFor(seed, 'survival')() >= pDeath`).
 *
 * Both are now readable only by the server (security definer functions and
 * the service role), never by a signed-in client.
 */
describe('a flight in the air does not give its fate away through its columns', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M0-21] neither party can read resolve_at, which is the moment of death for a doomed bird', async () => {
    await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    for (const uid of [fx.alice, fx.bob]) {
      await expect(asUser(db, uid, `select resolve_at from flights`)).rejects.toThrow(/permission denied/i);
      await expect(asUser(db, uid, `select resolve_at < arrives_at as early from flights`)).rejects.toThrow(/permission denied/i);
    }
  });

  it('[M0-21] neither party can read the seed the fate is rolled from', async () => {
    await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR });
    for (const uid of [fx.alice, fx.bob]) {
      await expect(asUser(db, uid, `select seed from flights`)).rejects.toThrow(/permission denied/i);
    }
  });

  it('[M0-21] the sender still reads everything the flight screen draws, and a doomed bird looks like any other', async () => {
    await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    const read = (uid: string) =>
      asUser<{ status: string; outcome: string; hours: number }>(
        db,
        uid,
        `select origin_lat, origin_lon, dest_lat, dest_lon, origin_label, dest_label, distance_km,
                initial_bearing_deg, departs_at, effective_speed_kmh, landed_at, sim_version,
                status, outcome, round(extract(epoch from (arrives_at - departs_at)) / 3600) as hours
           from flights`,
      );
    const rows = await read(fx.alice);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.status).toBe('in_flight');
    expect(rows[0]!.outcome).toBe('pending');
    expect(Number(rows[0]!.hours)).toBe(22);
    // The recipient is not told that it is in the air (M0-40).
    expect(await read(fx.bob)).toEqual([]);
  });

  it('[M0-21] select * from flights is refused to a client, so no client pulls the secret columns by accident', async () => {
    await release(db, fx, { durationMs: 22 * HOUR });
    await expect(asUser(db, fx.alice, `select * from flights`)).rejects.toThrow(/permission denied/i);
  });
});
