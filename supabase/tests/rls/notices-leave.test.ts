import type { PGlite } from '@electric-sql/pglite';

import { expoPush, type Fetch } from '../../functions/send-notices/expo-push';
import { sendNotices, type Message } from '../../functions/send-notices/handler';
import { noticeQueries, type Client } from '../../functions/send-notices/queries';
import { addPigeon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;
const LETTER = 'the coffee here is bad';

/** The service role's client over the real database, for the three things
 * `noticeQueries` asks of it. Rows come back as JSON, as PostgREST sends them. */
function serverClient(db: PGlite): Client {
  const ask = async (sql: string, params: unknown[]) => {
    await db.exec(`set role service_role`);
    try {
      return { data: (await db.query<{ row: unknown }>(sql, params)).rows.map(({ row }) => row), error: null };
    } catch (error) {
      return { data: null, error: { message: (error as Error).message } };
    } finally {
      await db.exec(`reset role`);
    }
  };
  // PGlite is one connection, and the role is the connection's: one question at a time.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = (sql: string, params: unknown[] = []) => {
    const mine = last.then(() => ask(sql, params));
    last = mine;
    return mine;
  };
  return {
    rpc: (name: string, args?: { p_notice_id: number; p_error: string | null }) =>
      name === 'take_notices'
        ? inTurn(`select to_json(n) as row from public.take_notices() n`)
        : inTurn(`select to_json(public.settle_notice(p_notice_id => $1, p_error => $2)) as row`, [
            args!.p_notice_id,
            args!.p_error,
          ]),
    from: () => ({
      delete: () => ({
        eq: (_column: string, token: string) =>
          inTurn(`delete from public.devices where expo_push_token = $1 returning to_json(id) as row`, [token]),
      }),
    }),
  } as unknown as Client;
}

describe('the notices, from the landing to the phones', () => {
  let db: PGlite;
  let fx: Fixture;
  let sent: Message[];

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    sent = [];
    for (const [who, token] of [[fx.bob, 'bob-1'], [fx.bob, 'bob-2'], [fx.alice, 'alice-1']] as const) {
      await asUser(db, who, `select public.register_device($1, 'ios')`, [token]);
    }
  });

  afterEach(async () => {
    await db.close();
  });

  async function land(name: string, outcome: 'delivered' | 'died'): Promise<void> {
    const pigeonId = await addPigeon(db, fx.alice, { name });
    const flight = await release(db, fx, { durationMs: 22 * HOUR, pigeonId, outcome, body: LETTER });
    await rewind(db, flight, 23 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
  }

  const run = (answer: (sentNow: Message[]) => Awaited<ReturnType<Fetch>>) =>
    sendNotices({
      ...noticeQueries(serverClient(db)),
      push: expoPush(async (_url, { body }) => {
        const now = JSON.parse(body) as Message[];
        sent.push(...now);
        return answer(now);
      }),
    });
  const tickets = (data: unknown[]) => ({ ok: true, status: 200, json: async () => ({ data }) });
  const allTold = (now: Message[]) => tickets(now.map(() => ({ status: 'ok', id: 'x' })));
  const outbox = async () =>
    (await db.query<{ told: boolean; last_error: string | null }>(
      `select sent_at is not null as told, last_error from push_outbox order by id`,
    )).rows;

  it('[M7-03] each of the three notices reaches every phone of whoever it is for, in the words of §5', async () => {
    await land('Wren', 'delivered');
    await land('Sparrow', 'died');
    expect(await run(allTold)).toEqual({ taken: 3, notTold: 0 });
    expect(sent.map(({ to, title, body }) => [to, title, body]).sort()).toEqual([
      ['alice-1', 'Sparrow did not arrive.', 'The note was not recovered.'],
      ['alice-1', 'Wren arrived.', 'The note was handed over.'],
      ['bob-1', 'A pigeon has arrived from Alice.', 'It carried something for you.'],
      ['bob-2', 'A pigeon has arrived from Alice.', 'It carried something for you.'],
    ]);
    expect((await outbox()).every(({ told }) => told)).toBe(true);

    // And once.
    expect(await run(allTold)).toEqual({ taken: 0, notTold: 0 });
  });

  it('[M7-03] nothing in a notice says what a letter held, nor how or where a bird was lost', async () => {
    await land('Wren', 'delivered');
    await land('Sparrow', 'died');
    await run(allTold);
    for (const { data } of sent) expect(Object.keys(data)).toEqual(['flight_id']);
    await db.query(`update push_outbox set sent_at = null, scheduled_at = now(), attempts = 0`);
    const { data: taken } = await serverClient(db).rpc('take_notices');
    expect(taken).toHaveLength(3);
    for (const text of [JSON.stringify(sent), JSON.stringify(taken)]) {
      expect(text).not.toContain(LETTER);
      expect(text).not.toMatch(/hawk|39\.51|97\.16/);
    }
    // Whoever it was for is not told which bird, nor whoever sent it who they are.
    expect(taken!.map(({ bird, writer }) => [bird, writer])).toEqual([
      [null, 'Alice'],
      ['Wren', null],
      ['Sparrow', null],
    ]);
  });

  it('[M7-03] a phone that is no longer registered is forgotten, and the others still hear', async () => {
    await land('Wren', 'delivered');
    const gone = { status: 'error', message: 'no such phone', details: { error: 'DeviceNotRegistered' } };
    await run((now) => tickets(now.map(({ to }) => (to === 'bob-1' ? gone : { status: 'ok', id: 'x' }))));
    const { rows } = await db.query<{ expo_push_token: string }>(`select expo_push_token from devices order by 1`);
    expect(rows.map((row) => row.expo_push_token)).toEqual(['alice-1', 'bob-2']);
    expect((await outbox()).every(({ told }) => told)).toBe(true);
  });

  it('[M7-03] when the service does not answer nothing is told, and it is tried again later', async () => {
    await land('Wren', 'delivered');
    expect(await run(() => ({ ok: false, status: 503, json: async () => ({}) }))).toEqual({ taken: 2, notTold: 2 });
    expect(await outbox()).toEqual([
      { told: false, last_error: 'expo: status 503' },
      { told: false, last_error: 'expo: status 503' },
    ]);
    await db.query(`update push_outbox set scheduled_at = scheduled_at - interval '2 minutes'`);
    expect(await run(allTold)).toEqual({ taken: 2, notTold: 0 });
  });
});
