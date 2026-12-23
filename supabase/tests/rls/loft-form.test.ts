import type { PGlite } from '@electric-sql/pglite';
import { hasLoftFaults, loftFaults, tidyLoft, type LoftForm } from '../../../packages/flight-sim/src/index';
import { asUser, freshDb } from '../harness';

/** The screen says beside a field what `open_loft` would refuse, out of a second
 * copy of its rules. Both are put to the same forms here, and have to agree. */
const DANA: LoftForm = { handle: 'dana', displayName: 'Dana', birdNames: ['Wren', 'Sparrow', 'Ash'] };
const bird = (name: string): Partial<LoftForm> => ({ birdNames: ['Wren', name, 'Ash'] });

const FORMS: readonly Partial<LoftForm>[] = [
  {},
  { handle: 'da' },
  { handle: 'dan' },
  { handle: 'd'.repeat(20) },
  { handle: 'd'.repeat(21) },
  { handle: 'Dana' },
  { handle: ' dana ' },
  { handle: 'da-na' },
  { displayName: ' ' },
  { displayName: 'é'.repeat(40) },
  { displayName: '🕊'.repeat(40) },
  { displayName: 'D'.repeat(41) },
  bird(''),
  bird('\u3000'),
  bird('x'.repeat(24)),
  bird('🕊'.repeat(24)),
  bird('x'.repeat(25)),
  bird('wren'),
  bird('\u00A0WREN\u2003'),
  bird('Wre\u0301n'),
  bird('Wr\tn'),
  ...['\u0085', '\u00AD', '\u1680', '\u200B', '\u200D', '\u2028', '\u202E', '\u202F', '\u205F', '\u2060', '\uFEFF'].flatMap(
    (hidden) => [bird(`Fi${hidden}nch`), bird(`Finch${hidden}`)],
  ),
];

describe('what the screen says can be opened, and what the database opens', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDb();
  });
  afterEach(async () => {
    await db.close();
  });

  it('[M6-02] a form without faults is taken with exactly its names, and one with faults would be refused', async () => {
    const disagreed: unknown[] = [];
    let taken = 0;
    for (const part of FORMS) {
      const loft = tidyLoft({ ...DANA, ...part });
      const { rows } = await db.query<{ id: string }>(`insert into auth.users (email) values ('x@example.test') returning id`);
      const id = rows[0]!.id;
      const opened = await asUser(db, id, `select public.open_loft($1, $2, $3::text[])`, [
        loft.handle,
        loft.displayName,
        loft.birdNames,
      ]).then(
        () => true,
        () => false,
      );
      if (opened === hasLoftFaults(loftFaults(loft))) disagreed.push(part);
      if (opened) {
        taken += 1;
        const birds = await db.query<{ name: string }>(`select name from pigeons where owner_id = $1`, [id]);
        expect(birds.rows.map((row) => row.name).sort()).toEqual([...loft.birdNames].sort());
      }
      await db.query(`delete from auth.users where id = $1`, [id]);
    }
    expect(disagreed).toEqual([]);
    expect(taken).toBeGreaterThanOrEqual(10);
  });
});
