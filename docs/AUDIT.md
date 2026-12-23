# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 106 — 2026-12-23

Read at `7706a0d`: `docs/PRODUCT.md` whole and everything changed since iteration 96
(migrations 0033 and 0034, the release function's queries and answers, the loft form,
what became of a sent bird, the feed). Then every button of every screen was followed,
call by call, to where it leaves the reader.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts`, `plan.ts`; `release_pigeon` sets both times from its own `now()` | `plan.test.ts` "[M0-03] flies LA to NYC in about 22 hours…"; `way-home.test.ts` "[M2-02] a bird is released again only once its home leg has landed" | ok |
| INV-2 loss is real and permanent | the reaper destroys the body (`0027`); the recipient has no row of a lost bird (`0029`); the page of a lost bird has nothing to press | `visibility.test.ts` "[M0-05] the note is hard-deleted, not merely hidden"; the `[M0-40]` tests; `SentFlightScreen.test.tsx` "[M6-03] a bird that fell…" | ok |
| INV-3 position is derived, never stored per tick | `state.ts`, `place.ts`; the feed is worked out from the same function, and no column holds a line of it | `state.test.ts` "[M0-04] is a pure function of time…"; `passage.test.ts` "[M0-45] the feed and the card say the same…" | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts`, both legs from one stored seed; a query that fails stops the release instead of being guessed at | `plan.test.ts` "[M2-01] …"; `handler.test.ts` "[M0-41] …"; the `[M0-43]` tests | ok |
| INV-5 outcome is secret until it happens | `flight_secrets` has no policy and no grant; `0010` withholds `resolve_at` and `seed`; `atlas` lists only what the reaper has settled | `fate-columns.test.ts`; `client-privileges.test.ts`; `atlas.test.ts` "[M6-05] a bird in the air and one that fell…"; `sent-flight.test.ts` "[M6-03] a doomed bird and any other…" | ok |
| INV-6 the map shows the bird's true position | `project.ts` over `flightStateAt` | `FlightScreen.test.tsx`, `atlas.test.ts` | ok, with one part unbuilt: no clock is corrected against the server |
| INV-7 we never store a precise location | snap trigger (`0017`), `0019`, `0025`; the Atlas gives back the same snapped places | `loft-snap.test.ts` "[M0-11] …" | ok |

**No invariant has a gap.** One thing is wrong outside them:

- **M0-46** — a page asks the loft once, when it opens, and the stack keeps it open
  underneath the next. "Write to someone" sends somebody with no home to set one; when
  they come back it still says they have none, and nobody can be written to until they
  leave the page and open it again. Read in the code, not run on a phone.

**The other buttons** end where their words say. Nothing is undone by a later call: a
release, a deletion, an invitation and a loft are each guarded against a second press,
and each gives the button back when no answer comes.

## Drift check

**Shipped code vs. `PRODUCT.md`:** no speed, undo, streak, currency, read receipt or
presence. The feed has no percentage and no weather, because none is stored. The Atlas
counts how often a route was flown and ranks nobody.

**For the next PLAN**, as in iteration 96:
- A page that says "The loft cannot be reached." has nothing to press.
- No page leads back to the first one except by the system's own gesture or button.
- `ArrivalScreen` shows the recipient a bird in the air, which `Q-007` rules out. No
  route mounts it, nor `LossScreen`.
- Between Los Angeles and New York no report of the feed is within 100 km of one of
  the 130 cities the app knows.

**Commitments still unbuilt (not drift):**
- §4 pillar 5: notices are queued in `push_outbox` and nothing sends them.
- §3 INV-6: no clock is corrected against the server.
- §7 The Atlas, §9.3 and §9.5 have no screen yet: `M6-06` to `M6-08`. The release
  weather is not stored.

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item cites a section that asks
for it; none names a §8 non-goal.
