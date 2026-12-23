import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asAnon, asUser, freshDb, release, rewind, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

interface ColumbariumRow {
  pigeon_id: string;
  name: string;
  acquired_at: string;
  died_at: string;
  distance_flown_km: number;
  death_flight_id: string;
  origin_lat: number;
  origin_lon: number;
  dest_lat: number;
  dest_lon: number;
  departs_at: string;
  arrives_at: string;
}

/**
 * PRODUCT.md §7, The Columbarium: "a quiet list of every bird you have lost:
 * name, dates, lifetime miles, and where it fell. The note is never shown, not
 * even to the sender." `columbarium` returns the route and the time of death
 * of the fatal flight; the client derives the place with the engine (INV-3).
 */
describe('the Columbarium', () => {
  let db: PGlite;
  let fx: Fixture;
  let wren: string;
  let fatalFlight: string;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    wren = await addPigeon(db, fx.alice, { name: 'Wren' });
    await addPigeon(db, fx.alice, { name: 'Sparrow' }); // alive: never listed
    fatalFlight = await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.4, pigeonId: wren });
    await rewind(db, fatalFlight, 23 * HOUR);
    await db.query(`select public.resolve_due_flights()`);
    // A bird Carol lost, which Alice must never see.
    const carolsBird = await addPigeon(db, fx.carol, { name: 'Finch', isAlive: false, diedAt: '2026-01-01T00:00:00Z' });
    expect(carolsBird).toBeTruthy();
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M2-03] the owner sees each lost bird with its dates, lifetime distance and fatal flight', async () => {
    const rows = await asUser<ColumbariumRow>(db, fx.alice, `select * from public.columbarium`);
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.pigeon_id).toBe(wren);
    expect(row.name).toBe('Wren');
    expect(row.acquired_at).toBeTruthy();
    expect(row.death_flight_id).toBe(fatalFlight);
    expect(row.distance_flown_km).toBe(0); // the leg it died on is not counted
    expect([row.origin_lat, row.origin_lon, row.dest_lat, row.dest_lon]).toEqual([34.0522, -118.2437, 40.7128, -74.006]);

    // The client places the death with the engine: the fraction of the way is
    // (died_at − departs_at) / (arrives_at − departs_at).
    const departs = new Date(row.departs_at).getTime();
    const arrives = new Date(row.arrives_at).getTime();
    const died = new Date(row.died_at).getTime();
    expect((died - departs) / (arrives - departs)).toBeCloseTo(0.4, 6);
  });

  it('[M2-03] another user sees none of them', async () => {
    expect(await asUser(db, fx.carol, `select pigeon_id from public.columbarium where name = 'Wren'`)).toHaveLength(0);
    // The recipient of the fatal flight sees nothing either.
    expect(await asUser(db, fx.bob, `select pigeon_id from public.columbarium`)).toHaveLength(0);
    // Carol sees her own lost bird, which has no fatal flight on record.
    const carols = await asUser<ColumbariumRow>(db, fx.carol, `select * from public.columbarium`);
    expect(carols.map((r) => r.name)).toEqual(['Finch']);
    expect(carols[0]!.death_flight_id).toBeNull();
  });

  it('[M2-03] no column of the result carries the note or anything derived from it', async () => {
    const { rows } = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
        where table_schema = 'public' and table_name = 'columbarium' order by ordinal_position`,
    );
    const columns = rows.map((r) => r.column_name);
    expect(columns).toEqual([
      'pigeon_id', 'name', 'acquired_at', 'died_at', 'distance_flown_km', 'death_flight_id',
      'origin_lat', 'origin_lon', 'dest_lat', 'dest_lon', 'origin_label', 'dest_label', 'departs_at', 'arrives_at',
    ]);
    expect(columns.some((c) => /body|note|message|length|cause|seed|resolve/.test(c))).toBe(false);
    // And the fatal flight's body is gone from the database altogether.
    const bodies = await db.query(
      `select 1 from message_bodies b join flights f on f.message_id = b.message_id where f.id = $1`,
      [fatalFlight],
    );
    expect(bodies.rows).toHaveLength(0);
  });

  it('[M2-03] an anonymous caller reads nothing', async () => {
    await expect(asAnon(db, `select * from public.columbarium`)).rejects.toThrow(/permission denied/);
  });
});
