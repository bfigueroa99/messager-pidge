import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/** What the screen of one sent bird asks once it has left the air (M6-03), over what the
 * migrations already allow. `SentFlightRow` in `apps/mobile/src/data/sent-flight.ts` has
 * these columns, and M1-11 wires this query to it. */
const SENT_FLIGHT_SQL = `
  select f.outcome, f.landed_at, b.died_at,
         f.origin_lat, f.origin_lon, f.dest_lat, f.dest_lon, f.departs_at, f.arrives_at,
         p.display_name as recipient_name, b.name as bird_name
    from flights f
    left join profiles p on p.id = f.recipient_id
    left join pigeons  b on b.id = f.pigeon_id
   where f.id = $1 and f.sender_id = auth.uid()`;

interface Row {
  readonly outcome: string;
  readonly landed_at: Date | null;
  readonly died_at: Date | null;
  readonly departs_at: Date;
  readonly arrives_at: Date;
  readonly recipient_name: string | null;
  readonly bird_name: string | null;
}

describe('what the sender reads of a bird that is no longer in the air', () => {
  let db: PGlite;
  let fx: Fixture;
  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });
  afterEach(async () => {
    await db.close();
  });

  const read = (userId: string, id: string) => asUser<Row>(db, userId, SENT_FLIGHT_SQL, [id]);
  const settle = () => db.query(`select public.resolve_due_flights()`);

  it('[M6-03] a doomed bird and any other read the same until they are settled', async () => {
    const wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    const ash = await addPigeon(db, fx.alice, { name: 'Ash' });
    const doomed = await release(db, fx, { pigeonId: wren, outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    const safe = await release(db, fx, { pigeonId: ash, durationMs: 22 * HOUR });
    await rewind(db, doomed, 10 * HOUR);
    await rewind(db, safe, 10 * HOUR);
    await settle();
    for (const id of [doomed, safe]) {
      expect((await read(fx.alice, id))[0]).toMatchObject({ outcome: 'pending', landed_at: null, died_at: null });
    }
  });

  it('[M6-03] once settled the sender reads when it landed, or when it fell', async () => {
    const wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    const ash = await addPigeon(db, fx.alice, { name: 'Ash' });
    const doomed = await release(db, fx, { pigeonId: wren, outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    const safe = await release(db, fx, { pigeonId: ash, durationMs: 22 * HOUR });
    await rewind(db, doomed, 23 * HOUR);
    await rewind(db, safe, 23 * HOUR);
    await settle();

    const [fell] = await read(fx.alice, doomed);
    expect(fell).toMatchObject({ outcome: 'died', landed_at: null, bird_name: 'Wren', recipient_name: 'Bob' });
    expect(fell!.died_at!.getTime() - fell!.departs_at.getTime()).toBeCloseTo(11 * HOUR, -2);

    const [landed] = await read(fx.alice, safe);
    expect(landed).toMatchObject({ outcome: 'delivered', died_at: null, bird_name: 'Ash' });
    expect(landed!.landed_at).toEqual(landed!.arrives_at);
  });

  it('[M6-03] nobody else reads it by this question, the recipient of a bird that landed included', async () => {
    const safe = await release(db, fx, { durationMs: 22 * HOUR });
    await rewind(db, safe, 23 * HOUR);
    await settle();
    expect(await read(fx.bob, safe)).toEqual([]);
    expect(await read(fx.carol, safe)).toEqual([]);
  });
});
