import { expoPush, type Fetch } from './expo-push';
import { sendNotices, titleOf, type Message, type Notice, type NoticeDeps } from './handler';
import { noticeQueries, type Client } from './queries';
import { respond } from './respond';

const notice = (over: Partial<Notice>): Notice => ({
  notice_id: 1,
  kind: 'arrived',
  title: 'A pigeon has arrived',
  body: 'It carried something for you.',
  data: { flight_id: 'f' },
  phones: ['phone-1'],
  bird: null,
  writer: 'Ana',
  ...over,
});
const message = (to: string): Message => ({ to, title: 't', body: 'b', data: {} });
const OK = { status: 'ok', id: 'x' };
const GONE = { status: 'error', message: 'no such phone', details: { error: 'DeviceNotRegistered' } };
const reply = (status: number, body: unknown = {}) => ({ ok: status < 400, status, json: async () => body });

/** Expo, with an answer for each message it is given. */
const expo = (ticket: (to: string) => unknown) =>
  jest.fn<ReturnType<Fetch>, Parameters<Fetch>>(async (_url, { body }) =>
    reply(200, { data: (JSON.parse(body) as Message[]).map(({ to }) => ticket(to)) }),
  );

function deps(notices: readonly Notice[], fetch: Fetch) {
  return {
    takeNotices: async () => notices,
    push: expoPush(fetch),
    forgetPhone: jest.fn(async (_token: string) => undefined),
    settleNotice: jest.fn(async (_id: number, _wrong: string | null) => undefined),
  };
}

describe('the notices leave', () => {
  it('[M7-03] each says what PRODUCT.md §5 has it say, and names nobody it cannot', () => {
    expect(titleOf(notice({}))).toBe('A pigeon has arrived from Ana.');
    expect(titleOf(notice({ kind: 'lost', writer: null, bird: 'Wren' }))).toBe('Wren did not arrive.');
    expect(titleOf(notice({ writer: null, bird: 'Wren' }))).toBe('Wren arrived.');
    expect(titleOf(notice({ writer: null }))).toBe('A pigeon has arrived');
  });

  it('[M7-03] a phone that is gone is forgotten, and the others still hear', async () => {
    const d = deps(
      [notice({ phones: ['old', 'new'] }), notice({ notice_id: 2, phones: ['theirs'] }), notice({ notice_id: 3, phones: ['older'] })],
      expo((to) => (to.startsWith('old') ? GONE : OK)),
    );
    expect(await sendNotices(d)).toEqual({ taken: 3, notTold: 0 });
    expect(d.forgetPhone.mock.calls).toEqual([['old'], ['older']]);
    // The last of them has no phone left, so there is nobody to try again for.
    expect(d.settleNotice.mock.calls).toEqual([[1, null], [2, null], [3, null]]);
  });

  it('[M7-03] when the service does not answer, nothing is marked as told and no phone is forgotten', async () => {
    const silences: [Fetch, string][] = [
      [async () => Promise.reject(new Error('timed out')), 'expo: timed out'],
      [async () => reply(503), 'expo: status 503'],
      [async () => reply(429), 'expo: status 429'],
      [async () => reply(200, { data: [OK] }), 'expo: not one answer for each message'],
      [async () => reply(200, {}), 'expo: not one answer for each message'],
    ];
    for (const [fetch, wrong] of silences) {
      const d = deps([notice({}), notice({ notice_id: 2 })], fetch);
      expect(await sendNotices(d)).toEqual({ taken: 2, notTold: 2 });
      expect(d.settleNotice.mock.calls).toEqual([[1, wrong], [2, wrong]]);
      expect(d.forgetPhone).not.toHaveBeenCalled();
    }
  });

  it('[M7-03] a notice that one phone took is told, and one that none took is tried again', async () => {
    const TOO_FAST = { status: 'error', message: 'slow down', details: { error: 'MessageRateExceeded' } };
    const d = deps(
      [notice({ phones: ['a', 'busy'] }), notice({ notice_id: 2, phones: ['busy'] }), notice({ notice_id: 3, phones: ['odd'] })],
      expo((to) => ({ a: OK, busy: TOO_FAST, odd: null })[to]),
    );
    await sendNotices(d);
    expect(d.settleNotice.mock.calls).toEqual([
      [1, null],
      [2, 'expo: MessageRateExceeded'],
      [3, 'expo: an answer that says nothing'],
    ]);
  });

  it('[M7-03] what is no phone at all does not silence the people it was sent along with', async () => {
    const fetch: Fetch = async (_url, { body }) => {
      const sent = JSON.parse(body) as Message[];
      return sent.some(({ to }) => to === 'junk') ? reply(400) : reply(200, { data: sent.map(() => OK) });
    };
    const fates = await expoPush(fetch)(['a', 'b', 'junk', 'c', 'd'].map(message));
    expect(fates).toEqual(['told', 'told', { wrong: 'expo: status 400' }, 'told', 'told']);
  });

  it('[M7-03] no request carries more than Expo takes, and nobody is asked when there is nobody to tell', async () => {
    const fetch = expo(() => OK);
    expect(await expoPush(fetch)(Array.from({ length: 250 }, (_, i) => message(`p${i}`)))).toHaveLength(250);
    expect(fetch.mock.calls.map(([, { body }]) => (JSON.parse(body) as unknown[]).length)).toEqual([100, 100, 50]);
    expect(fetch.mock.calls[0]![1].headers).not.toHaveProperty('authorization');

    fetch.mockClear();
    const d = deps([notice({ phones: [] })], fetch);
    await sendNotices(d);
    expect(fetch).not.toHaveBeenCalled();
    expect(d.settleNotice).toHaveBeenCalledWith(1, null);

    await expoPush(fetch, 'a-token')([message('p')]);
    expect(fetch.mock.calls[0]![1].headers).toHaveProperty('authorization', 'Bearer a-token');
  });

  it('[M7-03] one that cannot be written down does not keep back the others', async () => {
    const d = deps([notice({}), notice({ notice_id: 2 })], expo(() => OK));
    d.settleNotice.mockRejectedValueOnce(new Error('connection terminated'));
    await expect(sendNotices(d)).rejects.toThrow('connection terminated');
    expect(d.settleNotice).toHaveBeenCalledTimes(2);
  });

  it('[M7-03] only the server can start it, and nobody can where there is no key', async () => {
    const takeNotices = jest.fn(async () => []);
    const d: NoticeDeps = { ...deps([], expo(() => OK)), takeNotices };
    const ask = (key: string, authorization?: string, method = 'POST') =>
      respond(new Request('http://loft.test/send-notices', { method, headers: authorization ? { authorization } : {} }), key, d);

    expect((await ask('key')).status).toBe(401);
    expect((await ask('key', 'Bearer somebody')).status).toBe(401);
    expect((await ask('', 'Bearer ')).status).toBe(401);
    expect((await ask('key', 'Bearer key', 'GET')).status).toBe(405);
    expect(takeNotices).not.toHaveBeenCalled();

    const done = await ask('key', 'Bearer key');
    expect([done.status, await done.json()]).toEqual([200, { taken: 0, notTold: 0 }]);
    takeNotices.mockRejectedValueOnce(new Error('relation push_outbox'));
    const down = await ask('key', 'Bearer key');
    expect([down.status, await down.json()]).toEqual([500, { error: 'not every notice could be seen to' }]);
  });

  it('[M7-03] a query that errors is never taken for done', async () => {
    const down = Promise.resolve({ data: null, error: { message: 'connection terminated' } });
    const client = { rpc: () => down, from: () => ({ delete: () => ({ eq: () => down }) }) } as unknown as Client;
    const queries = noticeQueries(client);
    await expect(queries.takeNotices()).rejects.toThrow('connection terminated');
    await expect(queries.settleNotice(1, null)).rejects.toThrow('connection terminated');
    await expect(queries.forgetPhone('p')).rejects.toThrow('connection terminated');
  });
});
