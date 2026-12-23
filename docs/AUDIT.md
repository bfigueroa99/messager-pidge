# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 116 — 2026-12-23

Read at `0f5dea4`: `docs/PRODUCT.md` whole and what changed since iteration 106
(migrations 0035 and 0036, the pages for the Atlas, blocking and privacy, asking again on
coming back, the corrected clock). Then everything that changes something was asked what
happens if it runs twice.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts`, `plan.ts`; `release_pigeon` sets both times from its own `now()` | `plan.test.ts` "[M0-03] flies LA to NYC in about 22 hours…"; `way-home.test.ts` "[M2-02] a bird is released again only once its home leg has landed" | ok |
| INV-2 loss is real and permanent | the reaper destroys the body (`0027`); the recipient has no row of a lost bird (`0029`); the page of a lost bird has nothing to press | `visibility.test.ts` "[M0-05] the note is hard-deleted, not merely hidden"; the `[M0-40]` tests; `SentFlightScreen.test.tsx` "[M6-03] a bird that fell…" | ok |
| INV-3 position is derived, never stored per tick | `state.ts`, `place.ts`; the feed is worked out from the same function, and no column holds a line of it | `state.test.ts` "[M0-04] is a pure function of time…"; `passage.test.ts` "[M0-45] the feed and the card say the same…" | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts`, both legs from one stored seed; a query that fails stops the release instead of being guessed at | `plan.test.ts` "[M2-01] …"; `handler.test.ts` "[M0-41] …"; the `[M0-43]` tests | ok |
| INV-5 outcome is secret until it happens | `flight_secrets` has no policy and no grant; `0010` withholds `resolve_at` and `seed`; `atlas` lists only what the reaper has settled | `fate-columns.test.ts`; `client-privileges.test.ts`; `atlas.test.ts` "[M6-05] a bird in the air and one that fell…"; `sent-flight.test.ts` "[M6-03] a doomed bird and any other…" | ok |
| INV-6 the map shows the bird's true position | `project.ts` over `flightStateAt` | `FlightScreen.test.tsx`, `atlas.test.ts` | ok: the hour is the loft's once it has said it, and never goes back (`clock.ts`, `loft-time.ts`; the `[M7-01]` tests). The app asks nobody until `M1-11` |
| INV-7 we never store a precise location | snap trigger (`0017`), `0019`, `0025`; the Atlas gives back the same snapped places | `loft-snap.test.ts` "[M0-11] …"; the privacy page is held to it by `PrivacyScreen.test.tsx` | ok |

**No invariant has a gap.**

**Done twice, each of these ends as if done once:**

| What | What stops the second |
|---|---|
| Releasing a bird | the bird itself: it is in the air, and the second is refused. An answer that never came says that nobody knows |
| Landing, and its notices | a flight is resolved once, and its notices are written in the same statement |
| Taking an invitation, opening a loft, registering a phone | `on conflict`, or a refusal by name |
| Blocking and unblocking | the pair is the key. The real client must take "already" for done (`blocking-deps.ts`) |
| Handing out a notice | taking it puts off its next try. A worker that tells somebody and dies before saying so will tell them again: `0036` says so, and no database can prevent it |

## Drift check

**Shipped code vs. `PRODUCT.md`:** no speed, undo, streak, currency, read receipt or
presence. The feed has no percentage and no weather, because none is stored. The Atlas
counts how often a route was flown and ranks nobody.

**For the next PLAN:**
- No phone ever registers. `register_device` (`0021`) has no caller and the app has no
  library to ask a phone for its token, so `M7-03` will have nobody to tell. It needs
  a dependency, with its ADR, and the project of `Q-002`.
- A notice passes through Expo, and Apple or Google. The privacy page must say so before
  the first one leaves.
- A page that says "The loft cannot be reached." has nothing to press. Since `M0-46` it
  asks again when it is come back to.
- No page leads back to the first one except by the system's own gesture or button.
- Between Los Angeles and New York no report of the feed is within 100 km of one of
  the 130 cities the app knows.

**Commitments still unbuilt (not drift):**
- §4 pillar 5: notices are handed out (`0036`) and nothing sends them: `M7-03`.
- §6, death visibility: `ArrivalScreen` shows the recipient a bird in the air. No route
  mounts it, nor `LossScreen`: `M7-04`.
- §7 Passage: the weather of the release is not stored.
- §9.3: no end-to-end encryption, which the privacy page says.

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item cites a section that asks
for it; none names a §8 non-goal.
