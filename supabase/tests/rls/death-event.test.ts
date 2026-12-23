import type { PGlite } from '@electric-sql/pglite';
import { asUser, freshDb, release, seedUsers, type Fixture } from '../harness';

const HOUR = 3_600_000;

/**
 * PRODUCT.md §6: death visibility is "sender only — the recipient never learns
 * the message existed", and INV-2: a lost message is "not shown to the
 * recipient". `events_select` gated flight_events on time alone, so the moment
 * a `death` event was written for a flight, its recipient could read it. No
 * code writes flight events yet; Passage (M2-06) will, so the gate goes in
 * first.
 */
describe('a death event is the sender\'s alone', () => {
  let db: PGlite;
  let fx: Fixture;
  let flightId: string;

  beforeEach(async () => {
    db = await freshDb();
    fx = await seedUsers(db);
    flightId = await release(db, fx, { outcome: 'died', durationMs: 22 * HOUR, deathFraction: 0.5 });
    await db.query(
      `insert into flight_events (flight_id, kind, occurs_at)
       values ($1, 'departure', now() - interval '2 hours'),
              ($1, 'weather',   now() - interval '1 hour'),
              ($1, 'death',     now() - interval '1 minute')`,
      [flightId],
    );
  });

  afterEach(async () => {
    await db.close();
  });

  it('[M0-22] the recipient never reads a death event, even after it happened', async () => {
    const rows = await asUser<{ kind: string }>(db, fx.bob, `select kind from flight_events order by occurs_at`);
    // Nor any other of a lost bird's events: they would say there had been one (M0-40).
    expect(rows).toEqual([]);
  });

  it('[M0-22] the sender reads the death event once it has happened', async () => {
    const rows = await asUser<{ kind: string }>(db, fx.alice, `select kind from flight_events order by occurs_at`);
    expect(rows.map((r) => r.kind)).toEqual(['departure', 'weather', 'death']);
  });

  it('[M0-22] the sender still cannot read a death event before it happens', async () => {
    await db.query(`update flight_events set occurs_at = now() + interval '3 hours' where kind = 'death'`);
    const rows = await asUser<{ kind: string }>(db, fx.alice, `select kind from flight_events order by occurs_at`);
    expect(rows.map((r) => r.kind)).toEqual(['departure', 'weather']);
  });

  it('[M0-22] a stranger reads no event at all', async () => {
    expect(await asUser(db, fx.carol, `select kind from flight_events`)).toHaveLength(0);
  });
});
