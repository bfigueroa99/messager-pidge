import type { PGlite } from '@electric-sql/pglite';

import type { ReleaseArgs } from '../../functions/release-pigeon/handler';
import { toReleaseRpcArgs } from '../../functions/release-pigeon/rpc-args';
import { HOME_REST_MS, planFlight, planHomeLeg, type PlanInput } from '../../../packages/flight-sim/src/index';
import { addPigeon, freshDb, seedUsers, type Fixture } from '../harness';

const LAX = { lat: 34.0522, lon: -118.2437 };
const NYC = { lat: 40.7128, lon: -74.006 };
const SYDNEY = { lat: -33.8688, lon: 151.2093 };
const LONDON = { lat: 51.5074, lon: -0.1278 };
const RELEASED_AT_MS = 1_700_000_000_123;

/**
 * Call `release_pigeon` the way PostgREST does: the arguments arrive as one
 * JSON object, read by `json_to_record` into the types the function declares.
 * A cast from JavaScript's own numbers would hide exactly what this looks for.
 */
async function callAsPostgrest(db: PGlite, args: object): Promise<string> {
  const { rows: params } = await db.query<{ name: string; type: string }>(
    `select a.name, format_type(a.type, null) as type
       from pg_proc p, unnest(p.proargnames, p.proargtypes::oid[]) as a(name, type)
      where p.proname = 'release_pigeon'`,
  );
  // Nothing the caller sends may go by a name the function does not know.
  expect(Object.keys(args).sort()).toEqual(params.map(({ name }) => name).sort());
  const { rows } = await db.query<{ id: string }>(
    `select public.release_pigeon(${params.map(({ name }) => `${name} => a.${name}`).join(', ')}) as id
       from json_to_record($1::json) as a(${params.map(({ name, type }) => `${name} ${type}`).join(', ')})`,
    [JSON.stringify(args)],
  );
  return rows[0]!.id;
}

describe('a planned release, handed to the database', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  async function argsFor(input: Partial<PlanInput> & { seed: number }): Promise<ReleaseArgs> {
    const plan = planFlight({ origin: LAX, destination: NYC, departsAtMs: RELEASED_AT_MS, ...input });
    return {
      conversationId: fx.conversationId,
      senderId: fx.alice,
      recipientId: fx.bob,
      pigeonId: await addPigeon(db, fx.alice),
      body: 'Over Nebraska.',
      plan,
      home: planHomeLeg({ outbound: plan, seed: input.seed }),
      seed: input.seed,
      isFirstEverFlight: input.isFirstEverFlight ?? false,
    };
  }

  it('[M0-28] a planned flight\'s arguments pass through JSON into the real release_pigeon, and the bird leaves', async () => {
    const args = await argsFor({ seed: 4_294_967_295 });
    const id = await callAsPostgrest(db, toReleaseRpcArgs(args));

    const { rows } = await db.query<{ ms: number; seed: number; in_flight: boolean }>(
      `select extract(epoch from (f.arrives_at - f.departs_at)) * 1000 as ms, f.seed, p.in_flight
         from flights f join pigeons p on p.id = f.pigeon_id where f.id = $1`,
      [id],
    );
    expect(Number(rows[0]!.ms)).toBe(toReleaseRpcArgs(args).p_duration_ms);
    expect(Number(rows[0]!.seed)).toBe(4_294_967_295);
    expect(rows[0]!.in_flight).toBe(true);
  });

  it('[M0-28] the duration handed over is a whole number of milliseconds and never shorter than the plan', async () => {
    for (const destination of [NYC, LONDON, SYDNEY, LAX]) {
      const args = await argsFor({ seed: 1, destination });
      const plannedMs = args.plan.pub.arrivesAtMs - args.plan.pub.departsAtMs;
      const { p_duration_ms: ms } = toReleaseRpcArgs(args);
      expect(Number.isInteger(ms)).toBe(true);
      expect(ms).toBeGreaterThanOrEqual(plannedMs);
      expect(ms - plannedMs).toBeLessThan(1);
    }
  });

  it('[M0-28] a doomed flight\'s arguments carry its fate into the vault', async () => {
    const doomed = (seed: number) =>
      planFlight({ origin: LONDON, destination: SYDNEY, departsAtMs: RELEASED_AT_MS, seed }).secret.outcome === 'died';
    let seed = 0;
    while (!doomed(seed)) seed += 1;

    const args = await argsFor({ seed, origin: LONDON, destination: SYDNEY });
    const id = await callAsPostgrest(db, toReleaseRpcArgs(args));

    const { rows } = await db.query(
      `select planned_outcome, death_fraction, death_lat, death_lon, cause from flight_secrets where flight_id = $1`,
      [id],
    );
    const { outcome, deathFraction, deathPoint, cause } = args.plan.secret;
    expect(rows[0]).toEqual({
      planned_outcome: outcome,
      death_fraction: deathFraction,
      death_lat: deathPoint!.lat,
      death_lon: deathPoint!.lon,
      cause,
    });
  });

  it('[M2-02] a way home that ends badly is in the vault, and nowhere else, from the moment of release', async () => {
    const outbound = (seed: number) =>
      planFlight({ origin: LONDON, destination: SYDNEY, departsAtMs: RELEASED_AT_MS, seed });
    let seed = 0;
    while (planHomeLeg({ outbound: outbound(seed), seed })?.secret.outcome !== 'died') seed += 1;

    const args = await argsFor({ seed, origin: LONDON, destination: SYDNEY });
    const sent = toReleaseRpcArgs(args);
    const id = await callAsPostgrest(db, sent);

    const { rows } = await db.query(
      `select s.home_outcome, s.home_death_lat, s.home_death_lon, s.home_cause,
              extract(epoch from s.home_departs_at - f.arrives_at)::float8 * 1000 as rest_ms,
              extract(epoch from s.home_arrives_at - s.home_departs_at)::float8 * 1000 as home_ms,
              (extract(epoch from s.home_resolve_at - s.home_departs_at)
                / extract(epoch from s.home_arrives_at - s.home_departs_at))::float8 as fraction,
              p.home_departs_at, p.due_home_at
         from flights f
         join flight_secrets s on s.flight_id = f.id
         join pigeons p on p.id = f.pigeon_id
        where f.id = $1`,
      [id],
    );
    const { deathFraction, deathPoint, cause } = args.home!.secret;
    expect(rows[0]).toEqual({
      home_outcome: 'died',
      home_death_lat: deathPoint!.lat,
      home_death_lon: deathPoint!.lon,
      home_cause: cause,
      rest_ms: HOME_REST_MS,
      home_ms: sent.p_home_duration_ms,
      fraction: expect.closeTo(deathFraction!, 9),
      home_departs_at: null,
      due_home_at: null,
    });
  });
});
