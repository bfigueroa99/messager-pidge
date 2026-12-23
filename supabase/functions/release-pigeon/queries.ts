import type { ReleaseDeps } from './handler.ts';
import { toReleaseRpcArgs } from './rpc-args.ts';

/** The part of an answer from the Supabase client that is read here. */
interface Answer<T> {
  readonly data: T | null;
  readonly error: { readonly message: string; readonly code?: string } | null;
}

interface Matching<Row> extends PromiseLike<Answer<readonly Row[]>> {
  maybeSingle(): PromiseLike<Answer<Row>>;
}

/** The part of the service role's client this function uses, so that a test can
 * stand in for it: `index.ts`, which makes the real one, loads only in Deno. */
export interface Client {
  readonly auth: {
    getUser(jwt: string): PromiseLike<{
      readonly data: { readonly user: { readonly id: string } | null };
      readonly error: { readonly message: string; readonly status?: number } | null;
    }>;
  };
  from(table: 'profiles'): { select(columns: string): { eq(column: string, value: string): Matching<ProfileRow> } };
  from(table: 'conversation_members'): {
    select(columns: string): { eq(column: string, value: string): Matching<{ readonly user_id: string }> };
  };
  from(table: 'flights'): { select(columns: string): { eq(column: string, value: string): Matching<FlightRow> } };
  rpc(name: 'release_pigeon', args: ReturnType<typeof toReleaseRpcArgs>): PromiseLike<Answer<unknown>>;
}

interface ProfileRow {
  readonly home_lat: number | null;
  readonly home_lon: number | null;
  readonly has_released: boolean;
}

interface FlightRow {
  readonly departs_at: string;
  readonly arrives_at: string;
}

/** Postgres, about a value that is not a uuid. Nothing has that id, which is an answer. */
const NOT_A_UUID = '22P02';

/** An answer that never came is not made up: it rejects (M0-43). */
function answered<T>({ data, error }: Answer<T>): T | null {
  if (error !== null && error.code !== NOT_A_UUID) throw new Error(error.message);
  return error === null ? data : null;
}

export function releaseQueries(
  client: Client,
): Pick<
  ReleaseDeps,
  'authenticate' | 'getLoft' | 'getConversationMemberIds' | 'hasEverReleased' | 'releasePigeon' | 'getFlightTimes'
> {
  return {
    async authenticate(authorizationHeader) {
      const jwt = (authorizationHeader ?? '').replace(/^Bearer\s+/i, '');
      if (jwt.length === 0) return null;
      const { data, error } = await client.auth.getUser(jwt);
      if (error === null) return data.user?.id ?? null;
      // A 4xx is the auth server's no, but for the one that means "not now".
      // Anything else, or no status at all, is a server that did not answer.
      const status = error.status ?? 0;
      if (status >= 400 && status < 500 && status !== 429) return null;
      throw new Error(error.message);
    },

    async getLoft(userId) {
      const row = answered(
        await client.from('profiles').select('home_lat, home_lon').eq('id', userId).maybeSingle(),
      );
      if (row === null || row.home_lat === null || row.home_lon === null) return null;
      return { lat: row.home_lat, lon: row.home_lon };
    },

    async getConversationMemberIds(conversationId) {
      const rows = answered(
        await client.from('conversation_members').select('user_id').eq('conversation_id', conversationId),
      );
      return (rows ?? []).map((row) => row.user_id);
    },

    async hasEverReleased(userId) {
      const row = answered(await client.from('profiles').select('has_released').eq('id', userId).maybeSingle());
      // Nobody without a profile owns a bird, so nothing hangs on this one.
      return row?.has_released ?? true;
    },

    async releasePigeon(args) {
      const { data, error } = await client.rpc('release_pigeon', toReleaseRpcArgs(args));
      // The message as it came: handler.ts knows a refusal by it.
      if (error !== null) throw new Error(error.message);
      if (typeof data !== 'string') throw new Error('release_pigeon returned no id');
      return { flightId: data };
    },

    async getFlightTimes(flightId) {
      const row = answered(
        await client.from('flights').select('departs_at, arrives_at').eq('id', flightId).maybeSingle(),
      );
      if (row === null) return null;
      return { departsAtMs: Date.parse(row.departs_at), arrivesAtMs: Date.parse(row.arrives_at) };
    },
  };
}
