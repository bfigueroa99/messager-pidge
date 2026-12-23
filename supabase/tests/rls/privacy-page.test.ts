import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, release, seedUsers, type Fixture } from '../harness';

/** What the privacy page says (`apps/mobile/src/ui/copy/privacy.ts`) and no other test
 * already showed. */
describe('what the privacy page says of the database', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M6-08] a letter is stored as it was written, so whoever runs the database could read it', async () => {
    const body = 'The coffee here is bad and I think about you constantly.';
    await release(db, fx, { body });
    // As the owner of the database, with no user signed in.
    expect((await db.query(`select body from message_bodies`)).rows).toEqual([{ body }]);
  });

  it('[M6-08] a person\'s birds are read by nobody else', async () => {
    const birds = (uid: string) => asUser<{ owner_id: string }>(db, uid, `select owner_id from pigeons`);
    await db.query(`insert into pigeons (owner_id, name) values ($1, 'Wren'), ($2, 'Rook')`, [fx.alice, fx.bob]);
    expect((await birds(fx.alice)).every((bird) => bird.owner_id === fx.alice)).toBe(true);
    expect((await birds(fx.alice)).length).toBeGreaterThan(0);
    expect(await birds(fx.carol)).toEqual([]);
  });
});
