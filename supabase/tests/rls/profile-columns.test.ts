import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, seedUsers, type Fixture } from '../harness';

const TIMES = ['created_at', 'location_consent_at', 'location_updated_at'];
const SHOWN = `select id, handle, display_name, city_id, city_label, home_lat, home_lon from profiles where id = $1`;

describe('what of a profile a client may read', () => {
  let db: PGlite;
  let fx: Fixture;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M0-35] a correspondent cannot read when a person joined, consented or moved', async () => {
    for (const column of TIMES) {
      await expect(asUser(db, fx.bob, `select ${column} from profiles where id = $1`, [fx.alice])).rejects.toThrow(
        /permission denied/i,
      );
      // Nor learn it without reading it.
      await expect(
        asUser(db, fx.bob, `select id from profiles where ${column} > '2020-01-01' order by ${column}`),
      ).rejects.toThrow(/permission denied/i);
    }
    await expect(asUser(db, fx.bob, `select * from profiles`)).rejects.toThrow(/permission denied/i);
  });

  it('[M0-35] a person\'s name, city and loft still read as before, by them and by a correspondent', async () => {
    const { rows } = await db.query(SHOWN, [fx.alice]);
    expect(rows).toHaveLength(1);
    expect(await asUser(db, fx.alice, SHOWN, [fx.alice])).toEqual(rows);
    expect(await asUser(db, fx.bob, SHOWN, [fx.alice])).toEqual(rows);
    // Who may read which row has not changed.
    expect(await asUser(db, fx.carol, SHOWN, [fx.alice])).toEqual([]);
  });
});
