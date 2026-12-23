import type { PGlite } from '@electric-sql/pglite';
import { freshDb } from '../harness';

/** Nothing deletes a town, so nobody ever asks who lives in one. */
const NEVER_FOLLOWED = ['profiles.city_id'];

describe('foreign keys', () => {
  let db: PGlite;

  beforeEach(async () => {
    db = await freshDb();
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M0-39] every foreign key into a row that can be deleted has an index that starts with it', async () => {
    // A partial index does not count: the rows it leaves out would still be scanned for.
    const { rows } = await db.query<{ fk: string }>(
      `select c.conrelid::regclass || '.' || a.attname as fk
         from pg_constraint c
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
        where c.contype = 'f' and c.connamespace = 'public'::regnamespace
          and not exists (select 1 from pg_index i
                           where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
                             and i.indpred is null)
        order by 1`,
    );
    expect(rows.map(({ fk }) => fk)).toEqual(NEVER_FOLLOWED);
  });
});
