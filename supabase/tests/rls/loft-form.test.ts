import type { PGlite } from '@electric-sql/pglite';
import { hasLoftFaults, loftFaults, tidyLoft, type LoftForm } from '../../../packages/flight-sim/src/index';
import { asUser, freshDb, seedUsers } from '../harness';

/** The screen says beside a field what `open_loft` would refuse, out of a second
 * copy of its rules. Both are put to the same forms here, and have to agree. */
const DANA: LoftForm = { handle: 'dana', displayName: 'Dana', birdNames: ['Wren', 'Sparrow', 'Ash'] };
const bird = (name: string): Partial<LoftForm> => ({ birdNames: ['Wren', name, 'Ash'] });

/** In scripts that need a joiner, and an emoji that does. */
const READABLE = ['Ana', "Seán O'Brien-Núñez", 'مه\u200Cدی', 'क्\u200Dष', '👩\u200D💻', '李小龍', 'Zoe\u0308', 'Ana Ruiz'];
const UNREADABLE = [
  ...['', ' ', '\u00A0', '\u200D', ' \u200C ', '\u3164'],
  ...['\u0007', '\n', '\u0090', '\u00AD', '\u061C', '\u200B', '\u200E', '\u202E', '\u2060', '\u2066', '\uFEFF'].map((c) => `An${c}a`),
];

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
  ...[...READABLE, ...UNREADABLE].map((displayName) => ({ displayName })),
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
    expect(taken).toBeGreaterThanOrEqual(10 + READABLE.length);
  });

  it('[M0-44] a name that is blank or holds a hidden character is refused, when a loft is opened and when it is changed', async () => {
    const { alice } = await seedUsers(db);
    for (const name of UNREADABLE) {
      expect([name, loftFaults(tidyLoft({ ...DANA, displayName: name })).displayName]).toEqual([name, true]);
      const rename = asUser(db, alice, `update profiles set display_name = $2 where id = $1`, [alice, name]);
      await expect(rename).rejects.toThrow(/display_name/);
    }
  });

  it('[M0-44] names written with joiners, accents and in any script are taken', async () => {
    const { alice } = await seedUsers(db);
    for (const name of READABLE) {
      expect([name, loftFaults(tidyLoft({ ...DANA, displayName: name })).displayName]).toEqual([name, false]);
      await asUser(db, alice, `update profiles set display_name = $2 where id = $1`, [alice, name]);
      const { rows } = await db.query<{ display_name: string }>(`select display_name from profiles where id = $1`, [alice]);
      expect(rows[0]!.display_name).toBe(name);
    }
  });

  it('[M0-44] the screen and the database agree on a person’s name, one hidden character at a time', async () => {
    const { alice } = await seedUsers(db);
    const disagreed: string[] = [];
    // Everything Unicode calls a control or a format character below the emoji.
    for (let code = 1; code <= 0xffff; code += 1) {
      const character = String.fromCharCode(code);
      if (!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(character)) continue;
      const name = `An${character}a`;
      const taken = await asUser(db, alice, `update profiles set display_name = $2 where id = $1`, [alice, name]).then(
        () => true,
        () => false,
      );
      if (taken === loftFaults(tidyLoft({ ...DANA, displayName: name })).displayName) disagreed.push(code.toString(16));
    }
    expect(disagreed).toEqual([]);
  });
});
