import { readdirSync, readFileSync } from 'node:fs';

import { noteLength } from '../../../packages/flight-sim/src/index';
import type { ReleaseDeps } from './handler';
import { respond } from './respond';

const LOFT = { lat: 34.0522, lon: -118.2437 };
const BODY = { conversationId: 'c', recipientId: 'recipient-1', pigeonId: 'p', body: 'A note.' };

const down = () => Promise.reject(new Error('connection terminated unexpectedly'));

function deps(overrides: Partial<ReleaseDeps>): ReleaseDeps {
  return {
    planFlight: () => ({
      pub: {
        origin: LOFT,
        destination: LOFT,
        departsAtMs: 0,
        arrivesAtMs: 1,
        distanceKm: 0,
        initialBearingDeg: 0,
        effectiveSpeedKmh: 1,
        simVersion: 1,
      },
      secret: {
        outcome: 'delivered',
        deathAtMs: null,
        deathFraction: null,
        deathPoint: null,
        cause: null,
        resolveAtMs: 1,
      },
    }),
    planHomeLeg: () => null,
    noteLength,
    now: () => 0,
    generateSeed: () => 42,
    authenticate: async () => 'sender-1',
    getLoft: async () => LOFT,
    getConversationMemberIds: async () => ['sender-1', 'recipient-1'],
    hasEverReleased: async () => false,
    releasePigeon: async () => ({ flightId: 'flight-1' }),
    getFlightTimes: async () => null,
    ...overrides,
  };
}

const post = (body: string) => new Request('http://loft.test/release-pigeon', { method: 'POST', body });

describe('one request to the release function', () => {
  it('[M0-43] an outage before the release answers 503, says no bird left, and releases none', async () => {
    const releasePigeon = jest.fn(async () => ({ flightId: 'flight-1' }));
    for (const broken of ['authenticate', 'getConversationMemberIds', 'getLoft', 'hasEverReleased'] as const) {
      const res = await respond(post(JSON.stringify(BODY)), deps({ releasePigeon, [broken]: down }));
      expect([broken, res.status]).toEqual([broken, 503]);
      expect(await res.json()).toEqual({ error: 'the loft could not be asked', released: false });
    }
    expect(releasePigeon).not.toHaveBeenCalled();
  });

  it('[M0-43] a payload that is null, a list, a string or not JSON answers 400', async () => {
    for (const body of ['null', '[]', '"a note"', '{', '']) {
      const res = await respond(post(body), deps({ authenticate: down }));
      expect([body, res.status]).toEqual([body, 400]);
    }
  });

  it('[M0-43] an unknown error from the release itself is still a 500, in words of ours', async () => {
    const res = await respond(post(JSON.stringify(BODY)), deps({ releasePigeon: down }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'the release could not be completed' });
  });

  it('[M0-43] a release that goes through answers 200, and only a POST is a release', async () => {
    const res = await respond(post(JSON.stringify(BODY)), deps({}));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json');
    expect(await res.json()).toMatchObject({ flightId: 'flight-1' });
    expect((await respond(new Request('http://loft.test/release-pigeon'), deps({}))).status).toBe(405);
  });

  // Jest finds a file without its extension and Deno does not, so this would
  // only be known once deployed. A type is erased and never looked for.
  it('[M0-43] what this function loads, it loads by a name Deno can find', () => {
    const files = readdirSync(__dirname).filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
    const loaded = files.flatMap((file) =>
      [...readFileSync(`${__dirname}/${file}`, 'utf8').matchAll(/^import (?!type )[^;]*? from '(\.[^']*)'/gm)].map(
        (found) => found[1]!,
      ),
    );
    expect(loaded).toContain('./rpc-args.ts');
    expect(loaded.filter((name) => !/\.(ts|js)$/.test(name))).toEqual([]);
  });
});
