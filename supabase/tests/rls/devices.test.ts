import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, seedUsers, type Fixture } from '../harness';

const PHONE = 'ExponentPushToken[one-phone]';

describe('a phone belongs to whoever is signed in on it', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const register = (uid: string, token = PHONE, platform = 'ios') =>
    asUser(db, uid, `select public.register_device($1, $2)`, [token, platform]);

  const owners = async () =>
    (await db.query<{ user_id: string }>(`select user_id from devices order by created_at`)).rows.map((r) => r.user_id);

  it('[M0-33] registering a phone takes its token from whoever had it before', async () => {
    await register(fx.alice);
    await db.query(`update devices set created_at = now() - interval '1 year'`);
    const before = await asUser<{ id: string }>(db, fx.alice, `select id from devices`);

    await register(fx.bob);

    expect(await owners()).toEqual([fx.bob]);
    expect(await asUser(db, fx.alice, `select id from devices`)).toEqual([]);
    // Nothing Bob can read says the phone was ever somebody else's.
    const after = await asUser<{ id: string; is_new: boolean }>(
      db,
      fx.bob,
      `select id, created_at = last_seen_at as is_new from devices`,
    );
    expect(after).toEqual([{ id: expect.not.stringMatching(before[0]!.id), is_new: true }]);
  });

  it('[M0-33] the same phone registered twice is one device, and stays the same one', async () => {
    await register(fx.alice);
    await db.query(`update devices set created_at = '2026-01-01', last_seen_at = '2026-01-01'`);
    const [first] = await asUser<{ id: string }>(db, fx.alice, `select id from devices`);

    await register(fx.alice);
    await register(fx.alice, 'ExponentPushToken[her-tablet]');

    const phones = await asUser(
      db,
      fx.alice,
      `select id, created_at = '2026-01-01' as kept, last_seen_at > created_at as seen
         from devices where expo_push_token = $1`,
      [PHONE],
    );
    expect(phones).toEqual([{ id: first!.id, kept: true, seen: true }]);
    expect(await owners()).toEqual([fx.alice, fx.alice]);
  });

  it('[M0-33] a client cannot write a device row directly, nor read anyone else\'s', async () => {
    await register(fx.alice);

    await expect(
      asUser(db, fx.bob, `insert into devices (user_id, expo_push_token, platform) values ($1, 'x', 'ios')`, [fx.bob]),
    ).rejects.toThrow(/permission denied/i);
    await expect(asUser(db, fx.alice, `update devices set user_id = $1`, [fx.bob])).rejects.toThrow(
      /permission denied/i,
    );
    expect(await asUser(db, fx.bob, `select id from devices`)).toEqual([]);
    await asUser(db, fx.bob, `delete from devices`);
    expect(await owners()).toEqual([fx.alice]);
    await asUser(db, fx.alice, `delete from devices`);
    expect(await owners()).toEqual([]);
  });

  it('[M0-33] nobody signed out can register a phone', async () => {
    await expect(asAnon(db, `select public.register_device('x', 'ios')`)).rejects.toThrow(/permission denied/i);
    await expect(register('00000000-0000-4000-8000-000000000000')).rejects.toThrow(/open a loft first/);
  });
});
