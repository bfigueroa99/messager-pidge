import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

interface Notice {
  readonly notice_id: number;
  readonly title: string;
  readonly phones: string[];
}

describe('a notice is handed out once', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    // Bob has two phones, and Alice, who wrote to him, one.
    for (const [who, token] of [[fx.bob, 'bob-1'], [fx.bob, 'bob-2'], [fx.alice, 'alice-1']] as const) {
      await asUser(db, who, `select public.register_device($1, 'ios')`, [token]);
    }
    const flight = await release(db, fx, { durationMs: 22 * HOUR });
    await rewind(db, flight, 23 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
  });

  afterEach(async () => {
    await db.close();
  });

  /** As the server does, and not as the owner of the database. */
  async function asServer<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    await db.exec(`set role service_role`);
    try {
      return (await db.query<T>(sql, params)).rows;
    } finally {
      await db.exec(`reset role`);
    }
  }
  const take = (limit = 100) => asServer<Notice>(`select * from public.take_notices($1)`, [limit]);
  const settle = (id: number, wrong: string | null = null) =>
    asServer(`select public.settle_notice($1, $2)`, [id, wrong]);
  const pass = (minutes: number) =>
    db.query(`update push_outbox set scheduled_at = scheduled_at - make_interval(mins => $1)`, [minutes]);
  const titles = (notices: readonly Notice[]) => notices.map((notice) => notice.title).sort();

  it('[M7-02] each notice comes with every phone of whoever it is for', async () => {
    const taken = await take();
    expect(taken.map(({ title, phones }) => [title, phones]).sort()).toEqual([
      ['A pigeon has arrived', ['bob-1', 'bob-2']],
      ['Your pigeon arrived', ['alice-1']],
    ]);
  });

  it('[M7-02] two workers at once never hold the same notice', async () => {
    const [first, second, third] = [await take(1), await take(1), await take(1)];
    expect(titles([...first, ...second])).toEqual(['A pigeon has arrived', 'Your pigeon arrived']);
    expect(third).toEqual([]);
    // PGlite is one connection, so two that overlap cannot be tried here: what keeps
    // them apart is that neither waits for, nor takes, a row the other has in hand.
    const { rows } = await db.query<{ body: string }>(
      `select pg_get_functiondef('public.take_notices(integer)'::regprocedure) as body`,
    );
    expect(rows[0]!.body).toMatch(/for update of o skip locked/);
  });

  it('[M7-02] a worker that stops halfway loses nothing: the notice is handed out again', async () => {
    const taken = await take();
    const told = taken.find((notice) => notice.title === 'Your pigeon arrived')!;
    await settle(told.notice_id);
    // It stopped there. The one it did not settle is held a while, and then is anybody's.
    await pass(1);
    expect(await take()).toEqual([]);
    await pass(2);
    expect(titles(await take())).toEqual(['A pigeon has arrived']);
  });

  it('[M7-02] a notice that cannot be delivered is given up after a few tries', async () => {
    const waits: number[] = [];
    for (let tries = 0; tries < 5; tries++) {
      const taken = await take();
      expect(taken).toHaveLength(2);
      for (const { notice_id } of taken) await settle(notice_id, 'the service did not answer');
      const { rows } = await db.query<{ minutes: number }>(
        `select round(extract(epoch from max(scheduled_at) - now()) / 60)::int as minutes from push_outbox`,
      );
      waits.push(rows[0]!.minutes);
      await pass(waits.at(-1)! + 1);
    }
    expect(waits).toEqual([2, 8, 32, 128, 512]);
    await pass(100_000);
    expect(await take()).toEqual([]);
    const { rows } = await db.query(`select distinct sent_at, attempts, last_error from push_outbox`);
    expect(rows).toEqual([{ sent_at: null, attempts: 5, last_error: 'the service did not answer' }]);
  });

  it('[M7-02] once somebody has been told, a slower worker that says otherwise changes nothing', async () => {
    const [notice] = await take();
    await settle(notice!.notice_id);
    await settle(notice!.notice_id, 'too late');
    await pass(100_000);
    expect((await take()).map((again) => again.notice_id)).not.toContain(notice!.notice_id);
    const { rows } = await db.query(`select last_error from push_outbox where id = $1`, [notice!.notice_id]);
    expect(rows).toEqual([{ last_error: null }]);
  });

  it('[M7-02] a block made after the bird landed still keeps its notice back, from the blocker alone', async () => {
    await asUser(db, fx.bob, `insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [fx.bob, fx.alice]);
    expect(titles(await take())).toEqual(['Your pigeon arrived']);
  });

  it('[M7-02] no client can take, read or settle a notice', async () => {
    for (const sql of [
      `select * from public.take_notices()`,
      `select public.settle_notice(1)`,
      `select * from push_outbox`,
    ]) {
      await expect(asUser(db, fx.bob, sql)).rejects.toThrow(/permission denied/i);
      await expect(asAnon(db, sql)).rejects.toThrow(/permission denied/i);
    }
    expect(await take()).toHaveLength(2);
  });
});
