import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, seedUsers, type Fixture } from '../harness';

describe('who you have blocked', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    await asUser(db, fx.alice, `insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.alice, fx.bob]);
  });

  afterEach(async () => {
    await db.close();
  });

  const blockedBy = (uid: string) => asUser<Record<string, unknown>>(db, uid, `select * from blocked_people`);

  it('[M6-07] who is blocked can be seen by whoever blocked them, by name and with no time', async () => {
    expect(await blockedBy(fx.alice)).toEqual([{ user_id: fx.bob, display_name: 'Bob' }]);
  });

  it('[M6-07] and by nobody else, the blocked person least of all', async () => {
    expect(await blockedBy(fx.bob)).toEqual([]);
    expect(await blockedBy(fx.carol)).toEqual([]);
    await expect(asAnon(db, `select * from blocked_people`)).rejects.toThrow(/permission denied/i);
  });

  it('[M6-07] whoever blocked them can lift it, and nobody else can', async () => {
    const correspondents = () => asUser<{ user_id: string }>(db, fx.alice, `select user_id from correspondents`);
    for (const other of [fx.bob, fx.carol]) {
      await asUser(db, other, `delete from blocks where blocked_id = $1`, [fx.bob]);
    }
    expect(await blockedBy(fx.alice)).toHaveLength(1);
    expect(await correspondents()).toEqual([]);

    await asUser(db, fx.alice, `delete from blocks where blocked_id = $1`, [fx.bob]);
    expect(await blockedBy(fx.alice)).toEqual([]);
    expect(await correspondents()).toEqual([{ user_id: fx.bob }]);
  });
});
