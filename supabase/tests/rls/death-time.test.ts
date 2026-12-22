import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * PRODUCT.md §6: death visibility is "sender only". The reaper wrote the
 * moment of death to `flights.landed_at` and `messages.lost_at`, both readable
 * by the recipient — and position is a pure function of route and time
 * (INV-3), so that moment is also the place. A dead bird never landed: only a
 * delivered one gets a landing time. The sender keeps the moment in their own
 * loft (`pigeons.died_at`, owner-only, the Columbarium's source).
 *
 * Whether the recipient may see `outcome = 'lost'` at all is Q-007's, not this.
 */
describe('a lost bird\'s time of death is the sender\'s alone', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  async function resolveLost(): Promise<string> {
    const pigeonId = await addPigeon(db, fx.alice);
    const flightId = await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5, pigeonId });
    await rewind(db, flightId, 30 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    return flightId;
  }

  it('[M3-01] the recipient of a lost bird cannot read when it fell', async () => {
    await resolveLost();
    const flights = await asUser<{ outcome: string; landed_at: string | null }>(
      db,
      fx.bob,
      `select outcome, landed_at from flights`,
    );
    expect(flights).toHaveLength(1);
    expect(flights[0]!.landed_at).toBeNull();
    const messages = await asUser<{ lost_at: string | null; delivered_at: string | null }>(
      db,
      fx.bob,
      `select lost_at, delivered_at from messages`,
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]!.lost_at).toBeNull();
    expect(messages[0]!.delivered_at).toBeNull();
  });

  it('[M3-01] a lost bird keeps no time of death that anyone in the conversation can read', async () => {
    await resolveLost();
    for (const uid of [fx.alice, fx.bob]) {
      const rows = await asUser<{ any_time: boolean }>(
        db,
        uid,
        `select (f.landed_at is not null or m.lost_at is not null) as any_time
           from flights f join messages m on m.id = f.message_id`,
      );
      expect(rows[0]!.any_time).toBe(false);
    }
  });

  it('[M3-01] the sender still reads when its bird fell, from its own loft', async () => {
    const flightId = await resolveLost();
    const mine = await asUser<{ fell: boolean }>(
      db,
      fx.alice,
      `select died_at is not null and death_flight_id = $1 as fell from pigeons where not is_alive`,
      [flightId],
    );
    expect(mine).toEqual([{ fell: true }]);
    expect(await asUser(db, fx.bob, `select died_at from pigeons where not is_alive`)).toHaveLength(0);
  });

  it('[M3-01] a delivered bird\'s arrival time stays readable to both', async () => {
    const flightId = await release(db, fx, { durationMs: 22 * HOUR });
    await rewind(db, flightId, 30 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    for (const uid of [fx.alice, fx.bob]) {
      const rows = await asUser<{ landed: boolean; delivered: boolean }>(
        db,
        uid,
        `select f.landed_at = f.arrives_at as landed, m.delivered_at = f.arrives_at as delivered
           from flights f join messages m on m.id = f.message_id`,
      );
      expect(rows).toEqual([{ landed: true, delivered: true }]);
    }
  });
});
