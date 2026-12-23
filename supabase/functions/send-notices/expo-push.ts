import type { Fate, Message, NoticeDeps } from './handler.ts';

/** https://docs.expo.dev/push-notifications/sending-notifications/ */
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** The most messages Expo takes in one request. */
const MOST_AT_ONCE = 100;
/** Well inside the two minutes before a notice is handed to somebody else (0036). */
const PATIENCE_MS = 20_000;

/** The part of `fetch` this uses, so that a test can stand in for the network. */
export type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;

function fateOf(ticket: unknown): Fate {
  const { status, message, details } = (ticket ?? {}) as {
    status?: unknown;
    message?: unknown;
    details?: { error?: unknown } | null;
  };
  if (status === 'ok') return 'told';
  if (details?.error === 'DeviceNotRegistered') return 'gone';
  return { wrong: `expo: ${String(details?.error ?? message ?? 'an answer that says nothing')}` };
}

/** Hands messages to Expo, which hands them to Apple and Google. `accessToken` is only
 * for a project that has asked Expo to require one. */
export function expoPush(fetch: Fetch, accessToken?: string): NoticeDeps['push'] {
  const headers: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' };
  if (accessToken) headers['authorization'] = `Bearer ${accessToken}`;

  async function inOneRequest(messages: readonly Message[]): Promise<readonly Fate[]> {
    const all = (wrong: string) => messages.map(() => ({ wrong: `expo: ${wrong}` }));
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(PATIENCE_MS),
      });
      // Expo refuses a request whole, and somebody can register anything as a phone:
      // without this, one of those would silence everybody it was sent along with.
      if (res.status === 400 && messages.length > 1) {
        const half = messages.length >> 1;
        const parts = [messages.slice(0, half), messages.slice(half)];
        return (await Promise.all(parts.map(inOneRequest))).flat();
      }
      if (!res.ok) return all(`status ${res.status}`);
      const { data } = (await res.json()) as { data?: unknown };
      // One ticket for each, in order. With any other number nobody knows whose is whose.
      if (!Array.isArray(data) || data.length !== messages.length) return all('not one answer for each message');
      return data.map(fateOf);
    } catch (error) {
      return all(error instanceof Error ? error.message : 'no answer');
    }
  }

  return async (messages) => {
    const requests: Promise<readonly Fate[]>[] = [];
    for (let i = 0; i < messages.length; i += MOST_AT_ONCE) {
      requests.push(inOneRequest(messages.slice(i, i + MOST_AT_ONCE)));
    }
    return (await Promise.all(requests)).flat();
  };
}
