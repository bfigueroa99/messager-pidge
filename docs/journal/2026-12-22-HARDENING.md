## Iteration 46 — 2026-12-22 — HARDEN: the engine bundle can no longer go stale silently

- **Outcome:** done. Second of the ten iterations the owner asked for on
  2026-12-22 (branch `claude/loop10-2026-12-22`). The selector, over a
  throwaway copy with the spent budget set aside, answered `hardening`
  (45 − 40 ≥ 5). `iteration` 45 → 46, `last_hardening_iteration` = 46.
- **What changed:** M2-01 (iteration 45) changed `packages/flight-sim` and
  left `supabase/functions/_shared/flight-sim.js` — the committed esbuild
  bundle the Edge Function imports (ADR-010) — out of date. Its only guard
  was "CI regenerates it and fails on `git diff`", and CI does not run
  (Q-003). New `[M1-02]` test rebuilds the bundle in memory
  (`buildEngineBundle({ write: false })`, `tests/scripts/check-bundle-fresh.mjs`)
  and compares it byte for byte with the committed file; red on the stale
  bundle, green after `pnpm run build:engine`. The bundle is regenerated.
- **§6 checklist:** (1) ticked criteria without tests — `gate:roadmap` green,
  none found. (2) `npx knip@5`: the "unused files" are entry points (loop
  scripts, Expo configs, Edge Function `index.ts`, test helper scripts);
  `expo-font` is flagged unused and `expo-updates` unlisted, but both are
  Expo runtime/peer concerns that only a device build can prove — left
  alone, not verifiable in this container. (3) `/simplify` not run. (4)
  flight-sim coverage 99.1% / 90.8%, above 90/85. (5) no `any`,
  `@ts-ignore`, `TODO` or `FIXME` in source. (6) no dependency added.
- **Surprises for the next agent:** every change to `packages/flight-sim`
  now needs `pnpm run build:engine` and the regenerated
  `supabase/functions/_shared/flight-sim.js` in the same commit, or `verify`
  goes red on `[M1-02]`.
- **Follow-ups filed:** none. For a person: whether `expo-font` can go
  (needs a device build).
