import type { PGlite } from '@electric-sql/pglite';

import { handleRelease, type ReleaseDeps } from '../../functions/release-pigeon/handler';
import { planFlight } from '../../../packages/flight-sim/src/index';
import { addPigeon, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;
const LAX = { lat: 34.0522, lon: -118.2437 };
const NYC = { lat: 40.7128, lon: -74.006 };

/**
 * What the release function answers when the real `release_pigeon` is behind
 * it. The function tells a refusal by the text the migration raises, so the
 * two are only right together, and only this notices if one of them changes.
 */
describe('what a release is answered', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  function answer(pigeonId: string | null, overrides: Partial<ReleaseDeps> = {}) {
    return handleRelease(
      'Bearer alice',
      { conversationId: fx.conversationId, recipientId: fx.bob, pigeonId, body: 'Over Nebraska.' },
      {
        planFlight,
        now: () => Date.now(),
        generateSeed: () => 42,
        authenticate: async () => fx.alice,
        getLoft: async (userId) => (userId === fx.alice ? LAX : NYC),
        getConversationMemberIds: async () => [fx.alice, fx.bob],
        hasEverReleased: async () => false,
        releasePigeon: async (args) => ({
          flightId: await release(db, fx, { pigeonId: args.pigeonId, durationMs: 22 * HOUR }),
        }),
        getFlightTimes: async () => null,
        ...overrides,
      },
    );
  }

  it('[M5-05] a release the database refuses is a refusal, in words of our own, never a 500', async () => {
    const flying = await addPigeon(db, fx.alice);
    await release(db, fx, { pigeonId: flying, durationMs: 22 * HOUR });

    const dead = await addPigeon(db, fx.alice);
    const last = await release(db, fx, { pigeonId: dead, outcome: 'died', durationMs: 22 * HOUR });
    await rewind(db, last, 23 * HOUR);
    await db.query(`select public.resolve_due_flights()`);

    const bobs = await addPigeon(db, fx.bob);
    const nobodys = '00000000-0000-4000-8000-000000000000';

    const answers = [];
    for (const pigeonId of [flying, dead, bobs, nobodys]) answers.push(await answer(pigeonId));

    expect(answers.map(({ status }) => status)).toEqual([409, 409, 422, 422]);
    // Someone else's bird and no bird at all read the same: which ids are
    // birds is not the caller's to learn.
    expect(answers[2]).toEqual(answers[3]);
    for (const { body } of answers) {
      expect(Object.keys(body)).toEqual(['error']);
      expect(body.error).not.toMatch(/release_pigeon|pigeon/);
    }
  });

  it('[M5-02] a release answers with the times the database wrote down, whatever this function\'s clock says', async () => {
    const wren = await addPigeon(db, fx.alice);
    const read = async (flightId: string) => {
      const { rows } = await db.query<{ departs_at: Date; arrives_at: Date }>(
        `select departs_at, arrives_at from flights where id = $1`,
        [flightId],
      );
      return { departsAtMs: rows[0]!.departs_at.getTime(), arrivesAtMs: rows[0]!.arrives_at.getTime() };
    };
    const { status, body } = await answer(wren, { now: () => Date.now() - 5 * HOUR, getFlightTimes: read });

    expect(status).toBe(200);
    expect(body).toMatchObject(await read(body.flightId as string));
  });
});
