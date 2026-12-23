import { handleRelease, type ReleaseDeps, type ReleaseResult } from './handler.ts';

/** Not JSON at all, which is no more a request than JSON that is not one. */
const NOT_JSON = Symbol('not json');

async function answerTo(req: Request, deps: ReleaseDeps): Promise<ReleaseResult> {
  if (req.method !== 'POST') return { status: 405, body: { error: 'method not allowed' } };
  const payload: unknown = await req.json().catch(() => NOT_JSON);
  try {
    return await handleRelease(req.headers.get('Authorization'), payload, deps);
  } catch {
    // `release_pigeon` was called and did not answer with anything handler.ts
    // knows: a dropped connection, or a pigeonId that is not a uuid. Nobody can
    // say whether a bird left. The underlying text is never told to the caller.
    return { status: 500, body: { error: 'the release could not be completed' } };
  }
}

/** One request to the function, from the first byte to the last. */
export async function respond(req: Request, deps: ReleaseDeps): Promise<Response> {
  const { status, body } = await answerTo(req, deps);
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}
