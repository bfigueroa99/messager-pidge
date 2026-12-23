import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asAnon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;
const OUT = 22 * HOUR;

describe('leaving', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const leave = (uid: string) => asUser(db, uid, `select public.delete_my_account()`);
  const reap = () => db.query(`select public.resolve_due_flights()`);
  const bird = async (id: string) =>
    (
      await db.query<{ is_alive: boolean; in_flight: boolean; due_home_at: Date | null }>(
        `select is_alive, in_flight, due_home_at from pigeons where id = $1`,
        [id],
      )
    ).rows[0];

  /** Every row of every table that names this person, wherever it is. */
  async function traces(uid: string): Promise<string[]> {
    const { rows: tables } = await db.query<{ name: string }>(
      `select c.oid::regclass::text as name from pg_class c
        where c.relkind = 'r' and c.relnamespace in ('public'::regnamespace, 'auth'::regnamespace) order by 1`,
    );
    expect(tables.length).toBeGreaterThan(10);
    const found: string[] = [];
    for (const { name } of tables) {
      const { rows } = await db.query(`select 1 from ${name} t where t::text like '%' || $1 || '%'`, [uid]);
      if (rows.length > 0) found.push(name);
    }
    return found;
  }

  it('[M0-37] an account with flights can be deleted, and its letters, loft and birds go with it', async () => {
    const wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    const read = await release(db, fx, { pigeonId: wren, durationMs: OUT, body: 'already read' });
    await rewind(db, read, 3 * OUT);
    await reap();
    await release(db, fx, { pigeonId: wren, durationMs: OUT, body: 'still in the air' });
    await release(db, fx, { senderId: fx.bob, recipientId: fx.alice, body: 'to her' });
    await db.query(`insert into devices (user_id, expo_push_token, platform) values ($1, 'ExponentPushToken[a]', 'ios')`, [
      fx.alice,
    ]);
    await asUser(db, fx.alice, `select public.create_invite()`);
    await asUser(db, fx.carol, `insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.carol, fx.alice]);
    expect((await traces(fx.alice)).length).toBeGreaterThan(8);

    await leave(fx.alice);

    expect(await traces(fx.alice)).toEqual([]);
    for (const table of ['message_bodies', 'flights', 'flight_secrets', 'conversations', 'push_outbox']) {
      expect((await db.query(`select * from ${table}`)).rows).toEqual([]);
    }
    // Nobody else went with her.
    expect((await db.query(`select id from profiles order by handle`)).rows).toEqual([{ id: fx.bob }, { id: fx.carol }]);
  });

  it('[M0-37] a bird on its way from a correspondent still comes home to them', async () => {
    const [out, doomed, returning, free] = [
      await addPigeon(db, fx.bob, { name: 'Wren' }),
      await addPigeon(db, fx.bob, { name: 'Sparrow' }),
      await addPigeon(db, fx.bob, { name: 'Ash' }),
      await addPigeon(db, fx.bob, { name: 'Rook' }),
    ];
    const toAlice = { senderId: fx.bob, recipientId: fx.alice, durationMs: OUT };
    await release(db, fx, { ...toAlice, pigeonId: out });
    await release(db, fx, { ...toAlice, pigeonId: doomed, outcome: 'died' });
    const landed = await release(db, fx, { ...toAlice, pigeonId: returning, homeOutcome: 'died' });
    await rewind(db, landed, OUT + 1_000);
    await reap();
    expect((await bird(returning!))!.due_home_at).not.toBeNull();

    await leave(fx.alice);

    for (const id of [out, doomed, returning, free]) {
      expect(await bird(id!)).toEqual({ is_alive: true, in_flight: false, due_home_at: null });
    }
    // Free to carry another letter, and nobody was told anything.
    await db.query(`insert into conversations (id, dm_key) values ($1, 'b:c')`, ['00000000-0000-4000-8000-000000000001']);
    await release(db, { ...fx, conversationId: '00000000-0000-4000-8000-000000000001' }, {
      ...toAlice,
      recipientId: fx.carol,
      pigeonId: out,
    });
    expect((await db.query(`select * from push_outbox`)).rows).toEqual([]);
  });

  it('[M0-37] a bird out on a letter to somebody else is not brought home', async () => {
    const wren = await addPigeon(db, fx.bob, { name: 'Wren' });
    const old = await release(db, fx, { senderId: fx.bob, recipientId: fx.alice, durationMs: OUT, pigeonId: wren });
    await rewind(db, old, 3 * OUT);
    await reap();
    await db.query(`insert into conversations (id, dm_key) values ($1, 'b:c')`, ['00000000-0000-4000-8000-000000000001']);
    const now = await release(db, { ...fx, conversationId: '00000000-0000-4000-8000-000000000001' }, {
      senderId: fx.bob,
      recipientId: fx.carol,
      pigeonId: wren,
    });

    await leave(fx.alice);

    expect(await bird(wren)).toMatchObject({ is_alive: true, in_flight: true });
    expect((await db.query(`select id from flights`)).rows).toEqual([{ id: now }]);
  });

  it('[M0-37] a bird that had fallen stays fallen, though the reaper had not said so yet', async () => {
    const wren = await addPigeon(db, fx.bob, { name: 'Wren' });
    const fatal = await release(db, fx, {
      senderId: fx.bob, recipientId: fx.alice, durationMs: OUT, pigeonId: wren, outcome: 'died', deathFraction: 0.5,
    });
    await rewind(db, fatal, 0.6 * OUT);

    await leave(fx.alice);

    expect(await bird(wren)).toMatchObject({ is_alive: false });
    expect((await db.query(`select user_id, kind from push_outbox`)).rows).toEqual([{ user_id: fx.bob, kind: 'lost' }]);
    const lost = await asUser(db, fx.bob, `select name, origin_lat, death_flight_id from columbarium`);
    expect(lost).toEqual([{ name: 'Wren', origin_lat: null, death_flight_id: null }]);
  });

  it('[M0-37] an operator deleting the account does the same', async () => {
    await release(db, fx, {});
    await db.query(`delete from auth.users where id = $1`, [fx.bob]);
    expect(await traces(fx.bob)).toEqual([]);
  });

  it('[M0-37] nobody can delete another account, nor any without signing in', async () => {
    await expect(asAnon(db, `select public.delete_my_account()`)).rejects.toThrow(/permission denied/i);
    await expect(asUser(db, fx.carol, `delete from profiles where id = $1 returning id`, [fx.alice])).rejects.toThrow(/permission denied/i);
    await expect(asUser(db, fx.carol, `delete from auth.users`)).rejects.toThrow(/permission denied/i);
    await leave(fx.carol);
    expect((await db.query(`select id from profiles order by handle`)).rows).toEqual([{ id: fx.alice }, { id: fx.bob }]);
  });
});
