import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/** Everything one user can see of the messaging tables, as stable text. */
async function view(db: PGlite, userId: string): Promise<string> {
  const q = async (sql: string) => JSON.stringify(await asUser(db, userId, sql));
  return [
    await q(`select id, sender_id from messages order by id`),
    await q(`select id, status, outcome from flights order by id`),
    await q(`select message_id, body from message_bodies order by message_id`),
    await q(`select flight_id, kind from flight_events order by flight_id, occurs_at`),
  ].join('\n');
}

async function block(db: PGlite, blocker: string, blocked: string): Promise<void> {
  await asUser(db, blocker, `insert into public.blocks (blocker_id, blocked_id) values ($1, $2)`, [blocker, blocked]);
}

/**
 * PRODUCT.md §9.5: "Blocked senders' birds are simply never seen again, and
 * the sender is not told." Bob blocks Alice.
 */
describe('block is immediate and silent', () => {
  let db: PGlite;
  let fx: Fixture;
  let landed: string;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    landed = await release(db, fx, { outcome: 'delivered', durationMs: 22 * HOUR });
    await rewind(db, landed, 23 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    await release(db, fx, { outcome: 'delivered', durationMs: 22 * HOUR }); // still in the air
    await db.query(
      `insert into flight_events (flight_id, kind, occurs_at) values ($1, 'departure', now() - interval '23 hours')`,
      [landed],
    );
    // And a bird Bob sent Alice, which his block must not hide from him.
    await release(db, fx, { senderId: fx.bob, recipientId: fx.alice, outcome: 'delivered' });
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M2-07] after a block the blocker sees none of the blocked sender\'s flights or notes', async () => {
    // The one that landed; the other is not told of yet (M0-40).
    expect(await asUser(db, fx.bob, `select 1 from flights where sender_id = $1`, [fx.alice])).toHaveLength(1);
    expect(await asUser(db, fx.bob, `select body from message_bodies`)).toHaveLength(2);

    await block(db, fx.bob, fx.alice);

    expect(await asUser(db, fx.bob, `select 1 from flights where sender_id = $1`, [fx.alice])).toHaveLength(0);
    expect(await asUser(db, fx.bob, `select 1 from messages where sender_id = $1`, [fx.alice])).toHaveLength(0);
    expect(await asUser(db, fx.bob, `select 1 from flight_events`)).toHaveLength(0);
    // Only his own note to Alice is left.
    expect(await asUser<{ body: string }>(db, fx.bob, `select body from message_bodies`)).toHaveLength(1);
    expect(await asUser(db, fx.bob, `select 1 from flights where sender_id = $1`, [fx.bob])).toHaveLength(1);
    // Nor can he ask the delivery RPC about a flight id he kept from before.
    expect(
      await asUser<{ ok: boolean }>(db, fx.bob, `select public.flight_delivered_to_recipient($1) as ok`, [landed]),
    ).toEqual([{ ok: false }]);
  });

  it('[M2-07] the body and event guards hold on their own, without the older policies', async () => {
    await block(db, fx.bob, fx.alice);
    // As Bob: every message and flight Alice sent reads as blocked to him,
    // even though RLS hides those rows from him.
    expect(
      await asUser<{ n: number }>(db, fx.bob, `select count(*)::int as n from (select id from public.messages) m`),
    ).toEqual([{ n: 1 }]);
    const ids = await db.query<{ mid: string; fid: string }>(`select m.id as mid, f.id as fid from messages m join flights f on f.message_id = m.id where m.sender_id = $1`, [fx.alice]);
    for (const { mid, fid } of ids.rows) {
      expect(await asUser(db, fx.bob, `select public.message_sender_blocked_by_me($1) as b`, [mid])).toEqual([{ b: true }]);
      expect(await asUser(db, fx.bob, `select public.flight_sender_blocked_by_me($1) as b`, [fid])).toEqual([{ b: true }]);
      expect(await asUser(db, fx.alice, `select public.message_sender_blocked_by_me($1) as b`, [mid])).toEqual([{ b: false }]);
    }
  });

  it('[M2-07] the blocked sender sees exactly what they saw before', async () => {
    const before = await view(db, fx.alice);
    await block(db, fx.bob, fx.alice);
    expect(await view(db, fx.alice)).toBe(before);
    // Nor can she find out: the block row is not hers to read.
    expect(await asUser(db, fx.alice, `select 1 from public.blocks`)).toHaveLength(0);
  });

  it('[M2-07] a bird from a blocked sender lands without a word to the blocker', async () => {
    await block(db, fx.bob, fx.alice);
    const inAir = await asUser<{ id: string }>(db, fx.alice, `select id from flights where sender_id = $1 and status = 'in_flight'`, [fx.alice]);
    await rewind(db, inAir[0]!.id, 23 * HOUR);
    await db.query(`delete from push_outbox`);
    await db.query(`select public.resolve_due_flights()`);
    const { rows } = await db.query(`select kind from push_outbox where user_id = $1`, [fx.bob]);
    expect(rows).toHaveLength(0);
    // Alice's own view of her flight is unchanged: it arrived.
    expect(await asUser<{ status: string }>(db, fx.alice, `select status from flights where id = $1`, [inAir[0]!.id])).toEqual([{ status: 'arrived' }]);
  });

  it('[M2-07] nobody can read or write someone else\'s block', async () => {
    await block(db, fx.bob, fx.alice);
    expect(await asUser(db, fx.carol, `select 1 from public.blocks`)).toHaveLength(0);
    expect(await asUser(db, fx.bob, `select 1 from public.blocks`)).toHaveLength(1);
    // Carol cannot block on Bob's behalf, nor lift Bob's block.
    await expect(
      asUser(db, fx.carol, `insert into public.blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.bob, fx.carol]),
    ).rejects.toThrow();
    await asUser(db, fx.carol, `delete from public.blocks where blocker_id = $1`, [fx.bob]);
    expect(await asUser(db, fx.bob, `select 1 from public.blocks`)).toHaveLength(1);
    // Nobody blocks themselves, and nobody edits a block in place.
    await expect(block(db, fx.bob, fx.bob)).rejects.toThrow();
    await expect(asUser(db, fx.bob, `update public.blocks set blocked_id = $1`, [fx.carol])).rejects.toThrow();
  });
});
