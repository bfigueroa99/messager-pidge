# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 53 — 2026-12-22

Re-derived against HEAD of `claude/loop10-2026-12-22`. Since the iteration-41
audit (`28f610c`), the files that table cited changed only in `hazard.ts`,
`plan.ts` and four new migrations (0010–0013); every other citation was
checked unchanged with `git diff --stat 28f610c HEAD` and is carried with its
verdict. New code since then — M0-21, M0-22, M2-01, M2-03…M2-07 and two
HARDENING iterations — is traced row by row below.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts:34`/`:46` (unchanged); `plan.ts:22` `planFlight` → `planLeg`, duration computed once server-side. New: `plan.ts:38` `planHomeLeg` flies the reversed great circle at the same distance and refuses a negative or non-finite rest, so the home leg can be neither shorter nor skipped. Not yet wired into the database (M2-02, blocked on Q-006) | `plan.test.ts:12` "[M0-03] flies LA to NYC in about 22 hours…"; `:257` "[M2-01] the home leg departs exactly restMs after arrival and covers the same distance"; `:269` "[M2-01] a home leg cannot be skipped…" | ok |
| INV-2 loss is real and permanent | Death rolled once, `plan.ts:91`; body destroyed by the reaper (`0004`, unchanged); dead stays dead (`0006`). New: the Columbarium shows a lost bird without its note — `0012_columbarium.sql` selects no body, cause or seed, and the screen prints only `toColumbariumEntry`'s fields (`ColumbariumScreen.tsx:34`/`:55`). A death event is the sender's alone (`0011`, `kind <> 'death'` for the recipient). A block hides, never destroys (`0013`) | `columbarium.test.ts:79` "[M2-03] no column of the result carries the note…"; `ColumbariumScreen.test.tsx:28` "[M2-04] the screen never renders a message body"; `death-event.test.ts:36` "[M0-22] the recipient never reads a death event…" | ok |
| INV-3 position is derived, never stored per tick | `state.ts:19` (unchanged). New: where a bird fell is derived, not stored — `place.ts:20` `deathPointAt` from the stored route and times; Passage's positions come from `flightStateAt` (`passage.ts:57`) | `place.test.ts:11` "[M2-04] places the death on the route at the fraction of the way it had flown"; `state.test.ts:45` "[M0-04] is a pure function of time…" | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts:91` `streamFor(seed,'survival')`; seed drawn once in `release-pigeon/index.ts` (unchanged). New: the home leg's fate is seeded too, salted (`plan.ts:52`) so reusing the outbound seed cannot replay the outbound roll | `plan.test.ts:49` "[M0-03] returns deep-equal results for identical inputs"; `:356` "[M2-01] the same seed always plans the same home leg"; `:369` "[M2-01] reusing the outbound seed for the home leg still rolls a fresh fate" | ok |
| INV-5 outcome is secret until it happens | `0007` (`arrives_at <= now()`, definer, reads `flight_secrets`); `flight_secrets` zero policies. New: `0010` withholds `resolve_at` and `seed` from clients by column grant (M0-21); Passage takes only a `PublicFlight` (`passage.ts:57`) and never emits a line after `nowMs` (`:89`); the Columbarium lists a bird only once the reaper has marked it dead (`0012:39`); `0013:135` keeps `arrives_at <= now()` when it redefines `flight_delivered_to_recipient` | `fate-columns.test.ts:32` "[M0-21] neither party can read resolve_at…"; `passage.test.ts:32` "[M2-06] a line is emitted only once its moment has passed"; `:47` "[M2-06] no line before the resolution reveals whether the bird survives" | ok |
| INV-6 the map shows the bird's true position | `state.ts`, `project.ts` `projectPoint`/`FlightScreen` (unchanged). New: the Atlas draws every route from `arcSegments` (`atlas.ts:36`), never straightened; `projectPointWithFit` refuses a fit 360° or wider instead of placing a marker on the wrong copy of a longitude (`project.ts:192`) | `atlas.test.ts:28` "[M2-05] every point of every route lands inside the viewport"; `:81` "[M2-05] frames every set in the narrowest window…"; `:102` "[M2-05] an Atlas wider than the world refuses to place a single point ambiguously" | ok |
| INV-7 we never store a precise location | `0008` snap trigger, `0009` cities (unchanged). New code stores no coordinate: the Columbarium and Passage *name* the nearest bundled city (`place.ts:36` `nearestPlace`), and the Atlas only reads stored routes | `loft-snap.test.ts:37` "[M0-11] …" (unchanged); `place.test.ts:29` "[M2-04] names the nearest place by great-circle distance…" | ok |

**All seven invariants: enforced, each proved by at least one test. No GAP,
so no item is inserted at the top of `ROADMAP.md`.**

## Drift check

**Shipped code vs. `PRODUCT.md`:** the non-goal grep (`streak`, `unsend`,
`undo`, `fast[- ]?path`, `boost`, `priority send`, `gacha`, `read receipt`,
`typing indicator`; case-insensitive; `packages/`, `apps/mobile/src`,
`apps/mobile/app`, `supabase/migrations`, tests excluded) finds only the two
known prose hits — `geo.ts:78` ("streak", a rendering artifact) and
`ComposeScreen.tsx:78-79` (asserting there is no undo). Nothing new.

- The Columbarium has no sort, count or badge (`ColumbariumScreen.tsx`; the
  item's Do NOT, §8's "loss as a score").
- Block notifies no one and destroys nothing (`0013`; tested that the blocked
  sender's view is byte-identical).
- Passage has no percentages or progress words (tested).

**Commitments still unbuilt (not drift, recorded so they are not lost):**
- §7 The Loft — the flight home is planned in the engine but the database
  still frees a bird on arrival, so sending still costs nothing. M2-02 waits
  on Q-006 (how long a bird rests).
- §7 Passage — "real wind sampled along the real route at release" is not
  stored anywhere a client can read, so the feed cannot yet report weather.
- §7 The Atlas and Passage have engine functions but no screen.
- §4 pillar 5 — "a pigeon is arriving for you" does not exist yet (M2-08).

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item (M1-11, M2-02, M2-08)
cites a PRODUCT.md section that asks for it; none names a §8 non-goal
(`gate:roadmap` checks titles).
