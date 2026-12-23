import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asAnon, asUser, freshDb, release, seedUsers, type Fixture } from '../harness';

/** PRODUCT.md §6: a person's "first-ever flight never dies". One of them, ever. */
describe('only one bird is ever spared', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const flightsOf = async (uid: string): Promise<number> =>
    (await asUser(db, uid, `select id from flights where sender_id = $1`, [uid])).length;

  /** What `index.ts` asks before a release is planned. */
  const hasReleased = async (uid: string): Promise<boolean> =>
    (await db.query<{ has_released: boolean }>(`select has_released from profiles where id = $1`, [uid])).rows[0]!
      .has_released;

  it('[M0-41] a person whose only flights went with a deleted account is not spared again', async () => {
    expect(await hasReleased(fx.alice)).toBe(false);
    await release(db, fx, { firstEver: true });
    await db.query(`delete from auth.users where id = $1`, [fx.bob]);

    expect(await flightsOf(fx.alice)).toBe(0);
    expect(await hasReleased(fx.alice)).toBe(true);
  });

  it('[M0-41] of two releases planned as a first bird, only one is taken, and the other leaves nothing behind', async () => {
    const wren = await addPigeon(db, fx.alice);
    await release(db, fx, { firstEver: true });
    await expect(release(db, fx, { firstEver: true, pigeonId: wren })).rejects.toThrow(
      'release_pigeon: not the first bird',
    );
    expect(await flightsOf(fx.alice)).toBe(1);

    // Planned again as any other, it goes. Whose first bird it was is each one's own.
    await release(db, fx, { pigeonId: wren });
    await release(db, fx, { senderId: fx.bob, recipientId: fx.alice, firstEver: true });
    expect(await flightsOf(fx.alice)).toBe(2);
    expect(await flightsOf(fx.bob)).toBe(1);
  });

  it('[M0-41] a release that is refused does not spend the first bird', async () => {
    const bobs = await addPigeon(db, fx.bob);
    await expect(release(db, fx, { firstEver: true, pigeonId: bobs })).rejects.toThrow(/does not belong/);
    await expect(release(db, fx, { firstEver: true, body: 'a'.repeat(281) })).rejects.toThrow(/check constraint/i);
    expect(await hasReleased(fx.alice)).toBe(false);
  });

  it('[M0-41] no client can read or change whether a person has released a bird', async () => {
    for (const sql of [`select has_released from profiles`, `update profiles set has_released = false`]) {
      await expect(asUser(db, fx.alice, sql)).rejects.toThrow(/permission denied/i);
      await expect(asAnon(db, sql)).rejects.toThrow(/permission denied/i);
    }
  });
});
