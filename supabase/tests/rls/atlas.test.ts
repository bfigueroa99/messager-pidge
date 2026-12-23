import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asAnon, asUser, freshDb, release, rewind, seedUsers, type Fixture, type ReleaseOptions } from '../harness';

const HOUR = 3_600_000;
const LA = { lat: 34.0522, lon: -118.2437, label: 'Los Angeles, CA' };
const NY = { lat: 40.7128, lon: -74.006, label: 'New York, NY' };
const CHICAGO = { lat: 41.8781, lon: -87.6298, label: 'Chicago, IL' };
type Place = typeof LA;

interface AtlasRow {
  readonly origin_lat: number;
  readonly origin_lon: number;
  readonly dest_lat: number;
  readonly dest_lon: number;
  readonly origin_label: string | null;
  readonly dest_label: string | null;
  readonly times_flown: number;
  readonly last_flown_at: Date;
}

/** PRODUCT.md §7, The Atlas: "Every route your birds have ever flown, on one chart." */
describe('the Atlas, as its owner reads it', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  const atlasOf = (uid: string) => asUser<AtlasRow>(db, uid, `select * from atlas`);
  const reap = () => db.query(`select public.resolve_due_flights()`);

  /** A bird of its own over this route, released `hoursAgo` on a 22-hour flight. */
  async function fly(from: Place, to: Place, hoursAgo: number, opts: ReleaseOptions = {}): Promise<string> {
    const pigeonId = await addPigeon(db, opts.senderId ?? fx.alice);
    const id = await release(db, fx, { pigeonId, durationMs: 22 * HOUR, ...opts });
    await db.query(
      `update flights set origin_lat = $2, origin_lon = $3, origin_label = $4, dest_lat = $5, dest_lon = $6, dest_label = $7
        where id = $1`,
      [id, from.lat, from.lon, from.label, to.lat, to.lon, to.label],
    );
    await rewind(db, id, hoursAgo * HOUR);
    return id;
  }

  const inWords = (rows: readonly AtlasRow[]) => rows.map((r) => `${r.origin_label} → ${r.dest_label}, ${r.times_flown}`);

  it('[M6-05] each route is there once, with how many times it was flown and when last, the latest first', async () => {
    await fly(LA, NY, 300);
    await fly(LA, CHICAGO, 200);
    const last = await fly(LA, NY, 100);
    // Home was New York by then: the way back is a route of its own.
    await fly(NY, LA, 150);
    await reap();

    const rows = await atlasOf(fx.alice);
    expect(inWords(rows)).toEqual([
      'Los Angeles, CA → New York, NY, 2',
      'New York, NY → Los Angeles, CA, 1',
      'Los Angeles, CA → Chicago, IL, 1',
    ]);
    expect(rows[0]).toMatchObject({ origin_lat: LA.lat, origin_lon: LA.lon, dest_lat: NY.lat, dest_lon: NY.lon });
    const { rows: flights } = await db.query<{ landed_at: Date }>(`select landed_at from flights where id = $1`, [last]);
    expect(rows[0]!.last_flown_at).toEqual(flights[0]!.landed_at);
  });

  it('[M6-05] a place that has been given another name is still one place, by its latest', async () => {
    await fly({ ...LA, label: 'Los Angeles, California' }, NY, 300);
    await fly(LA, NY, 100);
    await reap();
    expect(inWords(await atlasOf(fx.alice))).toEqual(['Los Angeles, CA → New York, NY, 2']);
  });

  it('[M6-05] a bird in the air and one that fell add no route, and no time to one', async () => {
    await fly(LA, NY, 100);
    await fly(LA, NY, 100, { outcome: 'died', deathFraction: 0.5 });
    await fly(LA, CHICAGO, 100, { outcome: 'died', deathFraction: 0.5 });
    await fly(LA, CHICAGO, 5);
    // Doomed, and still in the air: it reads like the one beside it.
    await fly(NY, CHICAGO, 5, { outcome: 'died', deathFraction: 0.9 });
    await reap();
    expect(inWords(await atlasOf(fx.alice))).toEqual(['Los Angeles, CA → New York, NY, 1']);
  });

  it('[M6-05] nobody reads a route of somebody else\'s birds, the person they flew to included', async () => {
    await fly(LA, NY, 100);
    await fly(NY, LA, 100, { senderId: fx.bob, recipientId: fx.alice });
    await reap();
    expect(inWords(await atlasOf(fx.alice))).toEqual(['Los Angeles, CA → New York, NY, 1']);
    expect(inWords(await atlasOf(fx.bob))).toEqual(['New York, NY → Los Angeles, CA, 1']);
    expect(await atlasOf(fx.carol)).toEqual([]);
    await expect(asAnon(db, `select * from atlas`)).rejects.toThrow(/permission denied/i);
  });

  it('[M6-05] reads the caller\'s own flights by their index, not everybody\'s', async () => {
    const id = await fly(LA, NY, 100);
    await reap();
    // Four thousand flights of Bob's beside the one of Alice's.
    await db.exec(`
      alter table flights disable trigger user;
      insert into messages (id, conversation_id, sender_id)
        select gen_random_uuid(), '${fx.conversationId}', '${fx.bob}' from generate_series(1, 4000);
      insert into flights (message_id, sender_id, recipient_id, origin_lat, origin_lon, dest_lat, dest_lon,
                           distance_km, initial_bearing_deg, departs_at, arrives_at, resolve_at,
                           effective_speed_kmh, status, outcome, landed_at, seed)
        select m.id, m.sender_id, '${fx.alice}', f.origin_lat, f.origin_lon, f.dest_lat, f.dest_lon,
               f.distance_km, f.initial_bearing_deg, f.departs_at, f.arrives_at, f.resolve_at,
               f.effective_speed_kmh, f.status, f.outcome, f.landed_at, f.seed
          from messages m, flights f
         where m.sender_id = '${fx.bob}' and f.id = '${id}';
      analyze flights;`);
    const plan = await asUser<{ 'QUERY PLAN': string }>(db, fx.alice, `explain select * from atlas`);
    const text = plan.map((line) => line['QUERY PLAN']).join('\n');
    expect(text).toContain('flights_sender_idx');
    expect(text).not.toContain('Seq Scan on flights');
    expect(inWords(await atlasOf(fx.alice))).toEqual(['Los Angeles, CA → New York, NY, 1']);
  });
});
