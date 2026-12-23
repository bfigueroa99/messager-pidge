# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 76 — 2026-12-23

Read at `fe7cd2d`: `docs/PRODUCT.md` whole, everything changed since iteration 65
(migrations 0020–0023, the release function, `note.ts`, the shared screen parts),
and every screen and data module it reaches.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts:34`/`:46`; `plan.ts:22` out, `plan.ts:38` home; `rpc-args.ts` hands both over in whole milliseconds, never shorter | `plan.test.ts` "[M0-03] flies LA to NYC in about 22 hours…"; `release-rpc.test.ts` "[M0-28] …"; `way-home.test.ts` "[M2-02] a bird is released again only once its home leg has landed" | ok |
| INV-2 loss is real and permanent | the reaper destroys the body (`0022`); dead stays dead on both legs; the Columbarium carries no note | `columbarium.test.ts` "[M2-03] no column of the result carries the note…"; `way-home.test.ts` "[M2-02] a bird that dies on the way home is dead…" | ok |
| INV-3 position is derived, never stored per tick | `state.ts:19`; `place.ts:20`; the Columbarium turns the route round for a bird lost on the way home and still sends no place | `state.test.ts` "[M0-04] is a pure function of time…"; `way-home.test.ts` (fraction 0.25) | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts:91`; both legs rolled in `handleRelease`, from one stored seed, the way home salted | `plan.test.ts` "[M2-01] …"; `handler.test.ts` "[M2-02] the way home is planned at release…" | ok |
| INV-5 outcome is secret until it happens | `flight_secrets` with zero policies, `home_*` included; `0010` withholds `resolve_at` and `seed`; the owner sees the same moments for a bird that will fall on the way home as for one that will not | `fate-columns.test.ts`; `way-home.test.ts` "[M2-02] its owner cannot tell a bird that will fall…" | ok |
| INV-6 the map shows the bird's true position | `project.ts:202` over `flightStateAt`; `atlas.ts:89` | `FlightScreen.test.tsx`, `atlas.test.ts` | ok, with one part unbuilt: no clock is corrected against the server |
| INV-7 we never store a precise location | snap trigger as restated in `0017`; `0019` leaves a client only the coordinates the trigger snaps | `loft-snap.test.ts` "[M0-11] …" | ok |

**No invariant has a gap.** What follows is what the same reading found against the
rest of `PRODUCT.md`; each is filed at the top of `ROADMAP.md`.

- **M0-34** — §5 and §7: the loft's line is "Sparrow is due home at 6:20 AM".
  `LoftRow.available_at` is still the *arrival* while the bird is on its way out,
  so that line would promise it back 23 hours early on LA→NYC, and then change its
  mind on arrival. Nothing in the database gives the row either.
- **M0-35** — §8 (no presence) and §9.1: a correspondent can read
  `profiles.created_at`, `location_consent_at` and `location_updated_at`. Checked
  as Bob against Alice on PGlite: all three come back, to the millisecond.
- **M0-36** — no screen's title is a heading to a screen reader, and the invite
  field has a placeholder and no name (WCAG 1.3.1, 4.1.2).
- **M0-37**, blocked by `Q-008` — §5 names "data-deletion screens". Deleting an
  account fails for anyone who has ever sent or received a bird
  (`flights_sender_id_fkey`, `flights_recipient_id_fkey`; run on PGlite). What
  becomes of the birds and letters is a person's decision.

**Attacked and held:** running the reaper twice, and once after a two-day outage;
releasing a bird between its fall and the reaper's next minute; releasing without a
way home; registering one phone for two people; the ways to tell from any answer
that a bird will die; a retried release (the bird itself is the key: it is out, so
the second is refused).

## Drift check

**Shipped code vs. `PRODUCT.md`:** the non-goal grep finds prose and tests that
forbid the thing, `0002`'s `last_read_at` (dropped by `0020`) and
`devices.last_seen_at`, which only its owner reads.

**Commitments still unbuilt (not drift):**
- §7 The Atlas and Passage have engine functions and no screen; the release
  weather is not stored.
- §4 pillar 5: notices are queued in `push_outbox` and nothing sends them.
- §3 INV-6: no clock is corrected against the server.
- §9.3: there is no privacy policy. §9.5: nobody can be blocked from a screen.
- The first screen leads only to the birds in the air, and `open_loft` has no
  screen.

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item cites a section that asks
for it; none names a §8 non-goal.
