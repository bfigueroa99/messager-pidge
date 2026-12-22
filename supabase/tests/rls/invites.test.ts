import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, seedUsers, type Fixture } from '../harness';

/**
 * PRODUCT.md §8: "No strangers in v1. Invite-link only. No directory, no
 * discovery, no nearby." An invite is an unguessable token one person makes
 * and exactly one other person redeems; redeeming puts the two in one
 * conversation (the existing `dm_key`). Nobody can list or read invites —
 * only the two functions touch the table.
 */
describe('invite links: the only way two people meet', () => {
  let db: PGlite;
  let fx: Fixture;
  let dana: string;
  let eli: string;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    const mk = async (handle: string) => {
      const { rows } = await db.query<{ id: string }>(
        `insert into auth.users (email) values ($1) returning id`,
        [`${handle}@example.test`],
      );
      const id = rows[0]!.id;
      await asUser(db, id, `select public.open_loft($1, $2, array['Wren','Sparrow','Ash'])`, [handle, handle]);
      return id;
    };
    dana = await mk('dana');
    eli = await mk('eli');
  });

  afterEach(async () => {
    await db.close();
  });

  const invite = async (uid: string): Promise<string> =>
    (await asUser<{ token: string }>(db, uid, `select public.create_invite() as token`))[0]!.token;
  const redeem = async (uid: string, token: string): Promise<string> =>
    (await asUser<{ id: string }>(db, uid, `select public.redeem_invite($1) as id`, [token]))[0]!.id;

  it('[M3-05] redeeming an invite joins the two people in one conversation', async () => {
    const token = await invite(dana);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const conversationId = await redeem(eli, token);

    for (const uid of [dana, eli]) {
      const convs = await asUser<{ id: string }>(db, uid, `select id from conversations`);
      expect(convs.map((c) => c.id)).toEqual([conversationId]);
      const members = await asUser<{ user_id: string }>(
        db,
        uid,
        `select user_id from conversation_members where conversation_id = $1 order by user_id`,
        [conversationId],
      );
      expect(members.map((m) => m.user_id)).toEqual([dana, eli].sort());
    }
    // Each now sees the other's profile, as correspondents.
    expect(await asUser(db, eli, `select handle from profiles where id = $1`, [dana])).toEqual([{ handle: 'dana' }]);
  });

  it('[M3-05] an invite redeems once, and never by its own maker', async () => {
    const token = await invite(dana);
    await expect(redeem(dana, token)).rejects.toThrow(/cannot be used/i);
    await redeem(eli, token);
    await expect(redeem(eli, token)).rejects.toThrow(/cannot be used/i);
    await expect(redeem(fx.carol, token)).rejects.toThrow(/cannot be used/i);
    await expect(redeem(eli, 'f'.repeat(64))).rejects.toThrow(/cannot be used/i);
    // Carol, refused, is in no conversation with Dana.
    expect(await asUser(db, fx.carol, `select id from conversations`)).toHaveLength(0);
  });

  it('[M3-05] nobody can list or read another person\'s invites', async () => {
    await invite(dana);
    for (const uid of [dana, eli, fx.carol]) {
      await expect(asUser(db, uid, `select * from invites`)).rejects.toThrow(/permission denied/i);
      await expect(
        asUser(db, uid, `insert into invites (token, inviter_id) values ($1, $2)`, ['a'.repeat(64), uid]),
      ).rejects.toThrow(/permission denied/i);
    }
    await expect(asAnon(db, `select public.create_invite()`)).rejects.toThrow(/permission denied/i);
    await expect(asAnon(db, `select public.redeem_invite($1)`, ['a'.repeat(64)])).rejects.toThrow(/permission denied/i);
  });

  it('[M3-05] a second invite between the same two people reuses their conversation', async () => {
    const first = await redeem(eli, await invite(dana));
    const second = await redeem(dana, await invite(eli));
    expect(second).toBe(first);
    const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from conversations`);
    expect(rows[0]!.n).toBe(2); // the harness's Alice–Bob thread, and this one
  });

  it('[M3-05] a person with no loft can neither make nor redeem an invite', async () => {
    const { rows } = await db.query<{ id: string }>(`insert into auth.users (email) values ('nobody@example.test') returning id`);
    const nobody = rows[0]!.id;
    await expect(invite(nobody)).rejects.toThrow(/loft/i);
    await expect(redeem(nobody, await invite(dana))).rejects.toThrow(/loft/i);
  });

  it('[M3-05] a block either way makes an invite unusable, says nothing more, and does not spend it', async () => {
    const token = await invite(dana);
    await db.query(`insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [dana, eli]);
    await expect(redeem(eli, token)).rejects.toThrow(/^.*this invite cannot be used$/i);
    expect(await asUser(db, eli, `select id from conversations`)).toHaveLength(0);
    // Not spent: someone else can still take it.
    const other = await db.query<{ id: string }>(`insert into auth.users (email) values ('finn@example.test') returning id`);
    await asUser(db, other.rows[0]!.id, `select public.open_loft('finn', 'Finn', array['Wren','Sparrow','Ash'])`);
    await expect(redeem(other.rows[0]!.id, token)).resolves.toBeTruthy();

    const back = await invite(eli);
    await expect(redeem(dana, back)).rejects.toThrow(/cannot be used/i);
  });

  it('[M3-05] tokens are unguessable: no two invites share one', async () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 20; i += 1) tokens.add(await invite(dana));
    expect(tokens.size).toBe(20);
  });
});
