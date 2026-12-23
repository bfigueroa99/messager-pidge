import { sendNotices, type NoticeDeps } from './handler.ts';

const answer = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * One request to the function. `serverKey` is the service role's: this is for the
 * database's own schedule to call, and nobody else has any business starting it. Without
 * a key to compare with, nobody is let in.
 */
export async function respond(req: Request, serverKey: string, deps: NoticeDeps): Promise<Response> {
  if (req.method !== 'POST') return answer(405, { error: 'method not allowed' });
  if (serverKey === '' || req.headers.get('Authorization') !== `Bearer ${serverKey}`) {
    return answer(401, { error: 'unauthenticated' });
  }
  try {
    return answer(200, await sendNotices(deps));
  } catch {
    // The underlying text is never told to the caller.
    return answer(500, { error: 'not every notice could be seen to' });
  }
}
