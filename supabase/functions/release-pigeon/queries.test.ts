import { releaseQueries, type Client } from './queries';

type Reply = { data: unknown; error: { message: string; code?: string; status?: number } | null };

const DOWN: Reply = { data: null, error: { message: 'connection terminated unexpectedly' } };
const NO_ROW: Reply = { data: null, error: null };

/** A client that gives every query the same reply, as supabase-js does: it never rejects. */
function clientThatSays(reply: Reply): Client {
  const matching = Object.assign(Promise.resolve(reply), { maybeSingle: () => Promise.resolve(reply) });
  return {
    auth: { getUser: () => Promise.resolve(reply) },
    from: () => ({ select: () => ({ eq: () => matching }) }),
    rpc: () => Promise.resolve(reply),
  } as unknown as Client;
}

describe('what the release function asks before it lets a bird go', () => {
  it('[M0-43] a query that errors is never read as an answer, for each of the four asked before a release', async () => {
    const queries = releaseQueries(clientThatSays(DOWN));
    await expect(queries.authenticate('Bearer token')).rejects.toThrow('connection terminated');
    await expect(queries.getConversationMemberIds('convo-1')).rejects.toThrow('connection terminated');
    await expect(queries.getLoft('user-1')).rejects.toThrow('connection terminated');
    await expect(queries.hasEverReleased('user-1')).rejects.toThrow('connection terminated');
  });

  it('[M0-43] no row is still an answer: no loft, nobody in the conversation', async () => {
    const queries = releaseQueries(clientThatSays(NO_ROW));
    expect(await queries.getLoft('user-1')).toBeNull();
    expect(await queries.getConversationMemberIds('convo-1')).toEqual([]);
    expect(await queries.getFlightTimes('flight-1')).toBeNull();
  });

  it('[M0-43] an id that could not be anybody finds nothing, and is not an outage', async () => {
    const reply = { data: null, error: { message: 'invalid input syntax for type uuid: "x"', code: '22P02' } };
    expect(await releaseQueries(clientThatSays(reply)).getConversationMemberIds('x')).toEqual([]);
  });

  it('[M0-43] a token the auth server refuses is nobody, and one it could not look at is not', async () => {
    const authSays = (status?: number) =>
      releaseQueries(clientThatSays({ data: { user: null }, error: { message: 'no', status } })).authenticate('Bearer t');
    expect(await authSays(401)).toBeNull();
    expect(await authSays(403)).toBeNull();
    await expect(authSays(429)).rejects.toThrow('no');
    await expect(authSays(503)).rejects.toThrow('no');
    await expect(authSays(undefined)).rejects.toThrow('no');
    expect(await releaseQueries(clientThatSays(DOWN)).authenticate(null)).toBeNull();
    expect(await releaseQueries(clientThatSays(DOWN)).authenticate('Bearer ')).toBeNull();
  });

  it('[M0-43] what the database says is read as it was before', async () => {
    const profile = { home_lat: 34.0522, home_lon: -118.2437, has_released: false };
    expect(await releaseQueries(clientThatSays({ data: profile, error: null })).getLoft('u')).toEqual({
      lat: 34.0522,
      lon: -118.2437,
    });
    expect(await releaseQueries(clientThatSays({ data: profile, error: null })).hasEverReleased('u')).toBe(false);
    const nowhere = { ...profile, home_lat: null, home_lon: null };
    expect(await releaseQueries(clientThatSays({ data: nowhere, error: null })).getLoft('u')).toBeNull();
    const members = [{ user_id: 'a' }, { user_id: 'b' }];
    expect(await releaseQueries(clientThatSays({ data: members, error: null })).getConversationMemberIds('c')).toEqual([
      'a',
      'b',
    ]);
    const user = { data: { user: { id: 'sender-1' } }, error: null };
    expect(await releaseQueries(clientThatSays(user)).authenticate('Bearer t')).toBe('sender-1');
  });
});
