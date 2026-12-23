import type { Notice, NoticeDeps } from './handler.ts';

interface Answer<T> {
  readonly data: T | null;
  readonly error: { readonly message: string } | null;
}

/** The part of the service role's client this function uses, so that a test can stand in
 * for it, as in `release-pigeon/queries.ts`. */
export interface Client {
  rpc(name: 'take_notices'): PromiseLike<Answer<readonly Notice[]>>;
  rpc(
    name: 'settle_notice',
    args: { readonly p_notice_id: number; readonly p_error: string | null },
  ): PromiseLike<Answer<unknown>>;
  from(table: 'devices'): { delete(): { eq(column: 'expo_push_token', value: string): PromiseLike<Answer<unknown>> } };
}

/** What did not happen is never taken for done: it rejects. */
function answered<T>({ data, error }: Answer<T>): T | null {
  if (error !== null) throw new Error(error.message);
  return data;
}

export function noticeQueries(client: Client): Pick<NoticeDeps, 'takeNotices' | 'settleNotice' | 'forgetPhone'> {
  return {
    async takeNotices() {
      return answered(await client.rpc('take_notices')) ?? [];
    },
    async settleNotice(noticeId, wrong) {
      answered(await client.rpc('settle_notice', { p_notice_id: noticeId, p_error: wrong }));
    },
    async forgetPhone(token) {
      answered(await client.from('devices').delete().eq('expo_push_token', token));
    },
  };
}
