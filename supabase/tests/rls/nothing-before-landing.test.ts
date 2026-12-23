import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * PRODUCT.md §6, and the answer to Q-007: the person written to hears of a bird
 * when it lands. Until then, and for ever if it is lost, no table says there was one.
 */
describe('the recipient sees nothing until a bird lands', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  /** A released bird with an event that has already happened to it. */
  async function send(outcome: 'delivered' | 'died'): Promise<string> {
    const pigeonId = await addPigeon(db, fx.alice);
    const flightId = await release(db, fx, { outcome, durationMs: 22 * HOUR, deathFraction: 0.5, pigeonId });
    await db.query(`insert into flight_events (flight_id, kind, occurs_at) values ($1, 'departure', now() - interval '2 days')`, [flightId]);
    return flightId;
  }

  /** How many rows of each table that speaks of a flight this person can read. */
  async function seenBy(uid: string): Promise<{ flights: number; messages: number; bodies: number; events: number }> {
    const count = async (table: string): Promise<number> =>
      Number((await asUser<{ n: string }>(db, uid, `select count(*) as n from ${table}`))[0]!.n);
    return {
      flights: await count('flights'),
      messages: await count('messages'),
      bodies: await count('message_bodies'),
      events: await count('flight_events'),
    };
  }

  const NOTHING = { flights: 0, messages: 0, bodies: 0, events: 0 };
  const ALL = { flights: 1, messages: 1, bodies: 1, events: 1 };

  it('[M0-40] the recipient of a bird in the air reads no flight, no message and no event of it', async () => {
    const flightId = await send('delivered');
    expect(await seenBy(fx.bob)).toEqual(NOTHING);
    await rewind(db, flightId, 22 * HOUR - 1000);
    expect(await seenBy(fx.bob)).toEqual(NOTHING);
  });

  it('[M0-40] the recipient of a lost bird never reads that there was one', async () => {
    const flightId = await send('died');
    expect(await seenBy(fx.bob)).toEqual(NOTHING);
    // It has fallen, and nobody has written that down yet.
    await rewind(db, flightId, 12 * HOUR);
    expect(await seenBy(fx.bob)).toEqual(NOTHING);
    // It would have landed by now.
    await rewind(db, flightId, 18 * HOUR);
    expect(await seenBy(fx.bob)).toEqual(NOTHING);
    await db.query(`select public.resolve_due_flights()`);
    expect(await seenBy(fx.bob)).toEqual(NOTHING);
  });

  it('[M0-40] once it lands the recipient reads the flight, the message and the note, with the reaper never run', async () => {
    const flightId = await send('delivered');
    await rewind(db, flightId, 22 * HOUR + 1000);
    expect(await seenBy(fx.bob)).toEqual(ALL);
    await db.query(`select public.resolve_due_flights()`);
    expect(await seenBy(fx.bob)).toEqual(ALL);
    expect(await seenBy(fx.carol)).toEqual(NOTHING);
  });

  it('[M0-40] the sender reads what they read before, whatever becomes of the bird', async () => {
    const flightId = await send('died');
    expect(await seenBy(fx.alice)).toEqual(ALL);
    await rewind(db, flightId, 30 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    // The note was not recovered; the rest is the sender's to look back on.
    expect(await seenBy(fx.alice)).toEqual({ ...ALL, bodies: 0 });
  });
});
