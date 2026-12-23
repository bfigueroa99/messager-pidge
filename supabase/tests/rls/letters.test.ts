import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;
const OUT = 22 * HOUR;

/** `LetterRow` in `apps/mobile/src/data/letters.ts`; M1-11 wires this query to it. */
interface Row {
  readonly flight_id: string;
  readonly sender_name: string;
  readonly arrives_at: Date;
  readonly body: string;
}

describe('the letters that have arrived for somebody', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const lettersOf = (uid: string) => asUser<Row>(db, uid, `select * from letters`);
  const landed = async (body: string, agoMs: number) => {
    const flight = await release(db, fx, { durationMs: OUT, body });
    await rewind(db, flight, OUT + agoMs);
    return flight;
  };

  it('[M4-03] each letter comes with who sent it, newest first, and only to whom it was for', async () => {
    await landed('the second', 2 * HOUR);
    await landed('the first', 5 * HOUR);
    await landed('the third', HOUR);

    // The reaper has not run: the clock is enough.
    expect((await lettersOf(fx.bob)).map((l) => [l.sender_name, l.body])).toEqual([
      ['Alice', 'the third'],
      ['Alice', 'the second'],
      ['Alice', 'the first'],
    ]);
    expect(await lettersOf(fx.alice)).toEqual([]);
    expect(await lettersOf(fx.carol)).toEqual([]);
    await expect(asAnon(db, `select * from letters`)).rejects.toThrow(/permission denied/i);
  });

  it('[M4-03] a bird still in the air or lost is not listed', async () => {
    await release(db, fx, { durationMs: OUT, body: 'still out' });
    const lost = await release(db, fx, { durationMs: OUT, body: 'lost', outcome: 'died', deathFraction: 0.5 });
    // Past the hour it would have landed, before and after the reaper says so.
    await rewind(db, lost, OUT + HOUR);
    expect(await lettersOf(fx.bob)).toEqual([]);
    await db.query(`select public.resolve_due_flights()`);
    expect(await lettersOf(fx.bob)).toEqual([]);
  });

  it('[M4-03] letters from somebody the reader has blocked are not listed', async () => {
    await landed('hello', HOUR);
    await asUser(db, fx.bob, `insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.bob, fx.alice]);
    expect(await lettersOf(fx.bob)).toEqual([]);
  });

  it('[M4-03] nothing in a letter says whether it was read', async () => {
    await landed('hello', HOUR);
    const [letter] = await lettersOf(fx.bob);
    expect(Object.keys(letter!).sort()).toEqual(['arrives_at', 'body', 'flight_id', 'sender_name']);
  });
});
