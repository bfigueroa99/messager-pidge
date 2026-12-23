# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 96 — 2026-12-23

Read at `be5aa58`: `docs/PRODUCT.md` whole and everything changed since iteration 86
(migrations 0029–0032, the release function, the first screen). The web build was
exported and every page that needs no address of its own was run through axe-core
4.11 and the Tab key, in light and in dark.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts`, `plan.ts`; `release_pigeon` sets both times from its own `now()` | `plan.test.ts` "[M0-03] flies LA to NYC in about 22 hours…"; `way-home.test.ts` "[M2-02] a bird is released again only once its home leg has landed" | ok |
| INV-2 loss is real and permanent | the reaper destroys the body (`0027`); the recipient has no row of a lost bird (`0029`) | `visibility.test.ts` "[M0-05] the note is hard-deleted, not merely hidden"; the `[M0-40]` tests | ok |
| INV-3 position is derived, never stored per tick | `state.ts`, `place.ts`; no new column holds a place | `state.test.ts` "[M0-04] is a pure function of time…" | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts`, both legs from one stored seed; a release refused as "not the first" writes nothing before it is planned again | `plan.test.ts` "[M2-01] …"; `handler.test.ts` "[M2-02] …", "[M0-41] …" | ok |
| INV-5 outcome is secret until it happens | `flight_secrets` has no policy and no grant; `0010` withholds `resolve_at` and `seed`; `0031` closes what no policy opens | `fate-columns.test.ts`; `loft-view.test.ts`; `client-privileges.test.ts` | ok |
| INV-6 the map shows the bird's true position | `project.ts` over `flightStateAt` | `FlightScreen.test.tsx`, `atlas.test.ts` | ok, with one part unbuilt: no clock is corrected against the server |
| INV-7 we never store a precise location | snap trigger (`0017`), `0019`, `0025` | `loft-snap.test.ts` "[M0-11] …" | ok |

**No invariant has a gap**, and the three findings of iteration 86 are closed.

- **M0-43** (filed in iteration 95) — §6, "first-ever flight never dies". A query that
  does not work is read as "has released before", so an outage can take that away.
  Read in the code, not run.

**The pages:** axe finds no violation of WCAG A or AA on any of the eleven, in either
colour scheme. It leaves two contrasts on the chart undecided, and says of every page
that its content is in no landmark, which is advice and not a criterion. Tab reaches
every control in the order it is drawn. These are the pages with nothing behind them:
no list has a row in it here. No screen reader and no phone was used.

## Drift check

**Shipped code vs. `PRODUCT.md`:** no speed, undo, streak, currency, read receipt or
presence. The first screen counts nothing and marks nothing.

**For the next PLAN:**
- A page that says "The loft cannot be reached." has nothing to press, and asks again
  only when it is left and opened: seven pages of the eleven.
- No page leads back to the first one except by the system's own gesture or button.
- `ArrivalScreen` shows the recipient a bird in the air, which `Q-007` rules out. No
  route mounts it.

**Commitments still unbuilt (not drift):**
- §4 pillar 5: notices are queued in `push_outbox` and nothing sends them.
- §3 INV-6: no clock is corrected against the server.
- §7 The Atlas and Passage, §9.3 and §9.5 have no screen, and `open_loft` has none:
  `M6-02` to `M6-08`. The release weather is not stored.

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item cites a section that asks
for it; none names a §8 non-goal.
