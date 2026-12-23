# Loft — repo conventions

Read `docs/PRODUCT.md` for **what** we are building and `docs/LOOP.md` for
**how** work proceeds. This file is only *how we write code here*.

## Stack

pnpm workspaces · TypeScript strict · Jest · Supabase (Postgres, RLS, Edge
Functions, pg_cron) · Expo SDK 57 + React Native 0.86 (the app, from `M0-06`).

## The layering rule — this is load-bearing

```
packages/flight-sim/   Pure TypeScript. ZERO dependencies. No react, no expo,
                       no @supabase, no node builtins. No Date.now(), no
                       Math.random() — time and randomness are parameters.
                       Runs in React Native, in Deno, and in Jest.
supabase/              Migrations, RLS, Edge Functions. Forward-only.
apps/mobile/src/       Screens and components. Thin. If you are computing
                       something in a component, it belongs in flight-sim.
```

**This container has no macOS, no Xcode, no simulator, and no KVM. The UI cannot
be verified by running it.** Therefore: push logic down into `packages/flight-sim`
until the UI is trivially, obviously correct. This is not a style preference, it
is the only way this codebase can be trusted. ESLint enforces it — see the
`no-restricted-imports` block in `eslint.config.mjs`.

## Commands

```bash
pnpm install
pnpm run verify      # typecheck + lint + coverage + roadmap gate + test-count gate
pnpm run typecheck
pnpm run lint
pnpm test
pnpm test -- --selectProjects flight-sim   # fast: the pure engine only
pnpm test -- --selectProjects db           # slower: PGlite + real migrations
node scripts/loop-next.mjs                 # what the loop does next, and what needs a human
```

**Nothing runs `verify` for you.** There is no pre-commit hook — `core.hooksPath`
is unset and `.git/hooks` holds only the stock `.sample` files in a fresh
container — and GitHub Actions is not currently scheduling jobs for this
repository (Q-003). So `verify` is not a safety net that catches you; it is a
command you must run yourself before every commit. Run it, read it, then commit.

## Testing

- **`flight-sim` is gated at 90% statements / 85% branches.** It is pure and it
  is the product. Do not chase coverage anywhere else.
- **The RLS suite runs against real Postgres**, compiled to WASM via PGlite,
  with the real migration files. Docker is unavailable here, so `supabase start`
  is not an option. `supabase/tests/shims/00_pre.sql` stands in for `auth`,
  `cron` and `realtime`.
- PGlite needs `NODE_OPTIONS=--experimental-vm-modules`; the npm scripts already
  set it.
- **Every test name must contain its roadmap item ID in brackets** —
  `it('[M1-04] …')`. `pnpm run gate:roadmap` fails the build otherwise, and that
  gate is what stops items being marked done without evidence.

## Rules

- TypeScript `strict: true`. No `any`. No `@ts-ignore` without an adjacent
  comment explaining why and a roadmap item to remove it.
- **No new runtime dependency without an ADR** in `docs/DECISIONS.md`.
- **Never weaken, skip, or delete an existing test to make a build pass.** If a
  test is genuinely wrong, that is its own roadmap item with its own rationale.
- **Never add a fast path, an undo, or a streak.** See `docs/PRODUCT.md` §8.
  These are the three things an autonomous agent reliably drifts toward.
- Time is always epoch milliseconds, always UTC, always named `*Ms` or `*At`.
- Migrations are forward-only. Never edit a merged migration; add a new one.
- Commit messages: `<ITEM-ID>: imperative summary`
  (e.g. `M1-04: render the flight card countdown`).

## Two traps worth knowing before you touch SQL

- Write `(select auth.uid())`, never bare `auth.uid()`. The scalar subquery lets
  Postgres hoist it into an InitPlan and evaluate it once per query instead of
  once per row — a 50–100× difference on a large scan. Do not "simplify" these.
- `landed_at` is set from `resolve_at`, never from `now()`, so cron jitter never
  leaks into a timestamp a user can see.

<!-- skillsf99:enlace -->
## Skills y herramientas: skillsf99 y supermcp

Las skills de este repo salen de [skillsf99](https://github.com/bfigueroa99/skillsf99) y sus herramientas de
[supermcp](https://github.com/bfigueroa99/supermcp), los dos de la cuenta. Los comandos están en `ENLACE.md` de
skillsf99. Esto es para el agente que trabaja en el repo: las reglas de este archivo sobre ramas, puerta y
vendorizado siguen mandando, y lo que el proyecto construye (sus propios conectores, servidores MCP o skills para
quien lo usa) sigue sus reglas.

- **Buscar y elegir** una skill, también para un paso del loop: `elegir-skills` de skillsf99, y el modelo y el
  esfuerzo de cada paso con `elegir-modelo`. skillsf99 va primero; buscar afuera (`find-skills`, skills.sh) es solo
  para lo que su catálogo no tiene, y lo que sirva se anota para que entre a skillsf99.
- **Rotar**: cada iteración del loop suma, a las skills fijas de su tabla, una de turno: la que hace más que este repo
  no usa. La nombra `python3 "$SKILLSF99/loop/loop.py" rotar .` (`SKILLSF99` es el clon, en `dev`), con lo que hay que
  mirar y su ruta. Se lee entera, se usa en el trabajo y queda en el cuerpo de un commit de la iteración como
  `Skill-de-turno: <nombre>`. Si no se puede correr, sigue con la tabla y dilo.
- **Guardar** una skill nueva o mejorada: la que sirve a otros proyectos va a skillsf99 (PR a su `dev`, o un issue
  allí si esta sesión no puede) y vuelve aquí con `elegir.py copiar`; la que es solo de este repo vive en su carpeta
  de skills y skillsf99 la guarda en `propias/`. Nunca una instalación global ni `npx skills update`.
- **Herramientas**: un servidor MCP, una API o un programa de terminal se conecta como conector de supermcp, con
  versión fija y su aprobación, no suelto en este repo (`.mcp.json`) ni con la clave en el repo.
- **Sin los repos a mano**: en Claude Code en la nube, adjunta `bfigueroa99/skillsf99` (y `bfigueroa99/supermcp`
  si hace falta) con `add_repo`, de solo lectura. Si no se puede, sigue con lo que hay y dilo.
<!-- /skillsf99:enlace -->
