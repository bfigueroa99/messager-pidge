# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 65 — 2026-12-23

Read whole at `a184b79`: the nineteen migrations, the release function, the
engine, and every screen and data module of the app. New since iteration 53:
migrations 0014–0019, `loft.ts`, `due-at.ts`, `in-flight.ts`,
`invite-link.ts`, the milestones M3 and M5.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts:34`/`:46`; `plan.ts:22` `planFlight`, computed once server-side; `plan.ts:38` `planHomeLeg` | `plan.test.ts:14` "[M0-03] flies LA to NYC in about 22 hours…"; `:257`, `:269` "[M2-01] …" | **GAP** — the physics is right, but the real release never reaches the database: the duration is a fraction of a millisecond and `p_duration_ms` is a `bigint` (M0-28) |
| INV-2 loss is real and permanent | `plan.ts:91`; the reaper destroys the body and stamps no time of death a recipient can read (`0015`); dead stays dead (`0006`, restated in `0015`); the Columbarium carries no note (`0012`) | `columbarium.test.ts` "[M2-03] no column of the result carries the note…"; `death-time.test.ts:37`/`:56` "[M3-01] …" | ok |
| INV-3 position is derived, never stored per tick | `state.ts:19` `flightStateAt`; `place.ts:20` `deathPointAt`; `in-flight.ts:54` `whereabouts` derives §5's "Over Nebraska" from the same function | `state.test.ts` "[M0-04] is a pure function of time…"; `place.test.ts` "[M2-04] places the death on the route…" | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts:91`; the home leg salts its seed (`plan.ts:52`); the seed is drawn once in `release-pigeon/index.ts` and stored | `plan.test.ts:51`, `:356`, `:369` | ok |
| INV-5 outcome is secret until it happens | `0013`'s `flight_delivered_to_recipient` (`arrives_at <= now()`); `flight_secrets` with zero policies; `0010` withholds `resolve_at` and `seed`; `in-flight.ts:24` goes by arrival time alone, so the list never says a bird fell before the database does | `fate-columns.test.ts:32`/`:40`; `in-flight.test.ts:62` "[M5-02] a doomed bird reads exactly like any other until it falls…"; `passage.test.ts` "[M2-06] …" | ok |
| INV-6 the map shows the bird's true position | `project.ts:202` `projectPointWithFit` over `flightStateAt`; `atlas.ts:89` | `FlightScreen.test.tsx`, `atlas.test.ts` | ok, with one part unbuilt: `state.ts` asks for a server-corrected clock and nothing corrects one yet |
| INV-7 we never store a precise location | snap trigger as restated in `0017` (half a coordinate raises); `0019` leaves a client only the coordinates the trigger snaps | `loft-snap.test.ts:116`, `:149` "[M0-11] …" | ok |

**One GAP: M0-28.** Everything below was found by the same reading and is
filed after it, at the top of `ROADMAP.md`.

## What was confirmed, and how

- **M0-28** — `planFlight` for LA→NYC lasts 87,165,928.0808… ms. PostgREST
  hands an RPC its arguments through `json_to_record`; on PGlite
  `json_to_record('{"p_duration_ms":80044123.45}') as _(p_duration_ms bigint)`
  raises `invalid input syntax for type bigint`, and the same call with a whole
  number passes. Every test stubs `releasePigeon` or passes whole hours, so
  nothing saw it.
- **M0-29** — `handler.ts` accepts `pigeonId: null` and `release_pigeon` flies a
  flight with no bird: no loft limits it, so the §7 rule that "makes spam
  structurally impossible" can be skipped by leaving a field empty.
- **M0-30** — `handler.ts` asks only that sender and recipient both belong to
  the conversation; the sender's own id as recipient passes.
- **M0-31** — the app and the handler count a note in UTF-16 units and the
  database in characters, so a note of 150 emoji is refused in one place and
  legal in another; `slice(0, 280)` can cut an emoji in half.
- **M0-32** — `conversation_members.last_read_at` is a read receipt waiting to
  be used (§8), readable by the other member. Nothing writes it.
- **M0-33** — `devices` is unique on `(user_id, expo_push_token)`, so a phone
  that changes hands keeps receiving the previous person's notices.

**Attacked and held:** the snap at the antimeridian, at a pole and with half a
coordinate; redeeming an invite twice, one's own, or across a block; a repeated
or invisible-character bird name; asking for another person's flight outcome;
the visibility gate with the reaper stopped; ETA and due-time copy at the hour,
the day and midnight.

## Drift check

**Shipped code vs. `PRODUCT.md`:** the non-goal grep of iteration 53, plus
`last_read`, finds the known prose hits (`geo.ts:78`, `ComposeScreen.tsx:92`,
`ReleasedScreen.tsx:22`) and one real one, `0002_messaging.sql:15`
(M0-32).

**Commitments still unbuilt (not drift):**
- §7 The Loft: the flight home is not in the database (M2-02; `Q-006` was
  answered by ADR-012, so it is workable).
- §7 The Atlas and Passage have engine functions and no screen; the release
  weather is not stored.
- §3 INV-6: no clock is corrected against the server.
- §9.3 asks for a privacy policy that says exactly what is stored; there is none.
- §9.5: a person can be blocked in the database and from no screen.
- The app's first screen leads only to the birds in the air: the loft, the
  Columbarium, invites, compose and the picker have no way in, and `open_loft`
  has no screen at all.

**For a person, added to `Q-007`:** pillar 5's first notice is "*your* pigeon
arrived", which is the sender's; the reaper sends `arrived` to the recipient
and tells the sender nothing.

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item cites a section that asks
for it; none names a §8 non-goal.
