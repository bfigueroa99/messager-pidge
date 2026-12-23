## Iteration 70 — 2026-12-23 — HARDEN: the database suite creates its cluster once per file

- **Outcome:** done. `last_hardening_iteration` = 70.
- **What changed:** `freshDb()` ran `initdb` and nineteen migrations for each of
  83 tests: 2.7 s each, 2.5 of them `initdb`. A test file now does it once, and
  every test starts its own Postgres from a copy of those files (0.35 s). The
  `db` project went from 89 s to 47 s, `verify` from about 3 min to 2.
  `RADII` was declared and never used while four styles repeated its `8`; they use
  it. `CLAUDE.md` and `README.md` gave a `pnpm test -- --selectProjects db` that
  finds no tests (pnpm 10 passes the `--` on to jest); corrected.
- **§6 checklist:** (1) `gate:roadmap` green. (2) `npx knip`: entry points, the
  bundle's exports and `expo-font`, which the static web export needs
  (docs/JOURNAL.md, M0-07). (3) as above. (4) coverage above threshold. (5) none.
  (6) no dependency added.
- **Verified:** same 556 tests, none edited; `verify` green.
- **Skill of the turn:** react-performance, its first priority: work repeated in
  series that is needed once.
- **Surprises for the next agent:** the long pole of `verify` is now
  `tests/shot.test.ts` with `tests/web-export.test.ts`, about 100 s in series
  behind the Metro lock on purpose. Do not take the lock away.
- **Follow-ups filed:** none.
