# Product invariant audit

Overwritten each AUDIT iteration (`docs/LOOP.md` §7). Traces each of
`docs/PRODUCT.md` §3's INV-1…INV-7 to the code that enforces it and the test
that proves it, then checks drift in both directions.

## Audit — iteration 86 — 2026-12-23

Read at `15d973f`: `docs/PRODUCT.md` whole, everything changed since iteration 76
(migrations 0024–0028, the loft, correspondents, letters and account screens), and,
from a migrated database, every privilege and policy that `anon` and
`authenticated` hold.

| Invariant | Enforced in | Test | Verdict |
|---|---|---|---|
| INV-1 real time over real distance | `speed.ts`, `plan.ts`; `dueHomeAtMs` gives the loft the same way back, never shorter | `plan.test.ts` "[M0-03] flies LA to NYC in about 22 hours…"; `way-home.test.ts` "[M2-02] a bird is released again only once its home leg has landed" | ok |
| INV-2 loss is real and permanent | the reaper destroys the body (`0027`); a deleted account brings back no bird that had fallen (`0026`) | `visibility.test.ts` "[M0-05] the note is hard-deleted, not merely hidden"; `delete-account.test.ts` | ok |
| INV-3 position is derived, never stored per tick | `state.ts`, `place.ts`; no new column holds a place | `state.test.ts` "[M0-04] is a pure function of time…" | ok |
| INV-4 fate decided once, at release, deterministically | `plan.ts`, both legs from one stored seed | `plan.test.ts` "[M2-01] …"; `handler.test.ts` "[M2-02] …" | ok |
| INV-5 outcome is secret until it happens | `flight_secrets` has no policy; `0010` withholds `resolve_at` and `seed`; the `loft` view gives a doomed bird the line of any other | `fate-columns.test.ts`; `loft-view.test.ts` | ok before it happens; see M0-40 for after |
| INV-6 the map shows the bird's true position | `project.ts` over `flightStateAt` | `FlightScreen.test.tsx`, `atlas.test.ts` | ok, with one part unbuilt: no clock is corrected against the server |
| INV-7 we never store a precise location | snap trigger (`0017`), `0019`, `0025` | `loft-snap.test.ts` "[M0-11] …" | ok |

**No invariant has a gap.** What follows is what the same reading found against the
rest of `PRODUCT.md`; each is filed at the top of `ROADMAP.md`.

- **M0-40** — §6, death visibility is the sender's alone. The recipient reads the
  `flights` and `messages` rows of a bird from its release, and `outcome = 'died'`
  when it falls; `death-time.test.ts` asserts that very row. It waited on `Q-007`,
  answered on 2026-12-23: told only at landing.
- **M0-41** — §6, "first-ever flight never dies". The question asked is whether the
  sender has a flight now, and since `0026` a flight can go. Read in the code, not
  run.
- **M0-42** — clients hold write privileges that no policy uses. Not open; one wide
  policy away from it.

**Asked and held:** every `security definer` function pins its `search_path` and
starts from `auth.uid()`; each of the four views runs as its caller; no table is
without RLS; nothing is published to realtime; the release function answers an
unexpected fault with one line and no detail; the service role key is read from the
environment and named nowhere else.

## Drift check

**Shipped code vs. `PRODUCT.md`:** no speed, undo, streak, currency, read receipt or
presence in anything shipped since iteration 76. `/letters` is a list of what has
landed, with no count and nothing marked unread.

**Commitments still unbuilt (not drift):**
- §7 The Atlas and Passage have engine functions and no screen; the release
  weather is not stored.
- §4 pillar 5: notices are queued in `push_outbox` and nothing sends them.
- §3 INV-6: no clock is corrected against the server.
- §9.3: there is no privacy policy. §9.5: nobody can be blocked from a screen.
- The first screen leads only to the birds in the air. The loft, the letters, the
  correspondents, the Columbarium, the invitation, the choice of a town and the
  deletion of the account are reached only by typing their address, and
  `open_loft` has no screen.

**`ROADMAP.md` vs. `PRODUCT.md`:** every pending item cites a section that asks
for it; none names a §8 non-goal.
