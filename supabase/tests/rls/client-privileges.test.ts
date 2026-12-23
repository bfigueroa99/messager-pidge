import type { PGlite } from '@electric-sql/pglite';
import { addPigeon, asAnon, asUser, freshDb, release, seedUsers } from '../harness';

/**
 * Every privilege a client holds, whole. RLS says which rows; this says whether
 * there is anything to ask. A migration that adds to it adds a line here, on
 * purpose. `*` is every column.
 */
const SIGNED_IN = [
  'call blocked_by_me',
  'call create_invite',
  'call delete_my_account',
  'call flight_delivered_to_recipient',
  'call flight_sender_blocked_by_me',
  'call is_conversation_member',
  'call message_sender_blocked_by_me',
  'call open_loft',
  'call redeem_invite',
  'call register_device',
  'delete blocks *',
  'delete devices *',
  'insert blocks *',
  'select atlas *',
  'select blocked_people *',
  'select blocks *',
  'select cities *',
  'select columbarium *',
  'select conversation_members *',
  'select conversations *',
  'select correspondents *',
  'select devices *',
  'select flight_events *',
  'select flights arrives_at, created_at, departs_at, dest_label, dest_lat, dest_lon, distance_km, effective_speed_kmh, id, initial_bearing_deg, landed_at, message_id, origin_label, origin_lat, origin_lon, outcome, pigeon_id, recipient_id, sender_id, sim_version, status',
  'select letters *',
  'select loft *',
  'select message_bodies *',
  'select messages *',
  'select pigeons *',
  'select profiles city_id, city_label, display_name, handle, home_lat, home_lon, id',
  'update profiles display_name, handle, home_lat, home_lon, location_consent_at',
];

describe('what a client may do is a list', () => {
  let db: PGlite;

  beforeEach(async () => {
    db = await freshDb();
  });

  afterEach(async () => {
    await db.close();
  });

  async function heldBy(role: 'anon' | 'authenticated'): Promise<string[]> {
    const { rows } = await db.query<{ line: string }>(
      `select 'call ' || p.proname as line
         from pg_proc p
        where p.pronamespace = 'public'::regnamespace and has_function_privilege($1, p.oid, 'execute')
       union all
       select priv || ' ' || c.relname || ' *'
         from pg_class c, unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) priv
        where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
          and has_table_privilege($1, c.oid, priv)
       union all
       select priv || ' ' || c.relname || ' ' || string_agg(a.attname, ', ' order by a.attname)
         from pg_class c
         join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped,
              unnest(array['select', 'insert', 'update', 'references']) priv
        where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
          and not has_table_privilege($1, c.oid, priv)
          and has_column_privilege($1, c.oid, a.attnum, priv)
        group by priv, c.relname
       union all
       select 'use ' || c.relname
         from pg_sequence s join pg_class c on c.oid = s.seqrelid
        where c.relnamespace = 'public'::regnamespace
          and has_sequence_privilege($1, s.seqrelid, 'usage, select, update')`,
      [role],
    );
    return rows.map(({ line }) => line).sort();
  }

  it('[M0-42] what a signed-in person may read, write and call is exactly this list', async () => {
    expect(await heldBy('authenticated')).toEqual(SIGNED_IN);
  });

  it('[M0-42] a signed-out visitor may read, write and call nothing', async () => {
    expect(await heldBy('anon')).toEqual([]);
    await expect(asAnon(db, `select name from cities`)).rejects.toThrow(/permission denied/i);
  });

  it('[M0-42] a table and a view made after today are closed until somebody opens them', async () => {
    await db.exec(`create table later (id int); create view later_still as select * from later;`);
    expect(await heldBy('authenticated')).toEqual(SIGNED_IN);
    expect(await heldBy('anon')).toEqual([]);
  });

  it('[M0-42] with every privilege handed back, the rules by row still refuse on their own', async () => {
    const fx = await seedUsers(db);
    await release(db, fx, { pigeonId: await addPigeon(db, fx.alice) });
    await db.exec(`grant all on all tables in schema public to authenticated`);

    for (const sql of [
      `insert into messages (conversation_id, sender_id) values ('${fx.conversationId}', '${fx.alice}')`,
      `insert into pigeons (owner_id, name) values ('${fx.alice}', 'Rook')`,
      `insert into flights (message_id, sender_id, recipient_id, origin_lat, origin_lon, dest_lat, dest_lon,
                            distance_km, initial_bearing_deg, departs_at, arrives_at, resolve_at,
                            effective_speed_kmh, seed)
       values (gen_random_uuid(), '${fx.alice}', '${fx.bob}', 0, 0, 0, 0, 1, 1, now(), now(), now(), 177, 1)`,
    ]) {
      await expect(asUser(db, fx.alice, sql)).rejects.toThrow(/row-level security/i);
    }
    for (const sql of [
      `update flights set arrives_at = now() returning id`,
      `update pigeons set distance_flown_km = 9999 returning id`,
      `delete from messages returning id`,
      `delete from profiles returning id`,
    ]) {
      expect(await asUser(db, fx.alice, sql)).toEqual([]);
    }
  });

  it('[M0-42] row level security is on for every table', async () => {
    const { rows } = await db.query(
      `select relname from pg_class
        where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });
});
