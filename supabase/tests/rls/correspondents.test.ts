import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, release, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

describe('who you can write to', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    await db.query(`update profiles set home_lat = 40.71, home_lon = -74.0 where id = $1`, [fx.bob]);
  });

  afterEach(async () => {
    await db.close();
  });

  const listFor = (uid: string) => asUser<Record<string, unknown>>(db, uid, `select * from correspondents`);

  /** The only way two people meet: one makes an invite and the other opens it. */
  async function meet(inviter: string, guest: string): Promise<void> {
    const [invite] = await asUser<{ token: string }>(db, inviter, `select public.create_invite() as token`);
    await asUser(db, guest, `select public.redeem_invite($1)`, [invite!.token]);
  }

  it('[M4-01] a person sees each correspondent once, by name and city', async () => {
    await meet(fx.alice, fx.carol);
    // Meeting twice, or writing often, does not list anyone twice.
    await meet(fx.bob, fx.alice);
    await release(db, fx, { durationMs: 22 * HOUR });
    await release(db, fx, { durationMs: 22 * HOUR });

    const list = await listFor(fx.alice);
    expect(list.map((c) => [c.user_id, c.display_name, c.city_label])).toEqual([
      [fx.bob, 'Bob', 'New York, NY'],
      [fx.carol, 'Carol', null],
    ]);
    expect(list[0]!.conversation_id).toBe(fx.conversationId);
  });

  it('[M4-01] a stranger never appears, and neither does someone the caller blocked', async () => {
    expect((await listFor(fx.alice)).map((c) => c.user_id)).toEqual([fx.bob]);
    expect(await listFor(fx.carol)).toEqual([]);
    await expect(asAnon(db, `select * from correspondents`)).rejects.toThrow(/permission denied/i);

    await asUser(db, fx.alice, `insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.alice, fx.bob]);
    expect(await listFor(fx.alice)).toEqual([]);
    // Bob is not told: his list is what it was.
    expect((await listFor(fx.bob)).map((c) => c.user_id)).toEqual([fx.alice]);
  });

  it('[M4-01] the list carries no time a correspondent was last seen or active', async () => {
    const [bob] = await listFor(fx.alice);
    expect(Object.keys(bob!)).toEqual([
      'conversation_id',
      'user_id',
      'display_name',
      'city_label',
      'home_lat',
      'home_lon',
    ]);
    // The loft is the city's own point, never the one that was sent.
    const { rows } = await db.query(`select lat as home_lat, lon as home_lon from cities where name = 'New York'`);
    expect(rows).toEqual([{ home_lat: bob!.home_lat, home_lon: bob!.home_lon }]);
  });
});
