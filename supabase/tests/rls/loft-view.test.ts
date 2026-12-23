import type { PGlite } from '@electric-sql/pglite';
import { dueHomeAtMs } from '../../../packages/flight-sim/src/index';
import { addPigeon, asAnon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;
const OUT = 22 * HOUR;

/** `LoftRow` in `apps/mobile/src/data/loft.ts`; M1-11 wires this query to it. */
interface Row {
  readonly pigeon_id: string;
  readonly name: string;
  readonly is_alive: boolean;
  readonly departs_at: Date | null;
  readonly arrives_at: Date | null;
  readonly due_home_at: Date | null;
}

describe('the loft, as its owner reads it', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const loftOf = (uid: string) => asUser<Row>(db, uid, `select * from loft`);
  const reap = () => db.query(`select public.resolve_due_flights()`);

  it('[M0-34] the time the loft gives does not change when the bird arrives', async () => {
    const wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    const flight = await release(db, fx, { pigeonId: wren, durationMs: OUT });
    await rewind(db, flight, OUT + 1_000);

    const [out] = await loftOf(fx.alice);
    expect(out!.due_home_at).toBeNull();
    const told = dueHomeAtMs({ departsAtMs: out!.departs_at!.getTime(), arrivesAtMs: out!.arrives_at!.getTime() });

    await reap();
    const [back] = await loftOf(fx.alice);
    expect(back).toMatchObject({ departs_at: null, arrives_at: null });
    expect(back!.due_home_at!.getTime()).toBe(told);
  });

  it('[M0-34] a doomed bird\'s line in the loft reads like any other until it falls', async () => {
    const safe = await addPigeon(db, fx.alice, { name: 'Sparrow' });
    const doomed = await addPigeon(db, fx.alice, { name: 'Wren' });
    // One transaction, so both leave at the same instant.
    await db.exec('begin');
    await release(db, fx, { pigeonId: safe, durationMs: OUT });
    const fatal = await release(db, fx, { pigeonId: doomed, durationMs: OUT, outcome: 'died', deathFraction: 0.5 });
    await db.exec('commit');

    const [sparrow, wren] = await loftOf(fx.alice);
    expect(wren).toEqual({ ...sparrow, pigeon_id: doomed, name: 'Wren' });

    await rewind(db, fatal, 0.5 * OUT + 1_000);
    await reap();
    expect((await loftOf(fx.alice)).map((b) => [b.name, b.is_alive])).toEqual([
      ['Sparrow', true],
      ['Wren', false],
    ]);
  });

  it('[M0-34] the loft lists the caller\'s own living birds and nobody else\'s', async () => {
    const wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    await addPigeon(db, fx.alice, { name: 'Rook', isAlive: false, diedAt: '2026-01-01T00:00:00Z' });
    // Wren has flown before: an old flight does not list it twice, nor as out.
    const flight = await release(db, fx, { pigeonId: wren, durationMs: OUT });
    await rewind(db, flight, 50 * HOUR);
    await reap();

    const living = (await loftOf(fx.alice)).filter((b) => b.is_alive);
    expect(living).toEqual([
      { pigeon_id: wren, name: 'Wren', is_alive: true, departs_at: null, arrives_at: null, due_home_at: null },
    ]);
    expect(await loftOf(fx.bob)).toEqual([]);
    await expect(asAnon(db, `select * from loft`)).rejects.toThrow(/permission denied/i);
  });
});
