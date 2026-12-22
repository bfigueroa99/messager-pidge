import type { PGlite } from '@electric-sql/pglite';
import { asAnon, asUser, freshDb, seedUsers, type Fixture } from '../harness';

/**
 * PRODUCT.md §7, The Loft: "Three named birds." Nothing created a profile or
 * a bird before M3-02 — only this harness did — so no new person could ever
 * release one. `open_loft` is the one way in: the caller's own profile and
 * exactly three living birds with the names they chose. No breeds, no stats,
 * no fourth bird (§8).
 */
describe('open a loft: a profile and three named birds', () => {
  let db: PGlite;
  let fx: Fixture;
  let dana: string;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    const { rows } = await db.query<{ id: string }>(
      `insert into auth.users (email) values ('dana@example.test') returning id`,
    );
    dana = rows[0]!.id;
  });

  afterEach(async () => {
    await db.close();
  });

  const open = (uid: string, names: unknown, handle = 'dana') =>
    asUser(db, uid, `select public.open_loft($1, $2, $3::text[])`, [handle, 'Dana', names]);

  it('[M3-02] a new user opens a loft and owns exactly three living named birds', async () => {
    await open(dana, ['Wren', 'Sparrow', 'Ash']);
    const birds = await asUser<{ name: string; is_alive: boolean; in_flight: boolean }>(
      db,
      dana,
      `select name, is_alive, in_flight from pigeons order by name`,
    );
    expect(birds).toEqual([
      { name: 'Ash', is_alive: true, in_flight: false },
      { name: 'Sparrow', is_alive: true, in_flight: false },
      { name: 'Wren', is_alive: true, in_flight: false },
    ]);
    const me = await asUser<{ handle: string; display_name: string }>(
      db,
      dana,
      `select handle, display_name from profiles where id = $1`,
      [dana],
    );
    expect(me).toEqual([{ handle: 'dana', display_name: 'Dana' }]);
  });

  it('[M3-02] a second loft for the same user is refused', async () => {
    await open(dana, ['Wren', 'Sparrow', 'Ash']);
    await expect(open(dana, ['Rook', 'Finch', 'Lark'], 'dana2')).rejects.toThrow(/already/i);
    // A person who already has a profile (the harness's Alice) cannot open one either.
    await expect(open(fx.alice, ['Rook', 'Finch', 'Lark'], 'alice2')).rejects.toThrow(/already/i);
    const count = await db.query<{ n: number }>(`select count(*)::int as n from pigeons where owner_id = $1`, [dana]);
    expect(count.rows[0]!.n).toBe(3);
  });

  it('[M3-02] a loft with two names, four names or a repeated name is refused', async () => {
    await expect(open(dana, ['Wren', 'Sparrow'])).rejects.toThrow(/three/i);
    await expect(open(dana, ['Wren', 'Sparrow', 'Ash', 'Rook'])).rejects.toThrow(/three/i);
    await expect(open(dana, ['Wren', 'Sparrow', ' wren '])).rejects.toThrow(/distinct/i);
    await expect(open(dana, ['Wren', 'Sparrow', ''])).rejects.toThrow(/name/i);
    await expect(open(dana, ['Wren', 'Sparrow', 'x'.repeat(25)])).rejects.toThrow(/name/i);
    await expect(open(dana, ['Wren', 'Sparrow', null])).rejects.toThrow(/name/i);
    await expect(open(dana, ['Wren', 'Sparrow', 'Wren\u00A0'])).rejects.toThrow(/distinct/i);
    await expect(open(dana, ['Wren', 'Sparrow', 'Wren\u200B'])).rejects.toThrow(/name/i);
    await expect(open(dana, ['Wren', 'Sparrow', 'Ash\tRook'])).rejects.toThrow(/name/i);
    const left = await db.query<{ p: number; b: number }>(
      `select (select count(*)::int from profiles where id = $1) as p,
              (select count(*)::int from pigeons where owner_id = $1) as b`,
      [dana],
    );
    expect(left.rows[0]).toEqual({ p: 0, b: 0 });
  });

  it('[M3-02] a client cannot insert a bird directly', async () => {
    await open(dana, ['Wren', 'Sparrow', 'Ash']);
    await expect(
      asUser(db, dana, `insert into pigeons (owner_id, name) values ($1, 'Rook')`, [dana]),
    ).rejects.toThrow(/row-level security|permission denied/i);
    await expect(
      asUser(db, dana, `update pigeons set is_alive = false, distance_flown_km = 9999, name = 'Rook'`),
    ).resolves.toEqual([]);
    const birds = await db.query<{ name: string; is_alive: boolean; km: number }>(
      `select name, is_alive, distance_flown_km::int as km from pigeons where owner_id = $1 order by name`,
      [dana],
    );
    expect(birds.rows).toEqual([
      { name: 'Ash', is_alive: true, km: 0 },
      { name: 'Sparrow', is_alive: true, km: 0 },
      { name: 'Wren', is_alive: true, km: 0 },
    ]);
  });

  it('[M3-02] a blank display name is refused', async () => {
    await expect(
      asUser(db, dana, `select public.open_loft('dana', '   ', array['Wren','Sparrow','Ash'])`),
    ).rejects.toThrow(/display name/i);
  });

  it('[M3-02] a signed-out visitor cannot open a loft', async () => {
    await expect(
      asAnon(db, `select public.open_loft('ghost', 'Ghost', array['Wren','Sparrow','Ash'])`),
    ).rejects.toThrow(/permission denied/i);
  });
});
