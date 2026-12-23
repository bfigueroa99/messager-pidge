# Questions for the human

The loop writes here when it hits a decision only a person can make: product
ambiguity, credentials, spend, or a conflict with `docs/PRODUCT.md`. A hard bug
or an unfamiliar API is **not** a question — that is the job.

To answer: fill in `**Answer:**` and change `[open]` to `[answered]`. The next
iteration picks it up on the next firing; there is nothing to restart.

If a question sits open for more than 24 hours and its recommendation is safe,
the loop takes its own recommendation, records an ADR, and proceeds. It degrades
toward progress, not toward deadlock.

---

## Q-001 — [open] — iteration 0 — item M0-07

**Question:** What is the app actually called?

**Why blocking:** It goes in `app.json`, the bundle identifier, the Expo slug
and every user-facing string. Changing it after those exist is a chore, and the
bundle id in particular is painful to change once a build has been submitted.

**Constraint:** It must not be **Carrier Pidge** — that is the existing App
Store app (id 6762161637) whose mechanics this project reproduces. Reusing the
name invites a takedown and makes the work unpublishable.

**Options:**
(a) `Loft` — the current working name. Short, in-fiction, the place a homing
    pigeon returns to. Likely crowded as a bare App Store name.
(b) `Homing` — names the mechanic and the feeling at once.
(c) `Palomar` — Spanish for pigeon loft; distinctive in English-language stores.
(d) Something else entirely.

**My recommendation if you do not answer:** (a) `Loft` as the internal product
name, with the App Store display name deferred to `M4`. Nothing ships before
then, so this only needs to be settled once a build is submitted.

**Answer:**

---

## Q-002 — [open] — iteration 0 — item M1-08

**Question:** Which Supabase project should the loop deploy migrations to, and
where do its credentials live?

**Why blocking:** Auth flows, Realtime authorization and real `pg_cron`
behaviour cannot be tested against PGlite (see ADR-006). Validating them needs a
real project. The loop has no way to create one or to hold a secret.

**What is needed:** a free-tier Supabase project, with `SUPABASE_URL`,
`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ACCESS_TOKEN` set
as GitHub Actions repository secrets.

**My recommendation if you do not answer:** the loop keeps building against
PGlite and defers every item that requires a live backend, noting the growing
gap in `docs/JOURNAL.md`. Work continues; it just cannot verify auth or Realtime
until this exists.

**Answer:**

---

## Q-003 — [open] — iteration 1 — infrastructure

**Question:** Can GitHub Actions be enabled for this repository?

**Why it matters:** The `verify` workflow is queued and then fails in about two
seconds with no runner assigned (`runner_id: 0`, empty `runner_name`), no step
output, and a 404 on its logs. That is GitHub declining to schedule the job, not
a failing build — three runs behaved identically, including on the very first
push.

**Likely causes:** Actions disabled for the repository or the account, or a
spending limit of zero. Both are in repository/account settings and cannot be
fixed by any commit.

**Impact if left alone:** low but real. `pnpm run verify` runs in every
iteration and is the actual gate, so the loop keeps working and keeps the branch
green. What is lost is the independent second check — an iteration that somehow
leaves a broken commit would not be caught by anything outside itself.

**Note:** `docs/LOOP.md` §1 was amended in iteration 1 so the loop recognises a
never-scheduled job and does **not** treat it as work. Without that, it would
have spent all 60 iterations trying to fix something outside the repository.

**My recommendation if you do not answer:** carry on. Local `verify` is a strong
gate on its own, and CI will start working the moment the setting changes, with
nothing to redeploy.

**Answer:**

---

## Q-004 — [answered] — iteration 5 — infrastructure — **RESOLVED 2026-08-20**

**Question:** Can the environment's configured git source revision be changed
from `refs/heads/master` to the working branch (or to `main`)?

**Why blocking:** This is the last uncontrolled variable, and the loop is
disabled until it is resolved. Three Routine firings produced nothing and left
no trace. A session created by hand with an explicit `source_revision` pointing
at the working branch did the entire job — clone, install, `verify` green,
push — in under four minutes. The environment is `env_017bAB2EkLZzvTxv8oNdRajs`,
and its stored revision is `refs/heads/master`, **a branch that has never
existed in this repository**: it only has `main` and the working branch.

**The evidence that it dies early:** `docs/LOOP.md` §2 makes a session push a
*claim* commit before implementing anything — seconds of work. No claim commit
ever appeared. So the session never reached §2; it failed in §0/§1, while
syncing or orienting. Every mitigation shipped so far (repo-discovery fallback,
`pnpm install`, denial resilience, the git/pnpm allowlist) applies to §3 onward,
which is why none of them changed the outcome.

**What was already ruled out** — see `docs/DIAGNOSTIC.md`: container, network,
npm registry, git remote, toolchain, permission surface.

**What is needed:** in the environment's settings, point the source at
`claude/app-development-loop-szg7yj` (or `main`). This cannot be done from
inside the repository, and `create_trigger` exposes no `source_revision`
parameter to override it per-Routine.

**My recommendation if you do not answer:** leave the Routine disabled. Firing
it again without changing this would burn containers to reproduce a known
failure. The bootstrap in this branch stands on its own and is unaffected.

**To resume once fixed:** `update_trigger({trigger_id:
"trig_01E64KH7PJ17htCeFnrcpqkf", enabled: true})`. Nothing else needs rebuilding.

**Answer:**

**Answer (2026-08-20):** resolved. The Routine gained an explicit
`sources: [{git_repository: {url: ".../messager-pidge"}}]` entry at 20:35 UTC —
it previously had none and so inherited the environment's `refs/heads/master`.
It fired at 20:42:56 and the session worked: it synced, claimed `M0-07`, built
the Expo shell, fixed two blockers, ran `verify` green and landed the item in 32
minutes. The diagnosis in this question was correct — the cause was how sessions
were sourced, not anything in the repository.

**Standing note for future agents:** if firings ever go silent again, check the
Routine's `sources` before touching `docs/LOOP.md`. Three protocol revisions and
a permission allowlist produced no change; one source entry fixed it.

---

## Q-005 — [answered] — 2026-10-25 — infrastructure — the loop has stopped

**Question:** Should the loop run again, and until when?

**Why blocking:** Two things stop it, and neither can be changed from inside a
session:

1. `budget.stop_after` in `.loop/state.json` is `2026-09-15T00:00:00Z`. It
   passed five days after the last iteration, so every firing since would have
   stopped on it at once.
2. Nothing fires the loop. On 2026-10-25 the Routine named in `Q-004`
   (`trig_01E64KH7PJ17htCeFnrcpqkf`) answered "not found", and no Routine
   visible from this account runs this repository's loop.

A third stop is gone: iteration 43 had set `paused: true` itself, because the
protocol's only answer to an empty roadmap was to stop. `M0-16` replaced that
rule with a PLAN step and cleared the pause; from now on only a person sets
`paused`.

**What is needed:**
- Move `budget.stop_after` forward, and raise `budget.max_iterations` (60, with
  43 used) if more than 17 iterations are wanted.
- A Routine firing every twelve hours, sourced from this repository on
  `claude/app-development-loop-szg7yj`, whose prompt is `.claude/loop.md`.

**What happens next:** the first firing finds nothing workable and runs PLAN
(`docs/LOOP.md` §11): it proposes the next milestone from `docs/PRODUCT.md`
(§7 still has the bird's flight home, the Columbarium, the Atlas and Passage's
dispatch feed with no roadmap item), and builds it from 24 hours later unless
you veto items. `M1-11` stays blocked on `Q-002`.

**My recommendation if you do not answer:** none the loop can take. This is
spend, so it never degrades to a default; until it is answered nothing fires.

**Answer (2026-12-22):** yes, run again. The owner first asked for a higher
budget with no figure, and later that day chose one: 100 iterations, until 31
March. `budget.max_iterations` is 100 (64 used) and `budget.stop_after` is
`2027-03-31T00:00:00Z`. The loop no longer needs a Routine
of its own: the turnos-loops rotation can fire it (`M0-23`), once the owner presses
«Volver a probar» for this project there; the rotation still has it marked as
having no loop, from 2026-12-14.

**Answer (2026-12-23):** 50 more iterations. The owner asked for 50 iterations of
every project's loop ("quiero que en cada proyecto que tengo corras 50 iteraciones
en cada uno de sus loops"), with 64 used here, so `budget.max_iterations` goes from
100 to 114. `budget.stop_after` stays at the date he chose.
Later that day the owner approved the plan of M7, four items, with 114 already used: it
goes to 118, for the two items left and the hardening and audit that fell due before them.

## Q-006 — [answered] — iteration 47 — item M2-02
**Question:** How long does a bird rest at the destination before it flies
home? PRODUCT.md §7 says "on arrival it rests, then flies home the same
distance" and gives no duration. `planHomeLeg` (M2-01) takes it as `restMs`;
M2-02 needs one value for the release handler to plan the home leg.

**Why blocking:** it is a product number a user feels on every send (how long
a bird is gone), and CLAUDE.md and M2-01's item both say not to invent it.

**Options:** (a) no rest at all — it turns straight round (the home leg alone
already doubles the time a bird is away); (b) a fixed rest, e.g. 1 hour or
until the next local morning at the destination; (c) rest proportional to the
outbound flight time.

**My recommendation if you do not answer:** (b) a fixed 1 hour, as a named
constant in `packages/flight-sim/src/constants.ts` ("changing it is a product
decision"), because it is the simplest value that still reads as a rest and is
trivially changed later. Safe to take after 24 hours: it changes no data that
already exists.

**Answer:** Recommendation taken by iteration 65 after 24 hours, see ADR-012: a
fixed rest of one hour, `HOME_REST_MS`. A person changes it by changing that
constant.

## Q-007 — [answered] — iteration 54 — item M2-09
**Question:** Should the recipient be told "a pigeon is arriving for you" when the bird will die on the way?

**Why blocking:** PRODUCT.md §4 pillar 5 lists the notice; §6 says death visibility is sender only — "the recipient never learns the message existed" — and the `[M0-05]` tests pin that. Announcing every bird at release tells the recipient a lost message existed; announcing only the ones that will live leaks the fate before it happens (INV-5). No timing satisfies both.

**Options:** (a) announce every bird at release, and relax §6 to "the recipient never learns *what it said* or *how it died*" (the `[M0-05]` push test would change, by a person's decision); (b) never announce — drop the third notification from PRODUCT.md; (c) announce only once the bird has landed, i.e. the existing "arrived" push already is the notice, and pillar 5's third notification means that one.

**My recommendation if you do not answer:** none the loop can take — every option edits PRODUCT.md or an existing test, both a person's call. Until answered, M2-09 stays blocked and nothing queues `arriving`.

**Also found (iteration 65, AUDIT):** pillar 5's first notice, "your pigeon
arrived", reads as the *sender's* — it is their pigeon. The reaper sends
`arrived` to the recipient ("A pigeon has arrived") and nothing to the sender. If
(c) is the answer, the natural completion is: `arrived` to the sender, `arriving`
to the recipient, both at landing. The `[M0-05]` tests count one push per
delivered flight, so this too is a person's call.

**Answer:** (c), chosen by the owner on 2026-12-23: tell the recipient only once the
bird has landed, and tell the sender then that their pigeon arrived. A loss stays
the sender's alone.

---

## Q-008 — [answered] — iteration 76 — item M0-37
**Question:** When somebody deletes their account, what becomes of the birds and letters they sent and received?

**Why blocking:** today the deletion fails outright: `flights` refers to both
people and refuses to lose either. Any rule that makes it work destroys something
that is also the other person's, and PRODUCT.md does not say which way to go.

**Options:** (a) everything goes: every letter they sent disappears, those already
read included, and a bird a correspondent had in the air to them turns up at home;
(b) what they wrote and had delivered stays with whoever received it, under their
name as it was, and only their profile, loft, birds and undelivered notes go;
(c) as (b), with the sender's name removed.

**My recommendation if you do not answer:** none the loop can take: it decides what
happens to people's letters, and it cannot be taken back once it has run. If asked,
(a): it is what "delete my account" means, it holds the least, and the app stores
expect it.

**Answer:** (a), chosen by the owner on 2026-12-23: everything goes, the letters they
had already delivered included, and a bird that was on its way to them comes home
to its owner by itself.

---

## Q-009 — [open] — iteration 111 — item M6-08
**Question:** Who answers for the app, and where does somebody write to them about their data?

**Not blocking:** the privacy page (`/privacy`) describes what the database does and
says nothing of who runs it, because nobody has said. The app stores ask for a name, a
way to write to them, and a public address for this page.

**Only a person can say:** the name and the address; which law applies; how long the
host keeps backups, which outlive a deleted account and depend on the plan of the project
in Q-002. When there is an answer, those are new sentences, and the one about deleting an
account has to mention the backups.
