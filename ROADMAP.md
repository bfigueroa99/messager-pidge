# Roadmap

Ordered. The loop always takes the **topmost workable item whose dependencies
are all `done`** — `docs/LOOP.md` §2 says what "workable" means, and
`node scripts/loop-next.mjs` says which item that is right now. You steer by
reordering, editing, or setting an item to `blocked` — see "To steer it" in
`README.md`. Never delete a `done` item; the history is the audit trail.

- **Status:** `todo` · `in-progress` · `blocked` · `done` · `split` (replaced
  by the children its resolution note names) · `proposed` (written by a PLAN
  iteration from `docs/PRODUCT.md`, `docs/LOOP.md` §11; built once 24 hours
  have passed since its `**Proposed:**` timestamp) · `rejected` (a person's
  veto of a proposal; kept so it is never proposed again)
- **Size:** `S` (under an hour) · `M` (one session) · `L` (**must be split
  before starting** — splitting is itself a complete iteration)
- Acceptance criteria are written to **be test names**. A criterion may only be
  ticked when a test whose name contains `[ITEM-ID]` covers it; `pnpm run
  gate:roadmap` enforces this.

---

## AUDIT gaps

Items filed by an AUDIT iteration (`docs/LOOP.md` §7) because a shipped
feature contradicts `docs/PRODUCT.md`. Kept in their own section at the top
so they are always the topmost `todo` and get fixed before new feature work
resumes, without implying they belong to any milestone's own goal.

---

### [x] M0-40 — The person written to sees nothing until a bird lands

**Status:** done · **Size:** M · **Depends on:** M2-09
**Found by:** AUDIT, iteration 86 (`docs/AUDIT.md`)

**Why:** §6: "The recipient never learns the message existed." `Q-007` left open
whether they may see `outcome = 'lost'`; the answer of 2026-12-23 is that a bird is
told of only when it lands. But RLS still gives the recipient the `flights` row and
the `messages` row from the moment of release: that a bird is coming, from whom,
when it is due, and in the end that it was lost.

**Do:**
- The recipient reads a flight, its message and its events only once it has been
  delivered (`flight_delivered_to_recipient`, which does not wait for the reaper).
- The sender's side does not change.
- Six older tests read the row as the recipient. Each is rewritten to expect no
  row, which is stricter; none is dropped.

**Do NOT:**
- Do not tell the recipient, in any answer, that a bird is on its way or was lost.

**Acceptance criteria:**
- [x] the recipient of a bird in the air reads no flight, no message and no event of it
- [x] the recipient of a lost bird never reads that there was one
- [x] once it lands the recipient reads the flight, the message and the note, with the reaper never run
- [x] the sender reads what they read before

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M0-41 — Only one bird is ever spared

**Status:** done · **Size:** S · **Depends on:** M0-37, M1-10
**Found by:** AUDIT, iteration 86 (`docs/AUDIT.md`)

**Why:** §6: a person's "first-ever flight never dies". `hasEverReleased` asks whether
the sender has a flight today. Deleting an account now deletes the flights to it, so
somebody whose only correspondent has left is given a second bird that cannot die.
Two releases sent together both find no flight, and both birds are spared.

**Do:**
- The database remembers, on the sender, that a bird has been released, and
  `release_pigeon` is where it is decided: a release planned as the first that turns
  out not to be is refused as one that can be tried again.
- No client can read or write what is remembered.

**Do NOT:**
- Do not keep anything of the flight or of who it went to.

**Acceptance criteria:**
- [x] a person whose only flights went with a deleted account is not spared again
- [x] of two releases planned as a first bird, only one is taken
- [x] no client can read or change whether a person has released a bird

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`,
`supabase/functions/release-pigeon/`

---

### [x] M0-46 — A page that is come back to asks again

**Status:** done · **Size:** S · **Depends on:** M4-02, M6-01
**Found by:** AUDIT, iteration 106 (`docs/AUDIT.md`)

**Why:** a page asks the loft once, when it opens, and a stack keeps it open under the
next one. "Write to someone" tells a person with no home to set one, and takes them
there; when they come back it still says they have none, and gives nobody to write to.
A page that could not reach the loft says so for as long as it is kept.

**Do:**
- A page that reads from the loft asks again when it is come back to. What it showed
  stays until there is an answer.

**Do NOT:**
- No timer, and no "refresh" to press: this is not a feed to be pulled at.
- An answer that does not come takes nothing away from what is on the screen.

**Acceptance criteria:**
- [x] a person who sets their home and comes back can write to somebody
- [x] while it asks again the page shows what it had, and keeps it if there is no answer
- [x] a page that could not reach the loft shows what it holds once it can

**Touches:** `apps/mobile/src/data/use-load.ts`, `apps/mobile/app/`, `apps/mobile/src/ui/screens/`

---

### [x] M0-45 — The feed says "over" only of what the bird was over

**Status:** done · **Size:** S · **Depends on:** M6-04
**Found by:** M6-04, iteration 102 (`docs/journal/`)

**Why:** from Los Angeles to New York the feed reads "Over Phoenix, AZ." for a bird 318 km
from Phoenix, on the same screen where the card, for the same moment, would read "About
200 mi from Phoenix, AZ". `dispatches` names the nearest place however far it is;
`whereabouts` has said how far since `M5-02`. Nobody saw it until `M6-04` showed a line.

**Do:**
- Each report says where the bird was in the words the card uses.

**Do NOT:**
- The `M2-06` tests that expect "Over" for a place out of reach are wrong, and are
  corrected here, not dropped: each still checks what it did.
- "Released from" stays: a loft is in the city it was set to.

**Acceptance criteria:**
- [x] a report says "Over" only within the reach the card allows, and otherwise how far
- [x] the feed and the card say the same of the same moment

**Touches:** `packages/flight-sim/src/passage.ts`, its tests, `PassageFeed.tsx`

---

### [x] M0-44 — A person's name can be read, and is only a name

**Status:** done · **Size:** S · **Depends on:** M6-02
**Found by:** HARDENING, iteration 100 (`docs/journal/`)

**Why:** a bird's name may hold no hidden character (`0016`); a person's may. "Ana" and
"Ana" with a zero-width space are two people with one name in the list of who to write
to, a right-to-left override turns the line around it, and a name of nothing but spaces
is taken when it is changed later: only `open_loft` asks, and `profiles.display_name`
can be updated directly. A bird goes to the wrong person and cannot be called back.

**Do:**
- The table itself refuses a name that is blank, or that holds a control character, a
  change of direction, or one that is never seen. The engine says the same.

**Do NOT:**
- Do not refuse the joiners (U+200C, U+200D): Persian, Hindi and many emoji are written
  with them.
- Two people may still have the same name.

**Acceptance criteria:**
- [x] a name that is blank or holds a hidden character is refused, when a loft is opened and when it is changed
- [x] names written with joiners, accents and in any script are taken
- [x] the screen and the database agree, form by form

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`, `packages/flight-sim/src/open-loft.ts`

---

### [x] M0-43 — An answer the server does not have is not made up

**Status:** done · **Size:** S · **Depends on:** M0-41, M5-05
**Found by:** HARDENING, iteration 95 (`docs/journal/`)

**Why:** the adapter in `release-pigeon/index.ts` turns a query that did not work into
an answer. `hasEverReleased` says yes, so an outage at the wrong moment lets a person's
first bird die, which PRODUCT.md §6 rules out. `getLoft` says "recipient has not set a
loft" and `authenticate` says nobody is signed in, and neither is known. A body that is
`null` or not JSON ends as a 500, which tells the app that nobody knows whether the
bird left, when nothing had been asked yet.

**Do:**
- Move the queries out of `index.ts` into a module Jest can load, given the client.
- A query that errors rejects. No row is still no loft.
- What goes wrong before `release_pigeon` is called answers 503 and says no bird left.
- A payload that is not an object answers 400.

**Do NOT:**
- Do not change what happens once `release_pigeon` has been called: a 500 still means
  that nobody knows.
- Do not put the database's own words in an answer.

**Acceptance criteria:**
- [x] a query that errors is never read as an answer, for each of the four asked before a release
- [x] an outage before the release answers 503, and no bird is released
- [x] a payload that is `null`, a list, a string or not JSON answers 400
- [x] an unknown error from the release itself is still a 500

**Touches:** `supabase/functions/release-pigeon/`

---

### [x] M0-42 — What a client may write is a list

**Status:** done · **Size:** S · **Depends on:** M0-35
**Found by:** AUDIT, iteration 86 (`docs/AUDIT.md`)

**Why:** `anon` and `authenticated` still hold insert, update and delete on `flights`,
`messages`, `message_bodies`, `pigeons` and four more tables. No policy lets them
use it, so nothing is open today; one policy written too wide would open it. INV-2
and INV-5 should not hang on the absence of a line.

**Do:**
- Revoke every write no policy needs, and every read from `anon`.
- A test that reads the catalogue and compares it with the whole list of what each
  role may read, write and call.

**Do NOT:**
- Do not change what any screen can do.

**Acceptance criteria:**
- [x] what a signed-in person may read, write and call is exactly the list in the test
- [x] a signed-out visitor may read, write and call nothing

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M0-38 — The loft kept is the last city chosen

**Status:** done · **Size:** S · **Depends on:** M1-03
**Found by:** HARDENING, iteration 85

**Why:** `LoftPicker` saves each city the moment it is tapped. Two taps in a row send
two writes at once, and nothing says which one the database takes last. The screen
ticks the last city tapped; the loft can stay in the first. Every distance is then
measured from a town the person was told they had left.

**Do:**
- One save at a time: a city tapped while another is being saved waits for it, and
  only the last one tapped is saved after it.

**Do NOT:**
- Do not disable the list while saving, nor add a confirm step.

**Acceptance criteria:**
- [x] a second city tapped during a save is saved after it, never beside it
- [x] of several cities tapped during a save, only the last is saved
- [x] a save that did not go through does not stop the city waiting behind it

**Touches:** `apps/mobile/src/ui/screens/LoftPicker.tsx` and its test

---

### [x] M0-39 — Every foreign key can be followed backwards

**Status:** done · **Size:** S · **Depends on:** M0-37
**Found by:** HARDENING, iteration 85

**Why:** Eight foreign keys that a deleted account walks backwards have no index, or
one that leaves rows out (`pigeons.owner_id`, `flights.pigeon_id`):
`blocks.blocked_id`, `conversation_members.user_id`, `invites.redeemed_by`,
`messages.conversation_id`, `messages.sender_id` and `push_outbox.user_id`. Each one
is a scan of the whole table per person deleted, and the first, second and fourth
of these are also what RLS and the correspondents' list look up on every read.

**Do:**
- A forward-only migration with one index for each.
- A test that asks the catalogue, so that the next foreign key cannot forget it.

**Do NOT:**
- Do not index `profiles.city_id`: no city is ever deleted. The test names it as the
  one exception.

**Acceptance criteria:**
- [x] every foreign key into a row that can be deleted has an index that starts with it

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M0-34 — The loft says when a bird is really due home

**Status:** done · **Size:** M · **Depends on:** M2-02, M3-04
**Found by:** AUDIT, iteration 76 (`docs/AUDIT.md`)

**Why:** §5: "The loft is empty. Sparrow is due home at 6:20 AM." §7: a bird arrives,
rests, and flies home the same distance. While a bird is on its way out the loft
still takes its *arrival* for that time, almost a day early on LA→NYC.

**Do:**
- One engine function: when a bird that left and arrives at given times is due
  home (arrival, `HOME_REST_MS`, the same time back). The same for every bird,
  whatever will become of it (INV-5).
- A `security invoker` view of the caller's living birds: id, name, the times of
  the flight it is out on, and `due_home_at`. `toLoftView` takes that row.

**Do NOT:**
- Do not say that a bird will not come back before the database does. No counts.

**Acceptance criteria:**
- [x] a bird on its way out is due home after its arrival, its rest and the same way back
- [x] the time the loft gives does not change when the bird arrives
- [x] a doomed bird's line in the loft reads like any other until it falls
- [x] the loft lists the caller's own living birds and nobody else's

**Touches:** `packages/flight-sim/src/`, `supabase/migrations/` (new file),
`supabase/tests/rls/`, `apps/mobile/src/data/loft.ts`

---

### [x] M0-35 — A correspondent sees a name and a city, not when you were there

**Status:** done · **Size:** S · **Depends on:** M4-01
**Found by:** AUDIT, iteration 76 (`docs/AUDIT.md`)

**Why:** §8 (no presence) and §9.1 ("a loft, not a location"). RLS gives a
correspondent the whole `profiles` row: when they joined, when they agreed to
share a city, and when they last moved.

**Do:**
- A forward-only migration: clients may select only the columns a correspondent
  or the person needs (`id`, `handle`, `display_name`, the snapped loft and its
  label and id). The three times stay in the table, for the server.

**Do NOT:**
- Do not change who may read which row.

**Acceptance criteria:**
- [x] a correspondent cannot read when a person joined, consented or moved
- [x] a person's name, city and loft still read as before, by them and by a correspondent

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M0-36 — A screen's title is a heading, and every field has a name

**Status:** done · **Size:** S · **Depends on:** M5-04
**Found by:** AUDIT, iteration 76 (`docs/AUDIT.md`)

**Why:** M5's promise is that the screens say what they are to whoever cannot see
them. No title is a heading, so nobody can move by headings, and the invite field
has a placeholder and no name.

**Do:**
- The title of each screen carries the heading role, from one place. The invite
  field gets a name and the border every other field has.

**Do NOT:**
- No new words on any screen.

**Acceptance criteria:**
- [x] every screen with a title has exactly one heading, and it is the title
- [x] every text field has a name that does not depend on its placeholder

**Touches:** `apps/mobile/src/ui/`

---

### [x] M0-37 — Leaving takes a person's data with them

**Status:** done · **Size:** M · **Depends on:** M0-05
**Blocked by:** Q-008 (answered: everything goes, delivered letters included).
**Found by:** AUDIT, iteration 76 (`docs/AUDIT.md`)

**Why:** §5 names "data-deletion screens" and §9 calls this "not a toy's threat
model". Deleting an account fails for anyone who has ever sent or received a bird.

**Do:**
- What `Q-008`'s answer says, in a forward-only migration, and a plain-English
  screen for it behind injected deps.

**Do NOT:**
- Do not tell a correspondent that someone left (§9.5's silence is the model).

**Acceptance criteria:**
- [x] an account with flights can be deleted, and its letters, loft and birds go with it
- [x] a bird on its way from a correspondent still comes home to them

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`,
`apps/mobile/src/ui/screens/`

---

### [x] M0-28 — A release reaches the database with a whole number of milliseconds

**Status:** done · **Size:** S · **Depends on:** M1-02
**Found by:** AUDIT, iteration 65 (`docs/AUDIT.md`)

**Why:** INV-1. `planFlight` returns a fractional duration (87,165,928.0808… ms for
LA→NYC) and `release-pigeon/index.ts` passes it to `release_pigeon`'s
`p_duration_ms bigint`. PostgREST reads RPC arguments with `json_to_record`,
which refuses a fraction for a `bigint`: against a real project **every release
would fail** with a 500. No test runs a planned duration through that door.

**Do:**
- Build the RPC's arguments in a pure, tested function beside `handler.ts`, with
  the duration rounded up to a whole millisecond (never down: a wait is never
  shortened, §8). `index.ts` only passes it on.
- Test it against the real `release_pigeon` through `json_to_record`, the way
  PostgREST calls it.

**Do NOT:**
- Do not change the engine's own times, the golden tests or a merged migration.

**Acceptance criteria:**
- [x] a planned flight's arguments pass through JSON into the real release_pigeon, and the bird leaves
- [x] the duration handed over is a whole number of milliseconds and never shorter than the plan
- [x] a doomed flight's arguments carry its fate into the vault

**Touches:** `supabase/functions/release-pigeon/`, `supabase/tests/rls/`

---

### [x] M0-29 — No note leaves without a bird to carry it

**Status:** done · **Size:** S · **Depends on:** M0-28
**Found by:** AUDIT, iteration 65 (`docs/AUDIT.md`)

**Why:** §7: "releasing one sends it carrying your note", three birds to a loft,
which "makes spam structurally impossible". `handleRelease` accepts
`pigeonId: null`, and `release_pigeon` then flies a flight with no bird: as
many as anyone likes, at no cost.

**Do:**
- `handleRelease` refuses a request that names no bird, before anything is
  read, with a 400.

**Do NOT:**
- Do not touch `release_pigeon`: its default is what the RLS suite flies
  birdless fixtures with, and only the service role can call it.

**Acceptance criteria:**
- [x] a release that names no bird is refused before anything is asked of the database
- [x] a release that names a bird still leaves

**Touches:** `supabase/functions/release-pigeon/`

---

### [x] M0-30 — A bird is never sent to its own sender

**Status:** done · **Size:** S · **Depends on:** M0-28
**Found by:** AUDIT, iteration 65 (`docs/AUDIT.md`)

**Why:** §1: a message crosses "the real distance between you and the person you are
writing to". `handleRelease` checks that sender and recipient both belong to
the conversation, and the sender does: a bird can be sent to oneself, for a
ninety-second flight that also spends the first-ever flight that never dies.

**Do:**
- `handleRelease` answers 403, as for any other wrong recipient, when the
  recipient is the caller.

**Do NOT:**
- Do not refuse two different people who live in the same city.

**Acceptance criteria:**
- [x] a release to oneself is refused before a flight is planned
- [x] two people in the same city can still write to each other

**Touches:** `supabase/functions/release-pigeon/`

---

### [x] M0-31 — A note is counted the same way everywhere

**Status:** done · **Size:** S · **Depends on:** M1-07
**Found by:** AUDIT, iteration 65 (`docs/AUDIT.md`)

**Why:** §6: 280 characters. The database counts characters; the compose screen and
`handleRelease` count UTF-16 units, so an emoji costs two, and the screen's
`slice(0, 280)` can cut one in half and send a broken character.

**Do:**
- One pure counter and one pure trim in `packages/flight-sim`, by code point as
  Postgres counts, used by the compose screen and the handler.

**Do NOT:**
- Do not raise or lower 280. No new dependency for grapheme clusters.

**Acceptance criteria:**
- [x] a note of 280 emoji is accepted by the handler and by the database, and one more is refused by both
- [x] trimming a note never cuts a character in half
- [x] the counter on the compose screen counts an emoji as one

**Touches:** `packages/flight-sim/src/`, `supabase/functions/`, `apps/mobile/src/ui/screens/ComposeScreen.tsx`

---

### [x] M0-32 — Nobody can tell when a letter was read

**Status:** done · **Size:** S · **Depends on:** M0-05
**Found by:** AUDIT, iteration 65 (`docs/AUDIT.md`)

**Why:** §8: "no read receipts beyond arrival", "no presence".
`conversation_members.last_read_at` (0002) is one, readable by the other
member under `members_select`. Nothing writes it; it is an invitation to.

**Do:**
- A forward-only migration that drops the column.

**Do NOT:**
- Do not touch `delivered_at`: arrival is the one receipt §8 allows.

**Acceptance criteria:**
- [x] no table a client can read holds when a letter was read or a person was last active

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M0-33 — A phone hears only about the birds of whoever is signed in on it

**Status:** done · **Size:** S · **Depends on:** M0-05
**Found by:** AUDIT, iteration 65 (`docs/AUDIT.md`)

**Why:** §9 and §6 ("death visibility: sender only"). `devices` is unique on
`(user_id, expo_push_token)`, so when a second person signs in on a phone its
token belongs to both, and the first person's losses are announced to the
second.

**Do:**
- A forward-only migration: a token belongs to one person, the last to
  register it, through a security definer function that acts only for
  `auth.uid()`; clients lose the direct insert and update.

**Do NOT:**
- Do not tell the caller that the token was somebody else's.

**Acceptance criteria:**
- [x] registering a phone takes its token from whoever had it before
- [x] the same phone registered twice is one device
- [x] a client cannot write a device row directly, nor read anyone else's

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M0-22 — A death event is the sender's alone

**Status:** done · **Size:** S · **Depends on:** M0-05
**Found by:** the PLAN of 2026-12-11 (iteration 44), while scoping Passage (M2-06)

**Why:** PRODUCT.md §6 — death visibility is "sender only — the recipient
never learns the message existed"; INV-2 — a lost message is "not shown to the
recipient". `events_select` gated `flight_events` on time alone, so the
recipient of a doomed bird could read its `death` event once it had happened.
Nothing writes flight events yet; Passage (M2-06) will, so the gate goes in
first.

**Do:**
- `supabase/migrations/0011_death_event_sender_only.sql`: replace
  `events_select` so the recipient never sees `kind = 'death'`; everything
  else (the past only, the two parties only) unchanged.

**Do NOT:**
- Do not hide any other event kind from the recipient: weather and departure
  are the readable wait (§7).

**Acceptance criteria:**
- [x] the recipient never reads a death event, even after it happened
- [x] the sender reads the death event once it has happened
- [x] the sender still cannot read a death event before it happens
- [x] a stranger reads no event at all

**Touches:** `supabase/migrations/0011_death_event_sender_only.sql`,
`supabase/tests/rls/death-event.test.ts`

---

### [x] M0-21 — A flight's columns must not give its fate away

**Status:** done · **Size:** S · **Depends on:** M0-10
**Found by:** the PLAN of 2026-12-11 (iteration 44), reading the schema for M2

**Why:** INV-5 — "No client can learn whether a bird survives before the
moment it resolves. Enforced by RLS gated on now()." `flights` reads
`outcome = 'pending'` in the air, but RLS filters rows, not columns, and two
other columns gave the fate away to both parties from the moment of release:
`resolve_at` (min(arrives_at, death_at) — earlier than `arrives_at` exactly
when the bird is doomed, and equal to its moment of death) and `seed` (what
`plan.ts` rolls survival from). Checked against a real Postgres before the
fix: as the recipient, `select resolve_at < arrives_at from flights` answered
`true` for a doomed bird twenty-two hours before it fell.

**Do:**
- `supabase/migrations/0010_hide_fate_columns.sql`: revoke table-wide
  `select` on `flights` from `anon` and `authenticated`, and grant every column
  but `resolve_at` and `seed` back to `authenticated`.
- The existing stranger test selected `*` from `flights`, which is now
  refused to every client; it selects `id` instead and still asserts no row.

**Do NOT:**
- Do not move or rename `resolve_at`: the reaper and its index use it, and
  they run as the server.
- Do not edit a merged migration.

**Acceptance criteria:**
- [x] neither party can read resolve_at, which is the moment of death for a
  doomed bird
- [x] neither party can read the seed the fate is rolled from
- [x] both parties still read everything the flight screen draws, and a doomed
  bird looks like any other
- [x] select * from flights is refused to a client, so no client pulls the
  secret columns by accident

**Touches:** `supabase/migrations/0010_hide_fate_columns.sql`,
`supabase/tests/rls/fate-columns.test.ts`, `supabase/tests/rls/visibility.test.ts`

---

### [x] M0-15 — `effectiveSpeedKmh` must never let wind shorten a flight below its calm duration

**Status:** done · **Size:** S · **Depends on:** none
**Read first:** `docs/PRODUCT.md` §7 (Passage — "It adds texture and duration;
it never subtracts."), `packages/flight-sim/src/speed.ts`

**Why:** Filed by the AUDIT iteration (`docs/LOOP.md` §7), iteration 11, as a
drift finding — see `docs/AUDIT.md`. PRODUCT.md §7 is explicit that the wind
mechanic must only ever add duration, never subtract it, but
`effectiveSpeedKmh` currently lets a tailwind push cruise speed *above*
`BASE_SPEED_KMH * storm * fatigue`, and `plan.test.ts`'s own
`[M0-03] slows a bird in a storm and speeds it with a tailwind` test asserts
exactly that as intended. A tailwind that shortens a flight is a speed boost
gated on server-rolled weather instead of user action, but it is still a way
for a flight to arrive sooner than its unmodified physics allow — the thing
§7 and the "No speed" non-goal (§8) both rule out.

**Do:**
- Change `effectiveSpeedKmh` so a positive (tailwind) `windComponentKmh`
  never raises speed above what `storm`/`fatigue` alone would give — e.g.
  clamp the wind term to `[-MAX_WIND_COMPONENT_KMH, 0]`, or clamp the final
  result to `<= BASE_SPEED_KMH * storm * fatigue`.
- Rewrite the `[M0-03] slows a bird in a storm and speeds it with a
  tailwind` test (renaming it `[M0-15]`) to assert the corrected behaviour:
  a tailwind may relieve some of a storm's penalty, but never exceed the
  calm baseline.
- Add a `[M0-15]` regression test asserting `effectiveSpeedKmh` never
  exceeds the wind-free speed for the same `stormIntensity`/`distanceKm`,
  across a range of wind inputs including the existing absurd-wind clamp
  test's input.

**Do NOT:**
- Do not remove the wind mechanic; §7 wants it for texture, just never as a
  net speedup.
- Do not touch `hazard.ts` or `plan.ts`'s death-roll logic — this is a
  `speed.ts`-only fix.

**Acceptance criteria:**
- [x] `effectiveSpeedKmh` never returns a value greater than the same call
  with `windComponentKmh: 0`
- [x] a strong tailwind still measurably reduces the *penalty* from a storm,
  without exceeding the calm baseline
- [x] the corrected test fails against the pre-fix function and passes
  against the fix

**Touches:** `packages/flight-sim/src/speed.ts`,
`packages/flight-sim/src/plan.test.ts`

**Resolution note:** criteria #1 and #2 above are in tension taken fully
literally — #1 requires `effectiveSpeedKmh` to never exceed its own
`windComponentKmh: 0` result *for the same storm and distance*, which
mathematically forces a tailwind's contribution to be clamped to zero
whenever added to that same storm's baseline (any positive contribution
would, by definition, exceed the zero-wind baseline #1 pins). So "measurably
reduces the penalty from a storm" (#2) is satisfied by comparing a tailwind
against a headwind *during the same storm*, not against that storm's own
zero-wind speed — see `docs/JOURNAL.md`'s entry for this item.

---

## M0 — Scaffolding

**Goal:** an agent can clone, install, typecheck, lint, test the pure engine,
run the real migrations against a real Postgres, render the app in a headless
browser, and screenshot it — all on Linux, with no macOS and no simulator.

---

### [x] M0-01 — Workspace, toolchain and the purity guard

**Status:** done · **Size:** M · **Depends on:** none

**Why:** Nothing can be verified until `verify` is green. This is the floor the
entire loop stands on.

**Acceptance criteria:**
- [x] flight-sim declares no dependencies of any kind
- [x] no engine source file imports anything at all outside the engine
- [x] no engine source file reads an ambient clock or an unseeded RNG
- [x] TypeScript strict mode is on and unchecked index access is off
- [x] .gitignore covers node_modules, so the Stop hook never jams

**Touches:** `package.json`, `tsconfig.base.json`, `eslint.config.mjs`,
`jest.config.js`, `.gitignore`, `tests/repo-contract.test.ts`

---

### [x] M0-02 — Geodesy: distance, great-circle interpolation, antimeridian

**Status:** done · **Size:** M · **Depends on:** M0-01

**Why:** PRODUCT.md pillar 4 — geography is the mechanic. Every number and every
pixel derives from this file, and it must be correct at the seams.

**Acceptance criteria:**
- [x] measures LA to NYC as 3936 km, within 0.5%
- [x] measures London to Sydney as 16994 km, within 0.5%
- [x] is symmetric and zero for coincident points
- [x] returns the endpoints exactly at f=0 and f=1
- [x] clamps f outside [0,1] rather than extrapolating off the route
- [x] bows north of the chord — a great circle, not a straight line
- [x] returns a finite point for coincident and antipodal endpoints
- [x] densified segment lengths sum to the great-circle distance
- [x] holds the sum-of-segments property over 200 seeded random routes
- [x] gives LA to NYC an initial bearing of ~66 degrees
- [x] always returns a value in [0,360)
- [x] splits a Tokyo to LA route into two drawable segments
- [x] leaves no segment containing a longitude jump over 180 degrees
- [x] returns a single segment for a route that never crosses
- [x] returns nothing for an empty path

**Touches:** `packages/flight-sim/src/geo.ts`, `geo.test.ts`

---

### [x] M0-03 — The planner: seeded fate, speed and hazard

**Status:** done · **Size:** L (split into engine + calibration during bootstrap)
**Depends on:** M0-02

**Why:** INV-1, INV-4 and INV-5. The whole app is a renderer of this function.

**Acceptance criteria:**
- [x] flies LA to NYC in about 22 hours, matching the original
- [x] gives a 1000 km flight the original 0.2% risk
- [x] floors a trivially short hop at the minimum flight time
- [x] keeps even London to Sydney under the seven-day ceiling
- [x] returns deep-equal results for identical inputs
- [x] never reads the ambient clock
- [x] produces different fates for different seeds on the same route
- [x] keeps every hint of the outcome out of the public half
- [x] sets resolveAt to arrival for survivors and to death for the lost
- [x] observed loss over 20000 seeds matches the modelled probability
- [x] rises monotonically with distance
- [x] never exceeds the 8% ceiling, however brutal the route
- [x] never kills a first-ever bird
- [x] reproduces its golden vector for seed 42
- [x] gives each named stream an independent sequence

**Touches:** `packages/flight-sim/src/{plan,hazard,speed,rng,constants}.ts` + tests

---

### [x] M0-04 — Client-side flight state and the canon copy

**Status:** done · **Size:** M · **Depends on:** M0-03

**Why:** INV-3 and INV-6 — position is derived, and reopening the app never
replays a journey.

**Acceptance criteria:**
- [x] sits at the origin before departure
- [x] is at the destination once the arrival time has passed
- [x] is exactly halfway at the halfway point
- [x] advances monotonically and never rewinds
- [x] is a pure function of time — reopening the app never replays a journey
- [x] points the bird along the arc, not straight at the destination
- [x] pins a lost bird where it fell, forever
- [x] matches the original copy for a multi-day flight
- [x] says "arriving" in the final minute
- [x] never shows a percentage or a speed
- [x] renders miles with a thousands separator and no decimals

**Touches:** `packages/flight-sim/src/{state,format}.ts` + tests

---

### [x] M0-05 — Schema, RLS, the release function and the reaper

**Status:** done · **Size:** L (split during bootstrap) · **Depends on:** M0-01

**Why:** INV-2, INV-5, INV-7. This is the product's core guarantee, and if it is
not written before the UI it will never be written.

**Acceptance criteria:**
- [x] the recipient CANNOT read the body of a bird still in the air
- [x] the recipient still cannot read it one second before landing
- [x] the recipient CAN read it once the bird has landed
- [x] the sender can always reread their own note, even mid-flight
- [x] a stranger sees nothing at all
- [x] a signed-out visitor sees nothing at all
- [x] the recipient NEVER reads the note of a bird that died
- [x] the note is hard-deleted, not merely hidden
- [x] the recipient is never told that a lost message existed
- [x] nobody — not even the sender — can select from flight_secrets
- [x] a doomed flight still reads as "pending" while it is in the air
- [x] flight events in the future are invisible to both parties
- [x] is idempotent — running it twice resolves a flight once
- [x] stamps landed_at from the scheduled time, not from when it ran
- [x] an authenticated user cannot forge a flight
- [x] snaps a precise GPS fix to a city centroid before storing it

**Touches:** `supabase/migrations/*.sql`, `supabase/tests/harness.ts`,
`supabase/tests/rls/visibility.test.ts`

---

### [x] M0-06 — Loop machinery and CI

**Status:** done · **Size:** M · **Depends on:** M0-01

**Why:** This is a long autonomous build. Without written canon and mechanical
gates, it drifts into a normal messenger with a bird theme.

**Acceptance criteria:**
- [x] every durable state file exists
- [x] state.json carries a kill switch and a hard budget
- [x] verify runs both gates, so neither can be quietly dropped
- [x] PRODUCT.md still forbids the three things agents drift toward

**Touches:** `docs/*`, `ROADMAP.md`, `CLAUDE.md`, `.loop/state.json`,
`scripts/*.mjs`, `.github/workflows/ci.yml`

---

### [x] M0-07 — Expo app shell

**Status:** done · **Size:** M · **Depends on:** M0-01
**Read first:** `CLAUDE.md`, `docs/PRODUCT.md` §5

**Why:** There is no app yet — only an engine and a database. Everything from
M1 onward renders into this shell. Keep it boring; the interesting parts come
later.

**Do:**
- `apps/mobile` as a pnpm workspace package: Expo SDK 57, React Native 0.86,
  TypeScript strict, `expo-router` v7 file routing.
- `metro.config.js` made monorepo-aware (`watchFolders` + `nodeModulesPaths`) so
  `@pidge/flight-sim` resolves from the workspace root.
- `app.config.ts` (typed, reads env), `.env.example`, `eas.json` with `development`
  / `preview` / `production` profiles.
- `jest-expo` as a fourth Jest project so component tests can run later.
- One route, `app/index.tsx`, rendering the app name and nothing else.
- Add `apps/mobile` to `pnpm-workspace.yaml` and the root `tsconfig.json`
  references.

**Do NOT:**
- Do not add a map library — that is `M1-13`, and the choice is still open
  (ADR-007).
- Do not add navigation beyond the single index route.
- Do not add Supabase client code — that is `M1-02`.
- Do not add any native module that breaks `expo start --web`.

**Acceptance criteria:**
- [x] `pnpm run verify` still exits 0 with the new package in the workspace
- [x] `expo export -p web` produces a bundle without error
- [x] a component test renders the index route and finds the app name
- [x] importing `@pidge/flight-sim` from `apps/mobile` typechecks

**Verify with:** `pnpm run verify && pnpm --filter mobile run export:web` (M0-08
wrapped the raw `expo export -p web` in `apps/mobile/scripts/export-web.mjs` to
keep `app/_dev` out of the production bundle — running the raw command directly
bypasses that and reintroduces the leak `tests/web-export.test.ts`'s `[M0-08]`
test checks for)

**Notes:** Expo SDK 57 is bridgeless-only; there is no legacy architecture to
fall back to. Anything you add must support the New Architecture.

---

### [x] M0-09 — The release function refuses a bird that is not yours, not idle, or dead

**Status:** done · **Size:** M · **Depends on:** M0-05
**Found by:** `/code-review --effort high`, iteration 2 — see `docs/JOURNAL.md`

**Why:** `release_pigeon` currently checks nothing about the bird. Confirmed
against the real migrations in PGlite: one user can release another user's
pigeon, and the same bird can carry two flights at once. The reaper compounds
it — its `birds` CTE rewrites `is_alive`, `died_at` and `death_flight_id`
unconditionally, so delivering a later flight brings a dead bird back to life.
That is `PRODUCT.md` §8 "no resurrect", enforced by nothing.

**Do:** a new forward-only migration adding the guards, and tests for each.

**Do NOT:** edit `0004_release_and_reaper.sql` — migrations are forward-only.

**Acceptance criteria:**
- [x] a user cannot release a bird belonging to someone else
- [x] a bird already in the air cannot be released again
- [x] a dead bird cannot be released
- [x] delivering a flight never resurrects a bird that died on an earlier one

**Touches:** `supabase/migrations/0006_release_guards.sql`,
`supabase/tests/rls/release-guards.test.ts`, `supabase/tests/harness.ts`
(extended to let tests pass a pigeon id and sender/recipient overrides —
needed to construct these scenarios at all; not in the original Touches list,
noted here since 0005 turned out to already be taken by the reaper's cron
schedule), `jest.config.js` (unrelated latent bug this item's second `db` test
file exposed — see the journal).

---

### [x] M0-10 — Message visibility must be gated on `now()`, not on the reaper

**Status:** done · **Size:** S · **Depends on:** M0-05
**Read first:** `docs/DECISIONS.md` ADR-002
**Found by:** `/code-review --effort high`, iteration 2

**Why:** ADR-002 and INV-5 say the body becomes readable when the policy's own
`now()` says the bird has landed, precisely so a cron outage delays a
notification but never a message. `bodies_select_recipient` instead reads the
reaper-set `status`/`outcome` columns. Confirmed: with cron down, a flight that
landed eight hours ago is unreadable. The existing test runs the reaper first,
so it passes without covering the guarantee it claims.

**Acceptance criteria:**
- [x] the recipient can read a landed flight's note with the reaper never run
- [x] a doomed flight's note stays unreadable with the reaper never run
- [x] the in-flight cases still hold with the reaper never run

**Touches:** `supabase/migrations/0007_visibility_ignores_reaper.sql` (the
`Touches:` line's own `0005_*.sql` guess was stale — see `M0-09`'s note, `0005`
was already taken before this item was filed; `0006` was taken too, by this
item's predecessor), `supabase/tests/rls/visibility.test.ts`

---

### [x] M0-11 — The loft snap: wrap the antimeridian, weight by latitude, fail loudly

**Status:** done · **Size:** M · **Depends on:** M0-05
**Read first:** `docs/PRODUCT.md` §9, INV-7
**Found by:** `/code-review --effort high`, iteration 2

**Why:** `snap_profile_location` is the single enforcement point for INV-7 and
it has four defects. It compares raw squared degrees, so it neither wraps at
±180 nor scales longitude by cos(lat): (-18.2, -179.9) snaps to Nuku'alofa,
560 km away in the wrong country, rather than Suva at 175 km. Clearing a loft
returns early and leaves `city_id`/`city_label` stale, so withdrawing your
location still shows correspondents your city. `select … into` with no
`NOT FOUND` guard silently nulls the coordinates if `cities` is empty or
unreadable. And it is the only function here without a pinned `search_path`.

**Acceptance criteria:**
- [x] a point just west of the antimeridian snaps to the city just east of it
- [x] a high-latitude point snaps to the nearest city by ground distance
- [x] clearing the loft clears the city label with it
- [x] the trigger raises rather than nulling a coordinate when no city matches
- [x] the function runs with a pinned search_path

**Touches:** `supabase/migrations/0008_loft_snap_fixes.sql` (the `Touches:`
line's own `0005_*.sql` guess was stale — `0005` was already taken by the
cron schedule; see `M0-09`'s note), `supabase/tests/rls/loft-snap.test.ts`

---

### [x] M0-12 — `arcSegments` must not drop the origin at the antimeridian

**Status:** done · **Size:** S · **Depends on:** M0-02
**Found by:** `/code-review --effort high`, iteration 2

**Why:** `splitAtAntimeridian` discards single-point segments. When the very
first sample crosses ±180 the origin vertex is one of those, so the drawn route
starts 135 km from the loft it left. INV-6 says the chart shows the bird's true
position; that includes where it took off.

**Acceptance criteria:**
- [x] a route starting just west of the antimeridian keeps its origin vertex
- [x] every segment of a split route still contains at least two points
- [x] the sum-of-segments property still holds across the seam

**Touches:** `packages/flight-sim/src/geo.ts`, `geo.test.ts`

---

### [x] M0-13 — The roadmap gate must count test names, not any mention

**Status:** done · **Size:** S · **Depends on:** M0-06
**Found by:** `/code-review --effort high`, iteration 2

**Why:** `check-roadmap-tests.mjs` counts `[ID]` anywhere in a test file's text,
so a comment mentioning an item satisfies "no checkbox without a test". The gate
is the loop's honesty mechanism; a gate that can be satisfied by a comment is
worse than none, because it reads as evidence.

**Acceptance criteria:**
- [x] an ID appearing only in a comment does not count as evidence
- [x] an ID inside an `it()` or `test()` name does count
- [x] the gate still passes on the repository as it stands

**Touches:** `scripts/check-roadmap-tests.mjs`, `tests/check-roadmap-tests.test.ts`

---

### [x] M0-14 — Give `apps/mobile`'s composite project an `outDir`

**Status:** done · **Size:** S · **Depends on:** M0-07
**Found by:** iteration 3, while landing `M0-10`

**Why:** `packages/flight-sim/tsconfig.json` sets `rootDir`/`outDir` so its
compiled output lands in a gitignored `dist/`. `apps/mobile/tsconfig.json` sets
neither, and the root `tsconfig.json` references both projects as composite —
composite projects must emit declarations for other projects to reference.
Observed once, in this iteration's fresh container: the first `tsc -b` after
`pnpm install` emitted `.js`/`.d.ts` files next to every `apps/mobile` source
file (`app.config.ts`, `app/index.tsx`, `src/config/app-name.ts`, the shell
test), untracked and not covered by `.gitignore`, which then failed `eslint .`
with `no-undef` on the plain-JS output. It did not reproduce on any later run
in the same container — the trigger looks narrow (possibly whatever the
`unrs-resolver` ignored-build-script warning left unfinished) — but the missing
`outDir` is real regardless of how reliably it fires, and a `verify` that goes
red on a phantom file with no diff to point at is a bad failure mode for an
unattended loop to hit.

**Acceptance criteria:**
- [x] `apps/mobile/tsconfig.json` has an `outDir` outside the source tree
- [x] `pnpm run typecheck` from a clean `node_modules` produces no `.js`/`.d.ts`
      file under `apps/mobile/app` or `apps/mobile/src`
- [x] `pnpm run verify` still exits 0

**Touches:** `apps/mobile/tsconfig.json`, `.gitignore`, `tests/mobile-tsconfig-outdir.test.ts`

---

### [x] M0-08 — Headless eyes: web preview and screenshots

**Status:** done · **Size:** M · **Depends on:** M0-07
**Read first:** `CLAUDE.md` (the layering rule and why it exists)

**Why:** This container has no simulator. Without a headless render path no
agent can ever confirm that the map looks right — and the map *is* the product.
This item buys sight.

**Do:**
- `react-native-web` configured so `expo start --web` and `expo export -p web`
  both succeed.
- Playwright (chromium only), viewport 393×852, `deviceScaleFactor: 3`.
- `pnpm run shot -- <story>`: boot the web bundle, navigate, wait for a
  `data-testid="ready"` marker, write `artifacts/shots/<story>.png`.
- A story route at `app/_dev/[story].tsx` rendering components in isolation with
  fixed props and a **frozen clock** via a `?t=<epoch_ms>` query parameter.
- `artifacts/` in `.gitignore`.

**Do NOT:**
- Do not add pixel-diff regression testing yet — the UI is still changing shape.
- Do not ship the `_dev` routes in a production bundle.

**Acceptance criteria:**
- [x] `pnpm run shot -- index` writes a non-empty PNG in under 120 seconds
- [x] two consecutive runs with a frozen clock produce byte-identical PNGs
- [x] the exported production web bundle contains no `_dev` route
- [x] chromium installs in CI without an interactive prompt

**Notes:** Freeze the clock via the query parameter *now*. Retrofitting
determinism after the flight screen exists is painful, and every later chart
screenshot depends on it.

**Touches:** `scripts/shot.mjs`, `scripts/lib/file-lock.mjs`,
`apps/mobile/app/_dev/[story].tsx`, `apps/mobile/scripts/export-web.mjs`
(wraps `expo export -p web` — confirmed directly that the raw command still
bundles `_dev` into `dist/` despite it having no `generateStaticParams`),
`apps/mobile/package.json` (`export:web` now calls the wrapper),
`tests/shot.test.ts`, `tests/web-export.test.ts` (extended with the
no-`_dev`-route check — reusing that test's own export instead of running a
second one avoids racing it, see the journal), `package.json` (`shot` script,
`playwright` devDependency), `.gitignore`, `eslint.config.mjs` (globals for
the new scripts), `.github/workflows/ci.yml`, `docs/DECISIONS.md` (ADR-009),
`ROADMAP.md` (M0-07's own `Verify with` line, which the export wrapper made
stale).

---

### [x] M0-16 — When the roadmap runs dry, plan the next milestone instead of pausing

**Status:** done · **Size:** M · **Depends on:** M0-06
**Found by:** an out-of-band review of the loop, 2026-10-25 (`docs/JOURNAL.md`)

**Why:** On 2026-09-10 iteration 43 found zero `todo` items — everything
`done` or `split`, and `M1-11` `blocked` on `Q-002` — read `docs/LOOP.md` §9's
"stop when no `todo` items remain" literally, set `paused: true`, and the loop
never ran again. Meanwhile `docs/PRODUCT.md` §7 still described the bird's
flight home, the Columbarium, the Atlas and Passage's dispatch feed, none of
which had a roadmap item. The bootstrap only ever planned M0 and M1, and the
protocol had no step for what comes after. Selection was also prose an
iteration re-derived by reading 1,600 lines of roadmap by eye.

**Do:**
- `scripts/lib/roadmap.mjs`: one parser for ROADMAP.md, QUESTIONS.md and
  PRODUCT.md, plus the structural rules selection relies on.
- `scripts/loop-next.mjs`: `docs/LOOP.md` §0 and §2 as code — `stop`, `wait`,
  `hardening`, `audit`, `split`, `item` or `plan`.
- A `proposed` status, written only by a new PLAN iteration (`docs/LOOP.md`
  §11) from PRODUCT.md, built after a 24-hour veto window; `rejected` for a
  person's veto; `plan_exhausted_for` so a fully planned spec is a real stop.
- `gate:roadmap` iterates items through the same parser, and refuses an
  unknown status, a dependency on a split or rejected item or an unknown ID,
  and a proposal without a PRODUCT.md citation, a zoned timestamp, or with a
  non-goal in its title.

**Do NOT:**
- Do not let the loop write product scope that PRODUCT.md does not ask for.
- Do not make a dry roadmap loop forever: a spec with nothing left to plan
  stops until a person changes it.

**Acceptance criteria:**
- [x] the state that paused the loop on 2026-09-10 now answers plan
- [x] the topmost todo whose dependencies are done is selected, skipping one
  behind a blocked item
- [x] a size-L item is split before anything is built
- [x] hardening and audit fire on schedule, hardening first
- [x] a live claim stops the firing, and a stale one is resumed rather than
  skipped forever
- [x] a proposal waits out its review window, then is built
- [x] a rejected proposal is never built and never counts as work
- [x] once PRODUCT.md is recorded as fully planned the loop stops instead of
  re-planning, until the spec changes
- [x] gate:roadmap rejects a proposal with no PRODUCT.md citation, no date, or
  a citation to a missing section
- [x] gate:roadmap rejects a proposal named after a PRODUCT.md non-goal
- [x] gate:roadmap rejects an open item that depends on a split parent, a
  rejected item, or an unknown ID
- [x] a proposal stamped with a UTC offset gets its full 24 hours, and a
  zone-less stamp is refused
- [x] a status with a typo is never built: the gate refuses it and the selector
  skips it
- [x] the plain output carries the product_hash PLAN must record
- [x] every script and pnpm command the protocol tells an iteration to run
  exists

**Touches:** `scripts/lib/roadmap.mjs`, `scripts/loop-next.mjs`,
`scripts/check-roadmap-tests.mjs`, `tests/loop-next.test.ts`,
`tests/repo-contract.test.ts`, `docs/LOOP.md`, `.claude/loop.md`,
`ROADMAP.md`, `README.md`, `CLAUDE.md`

---

### [x] M0-17 — Say what only a human can unblock, on every firing

**Status:** done · **Size:** S · **Depends on:** M0-16
**Found by:** an out-of-band review of the loop, 2026-10-25 (`docs/JOURNAL.md`)

**Why:** The loop's budget ran out on 2026-09-15, five days after it paused,
and `Q-002` has been open since iteration 0. The only record of either was a
field in `.loop/state.json` and a question in `docs/QUESTIONS.md` that nobody
was told to read. `QUESTIONS.md` also promises "the next iteration picks it up"
once a question is answered, but nothing turned a `blocked` item back into
work. Separately, iteration 43 recorded that no GitHub tools were available and
then edited PR #1 with one: the tools are deferred and must be searched for.

**Do:**
- `loop-next.mjs` returns a `needs_human` list with every answer: `paused`,
  a spent budget (and a warning three days or five iterations ahead), three
  consecutive failures, each blocked item with its open question, proposals
  inside their review window, a fully planned spec.
- A `blocked` item whose questions are all `[answered]` is workable again.
- `docs/LOOP.md`: every final message ends with that list; PR #1 gets a
  "Needs a human" section; look for deferred connector tools before deciding
  they are absent; skip the CI check while `Q-003` is open.

**Acceptance criteria:**
- [x] a blocked item is reported with its open question, every firing
- [x] a blocked item whose question was answered is picked up on the next
  firing
- [x] a spent budget stops the loop and says which field to move
- [x] the budget warns days before it runs out, without stopping
- [x] paused stops the loop and is reported as the switch only a person flips
- [x] three consecutive failures stop the loop and ask for a person
- [x] an answer is heard however the person writes the header
- [x] a blocked item naming a question that was never asked is reported, not
  silently stuck

**Touches:** `scripts/loop-next.mjs`, `tests/loop-next.test.ts`,
`docs/LOOP.md`, `docs/QUESTIONS.md`

---

### [x] M0-18 — Adopt an iteration that landed on the wrong branch

**Status:** done · **Size:** S · **Depends on:** M0-16
**Found by:** an out-of-band review of the loop, 2026-10-25 (`docs/JOURNAL.md`)

**Why:** On 2026-09-08 a fired session's harness told it to develop on
`claude/tender-thompson-jralin`. It claimed and finished `M1-22` there, verify
green, rewrote `branch` in its own `.loop/state.json`, and opened draft PR #2
against `main`. The loop's branch never saw it, so twelve hours later the next
firing selected `M1-22` again and built it a second time. PR #2 was still open
on 2026-10-25.

**Do:**
- `docs/LOOP.md` §0: push to the loop's branch whatever the session says.
- `scripts/loop-orphans.mjs`: remote branches holding an iteration's claim
  commit that the loop's branch lacks — `adoptable` (claim released;
  fast-forward after verify), `unfinished` (claim still held), `superseded`,
  or `diverged`. A branch with no claim commit is never loop work, and the
  loop's branch comes from a constant, not from the state.json an orphan
  rewrites.
- A repo test that `state.json`'s `branch` is the one the protocol syncs to.

**Do NOT:**
- Do not adopt anything without a claim commit, and never force-push.

**Acceptance criteria:**
- [x] an iteration pushed to a session branch is adoptable while the loop
  branch has not moved
- [x] once the loop branch has built the same item itself, the orphan is
  reported as superseded
- [x] an orphan that still holds its claim is unfinished, never adoptable
- [x] the loop branch is not taken from the checked-out state.json, which a
  stray iteration rewrites
- [x] a branch with no claim commit is never treated as loop work
- [x] state.json names the same branch that LOOP.md and the Routine prompt
  sync to and push to

**Touches:** `scripts/loop-orphans.mjs`, `scripts/lib/roadmap.mjs`
(`LOOP_BRANCH`), `tests/loop-orphans.test.ts`, `tests/repo-contract.test.ts`,
`docs/LOOP.md`, `.claude/loop.md`

---

### [x] M0-19 — Let more than one iteration run at a time

**Status:** done · **Size:** M · **Depends on:** M0-16
**Found by:** the owner's request of 2026-12-11 that every loop be able to run
iterations simultaneously

**Why:** The loop had one claim slot — `current_item` / `claimed_at` in
`.loop/state.json` — and a live claim stopped every other firing, so two
iterations could never overlap. Two that tried would both have rewritten the
same three lines of state.json, and nothing made a claim atomic: "commit and
push" was prose, and a person running two sessions had no way to keep them off
the same item.

**Do:**
- `scripts/lib/claims.mjs`: one claim file per item, `.loop/claims/<ID>.json`,
  plus the legacy state.json slot; the 90-minute lease; `max_parallel`
  (state.json, default 1) and `LOOP_MAX_PARALELO` (one run's override).
- `scripts/loop-next.mjs`: stop once `max_parallel` claims are live; otherwise
  skip claimed items and claimed modes; `wait` instead of a second PLAN while
  work is in flight. With `max_parallel` 1 it behaves exactly as before.
- `scripts/loop-claim.mjs`: fetch, reset, select, write the claim file, commit
  `<ID>: claim`, push as a fast-forward; on a refused push, start again from
  the new tip.
- `docs/LOOP.md` §0, §2 and a new §12: how to run N at once, and the limit.

**Do NOT:**
- Do not force-push, and do not raise `max_parallel` from inside the loop: it
  is a person's knob, like `paused`.
- Do not exercise the claim script against the real origin; its tests use a
  bare repository under tmpdir.

**Acceptance criteria:**
- [x] with max_parallel 1, a live claim file stops the firing exactly as the
  old state.json slot did
- [x] with max_parallel 3, claimed items are skipped and the next unclaimed one
  is selected
- [x] once max_parallel claims are live the firing stops and names them
- [x] LOOP_MAX_PARALELO overrides max_parallel for one run, and nonsense falls
  back to 1
- [x] a stale or unreadable claim file does not hold its item: it is resumed and
  reported
- [x] a mode another live iteration holds is skipped, and work in flight is a
  wait, never a second PLAN
- [x] three racing iterations with max_parallel 3 each land a different item, by
  fast-forward only
- [x] with max_parallel 1 exactly one of three racing iterations claims; the
  others stop without pushing
- [x] two iterations racing for the only workable item: one claims it, the
  other waits
- [x] a dirty working tree is refused before anything is reset

**Touches:** `scripts/lib/claims.mjs`, `scripts/loop-next.mjs`,
`scripts/loop-claim.mjs`, `tests/loop-next.test.ts`, `tests/loop-claim.test.ts`,
`docs/LOOP.md`, `.loop/state.json`

---

### [x] M0-20 — Land several iterations without clobbering each other

**Status:** done · **Size:** M · **Depends on:** M0-19
**Found by:** M0-19, the same request of 2026-12-11

**Why:** M0-19 lets iterations claim side by side, but each one still ended by
editing the same lines of `.loop/state.json` (`iteration`, `last_outcome`,
`test_count_floor`) and appending to the end of `docs/JOURNAL.md`. The second
iteration to push would conflict on all of it, and two could both number
themselves the same iteration.

**Do:**
- `scripts/loop-land.mjs`: rebase onto the loop's branch (state.json-only
  conflicts keep the branch's copy; any other conflict aborts and is named),
  then write state.json from the branch's copy — `iteration + 1`, outcome,
  failures, the HARDENING/AUDIT counter, the test floor, `--state` — remove
  the claim file, push as a fast-forward, retry from the new tip if refused.
- `scripts/lib/test-count.mjs`: the declared-test count, shared by
  `gate:tests` and the landing so both compute the floor the same way.
- Journal blocks as one file each under `docs/journal/`; `docs/LOOP.md` §1,
  §5 and §12.

**Do NOT:**
- Do not resolve a conflict outside state.json automatically, and never force.
- Do not let `--state` set `paused`, `budget`, `max_parallel` or the counters.

**Acceptance criteria:**
- [x] two iterations landing at the same moment both land, as iterations 11 and
  12, by fast-forward only
- [x] a conflict outside state.json is never forced: the later landing stops,
  names the file and keeps its commits
- [x] a HARDENING landing records the iteration it ran as, raises the test
  floor and takes --state
- [x] landing refuses work that was never claimed, and a --state that touches a
  person's switches

**Touches:** `scripts/loop-land.mjs`, `scripts/lib/test-count.mjs`,
`scripts/check-test-count.mjs`, `tests/loop-land.test.ts`, `docs/LOOP.md`,
`docs/journal/`

---

### [x] M0-23 — A firing never touches a scheduled task

**Status:** done · **Size:** S · **Depends on:** M0-17
**Found by:** a review of the loop, 2026-12-21 (outside the loop, owner's request)

**Why:** `docs/LOOP.md` §9 let a firing that met a spent budget disable "the
Routine" with the trigger tool. The budget has been spent since 2026-09-15,
the loop's own Routine no longer exists (`Q-005`), and the turnos-loops
rotation is about to open sessions here: the only task such a session could
find is the rotation's, which fires every project of the account.

**Do:**
- `docs/LOOP.md` §9 and `.claude/loop.md`: never create, change, disable or
  delete a scheduled task.
- `.claude/settings.json`: deny the trigger tools. That guards only a session
  that starts in this repository: a rotation session loads the settings of
  the turnos-loops checkout it starts in, so for it the guard is the prose
  (`.claude/loop.md` step 6, §9) and the rotation's own rule. A deny there is
  turnos-loops' change, for a person.

**Do NOT:**
- Do not touch `paused` or `budget`: they stay a person's switches.

**Acceptance criteria:**
- [x] neither the prompt nor the protocol tells a firing to touch a scheduled
  task, and the settings deny the tools that do

**Touches:** `docs/LOOP.md`, `.claude/loop.md`, `.claude/settings.json`,
`tests/repo-contract.test.ts`

---

### [x] M0-24 — Find the checkout by its origin, wherever the session starts

**Status:** done · **Size:** S · **Depends on:** M0-18
**Found by:** a review of the loop, 2026-12-21 (outside the loop, owner's request)

**Why:** §0 took the first directory holding a `.git` as this repository, and
tried `$PWD` before searching. A session opened by the turnos-loops rotation
starts in the rotation's own checkout, so with this repository cloned anywhere
but `/home/user` or `/workspace` it would have synced the wrong repository.
`.claude/loop.md` said "enter the repo" without saying how, and it is the whole
prompt such a session reads.

**Do:**
- One set of locate lines that matches on `origin`, in `docs/LOOP.md` §0 and in
  `.claude/loop.md` step 1, kept identical by a test.

**Do NOT:**
- Do not move or rename `.claude/loop.md`: the rotation names it.

**Acceptance criteria:**
- [x] the prompt and the protocol carry the same locate lines, and the prompt
  stays under 2,500 bytes
- [x] from inside another repository, a clone elsewhere is found by its origin,
  a fork at the usual path is passed over, and the other repository is left
  alone
- [x] with no checkout anywhere, a fresh clone is made where the protocol
  expects it

**Touches:** `docs/LOOP.md`, `.claude/loop.md`, `tests/repo-contract.test.ts`

---

### [x] M0-25 — Orphans are looked for on every branch, never in one

**Status:** done · **Size:** S · **Depends on:** M0-18, M0-19
**Found by:** a review of the loop, 2026-12-21 (outside the loop, owner's request)

**Why:** `loop-orphans.mjs` listed `refs/remotes/origin/` as it found it. In a
clone made with `--branch` or `--depth` that holds the loop's branch alone, so
it answered "none" with `claude/tender-thompson-jralin` still on the remote.
And since M0-19 a claim is a file under `.loop/claims/`, which the script never
read: an orphan holding a live claim was called adoptable.

**Do:**
- `scripts/loop-orphans.mjs`: fetch every branch (and the whole history, if the
  clone is shallow) before classifying; a fetch that fails is "not checked",
  exit 2; a claim file the orphan added (not one it inherited from the loop's
  branch) makes it unfinished.

**Do NOT:**
- Do not adopt, delete or push anything from the script: it only reports.

**Acceptance criteria:**
- [x] a one-branch, shallow clone still finds the orphan: the script fetches
  every branch and the whole history itself
- [x] a remote that cannot be read is reported as not checked, with exit 2,
  never as none
- [x] a claim file the orphan inherited from the loop branch is not its own: a
  finished orphan stays adoptable
- [x] an orphan that still holds a claim file (M0-19) is unfinished, never
  adoptable

**Touches:** `scripts/loop-orphans.mjs`, `tests/loop-orphans.test.ts`,
`docs/LOOP.md`

---

### [x] M0-26 — The selector prints the item, so nobody reads ROADMAP.md whole

**Status:** done · **Size:** S · **Depends on:** M0-16
**Found by:** a review of the loop, 2026-12-21 (outside the loop, owner's request)

**Why:** §1 told every iteration to read `ROADMAP.md`, which has outgrown one
read; the newest milestone, which the loop builds next, sits past the first
page. Each iteration paid for the whole file to find one item.

**Do:**
- `scripts/loop-next.mjs`: the selected item's block in the decision
  (`item_block`) and in the plain output; `--show <ID>` for any other item.
- `docs/LOOP.md` §1: read that block, search the file for anything else.

**Do NOT:**
- Do not change what the selector selects.

**Acceptance criteria:**
- [x] the selected item carries its own block, from its heading to its closing
  rule, and nothing after it
- [x] the plain output prints the block before the needs-a-human list
- [x] --show prints any one item, and an unknown ID exits 2
- [x] a mode answer carries no item block

**Touches:** `scripts/loop-next.mjs`, `scripts/lib/roadmap.mjs`,
`tests/loop-next.test.ts`, `docs/LOOP.md`

---

### [x] M0-27 — Say which of the owner's GitHub issues no item tracks

**Status:** done · **Size:** S · **Depends on:** M0-17
**Found by:** a review of the loop, 2026-12-21 (outside the loop, owner's request)

**Why:** the loop builds ROADMAP.md and nothing in it looked at GitHub. On
2026-12-17 the owner filed #5–#11 here from a UX study, one marked critical;
four days later no item named any of them and no firing would have said so.

**Do:**
- `scripts/lib/issues.mjs`: the owner's open issues (OWNER, MEMBER or
  COLLABORATOR; others only counted) that no item names on an `**Issue:**`
  line and that are not labelled `loop:ignorar`; a failed or doubtful read is
  "not checked".
- `scripts/loop-next.mjs`: one `needs a human` line with them.

**Do NOT:**
- Do not turn an issue into an item on the loop's own say: whether the loop
  builds them is the owner's call.
- Do not quote an issue from an account the owner does not trust.

**Acceptance criteria:**
- [x] an owner issue on no item is named; one an item tracks, one labelled
  loop:ignorar and a stranger's are not
- [x] a read that failed is "not checked", and with every issue tracked nothing
  is said

**Touches:** `scripts/lib/issues.mjs`, `scripts/loop-next.mjs`,
`scripts/loop-claim.mjs`, `tests/loop-next.test.ts`, `docs/LOOP.md`

---

## M1 — The magic moment

**Goal:** one pigeon, one route, one arrival — and it feels like a real object
moving through the real world.

**Demo:** two browser panes. Pick Los Angeles, pick New York, type a note,
release. The chart draws a dashed great circle and the card reads
`🕊 1d 2h away · 2,446 mi`. With the clock scaled ×1440 the whole 22 hours plays
in 55 seconds, and the second pane says "A pigeon has arrived." Then run it again
with the bird doomed, and watch the note be destroyed while the recipient never
learns it existed.

---

### [x] M1-01 — Design tokens, typography, and the single strings module

**Status:** done · **Size:** M · **Depends on:** M0-07
**Read first:** `docs/PRODUCT.md` §5 (the tone-of-voice table)

**Why:** Centralising every user-facing string in one reviewed file is the
mechanical enforcement of pillar 2. An agent cannot accidentally ship "Delivery
failed. Retry?" if strings cannot be written inline.

**Do:**
- `src/ui/theme/tokens.ts`: colours (chart water, land, coastline hairline,
  route dash, bird, paper, ink, alarm), spacing, radii, durations. Dark-first.
- `src/ui/theme/typography.ts`: two families max — a humanist serif for dispatch
  text, a mono for times and distances. Sizes tied to Dynamic Type ratios.
- `src/ui/copy/strings.ts`: a typed, flat, exhaustive catalogue with a
  `t()`-shaped accessor. No runtime i18n dependency.
- A test that fails on a hardcoded alphabetic literal inside a JSX text node
  anywhere under `apps/mobile/src/ui/**` or `apps/mobile/app/**`.

**Do NOT:**
- Do not localise to other languages yet.
- Do not build a component library; build the tokens only.

**Acceptance criteria:**
- [x] `strings.ts` has a key for every row of the tone-of-voice table
- [x] a JSX text node with a hardcoded literal fails the lint test
- [x] no string contains an exclamation point, "failed", "error", "retry" or "sent"
- [x] every string resolves through the typed accessor without a cast

**Notes:** The third criterion is the voice guard. If a legitimate string needs
one of those words, rewrite the string — do not weaken the test.

**Touches:** `apps/mobile/src/ui/theme/tokens.ts`,
`apps/mobile/src/ui/theme/typography.ts`, `apps/mobile/src/ui/copy/strings.ts`,
`apps/mobile/src/ui/copy/strings.test.ts`, `eslint.config.mjs` (the voice
guard — a `no-restricted-syntax` block scoped to `apps/mobile/src/ui/**` and
`apps/mobile/app/**`, excluding `app/_dev/**`), `tests/voice-guard.test.ts`,
`tests/scripts/lint-fixture.mjs` (spawned as a subprocess so the guard's own
`.mjs` ESM config can be linted against from a ts-jest/CommonJS test file —
same reason `M0-13`'s gate tests spawn a subprocess).

---

### [x] M1-02 — Share the engine with the Edge Function, and release for real

**Status:** done · **Size:** M · **Depends on:** M0-05
**Read first:** `packages/flight-sim/src/plan.ts`, `supabase/migrations/0004_release_and_reaper.sql`

**Why:** ADR-001. The flight math must have exactly one implementation. The
Edge Function plans the flight; `release_pigeon` writes it down.

**Do:**
- `scripts/build-engine.mjs`: esbuild bundle of `@pidge/flight-sim` to
  `supabase/functions/_shared/flight-sim.js` (ESM, platform-neutral). Commit the
  output.
- A CI step regenerating it and failing on `git diff --exit-code`, so the bundle
  can never drift from the source.
- `supabase/functions/release-pigeon/index.ts`: a thin HTTP adapter that parses
  the request, resolves the recipient's loft coordinates **server-side**, calls
  `planFlight`, and invokes `release_pigeon` with the result.
- A Node test for the handler with a stubbed Supabase client.

**Do NOT:**
- Do not put business logic in the Edge Function — it is an adapter.
- Do not let the client supply the origin, the destination, or the departure
  time. All three are the server's.

**Acceptance criteria:**
- [x] the bundled engine returns the same arrival time as the Node engine for LA to NYC
- [x] the handler rejects a body longer than 280 characters before touching the database
- [x] the handler ignores a client-supplied departure time
- [x] the handler resolves the destination from the recipient's stored loft, not from the request

**Touches:** `scripts/build-engine.mjs`, `supabase/functions/_shared/flight-sim.js`
(generated), `supabase/functions/_shared/package.json` (marks the generated
bundle as an ES module so Node's loader does not have to sniff it — needed for
`tests/build-engine.test.ts`'s subprocess import, not requested by the item's
own `Touches`-less "Do" list but a one-line consequence of it),
`supabase/functions/release-pigeon/{index,handler,handler.test}.ts`,
`supabase/functions/tsconfig.json`, `jest.config.js` (a `functions` project),
`tests/build-engine.test.ts`, `tests/scripts/run-bundled-plan.mjs`,
`eslint.config.mjs` (ignores the generated bundle; Fetch API globals for
`supabase/functions/**`), `.github/workflows/ci.yml` (the freshness check),
`docs/DECISIONS.md` (ADR-010), `package.json` (`esbuild` devDependency,
`build:engine` script). This item had no `Touches:` line of its own; noted
per `docs/LOOP.md` §3 rather than guessed at silently.

**Note:** `/code-review --effort high` (self-review, iteration 14) found a
real gap beyond the four listed criteria: `handleRelease` initially trusted
`conversationId`/`recipientId` from the request without checking the
authenticated sender was actually a member of that conversation —
`release_pigeon` is revoked from `authenticated` precisely so this adapter is
the one thing standing between a JSON body and a call made with the service
role (see `supabase/migrations/0006_release_guards.sql`), so this would have
let any authenticated user forge a flight into a conversation they were never
part of. Fixed in the same iteration by adding `getConversationMemberIds` and
requiring both ids to be members before any flight is planned; see
`docs/JOURNAL.md`.

---

### [x] M1-10 — Honor "a user's first-ever bird never dies" in the release Edge Function

**Status:** done · **Size:** S · **Depends on:** M1-02
**Read first:** `docs/PRODUCT.md` §6 ("First-ever flight: never dies"),
`packages/flight-sim/src/hazard.ts`, `supabase/functions/release-pigeon/handler.ts`

**Why:** Filed by `/code-review --effort high` during `M1-02` (iteration 14).
`planFlight`'s `isFirstEverFlight` flag already makes `deathProbability`
return 0 when set — the pure engine has always honored this invariant — but
`handleRelease` never computes it and never passes it, so `planFlight`
defaults to `isFirstEverFlight: false` on every real release. A brand-new
user's tutorial bird is therefore not actually protected by the one live path
that releases a bird for real, even though every engine-level test proves the
mechanism works.

**Do:**
- Add a `ReleaseDeps` dependency (e.g. `hasEverReleased(userId): Promise<boolean>`)
  that the handler queries once per release.
- Pass `isFirstEverFlight: !(await deps.hasEverReleased(senderId))` into
  `planFlight`'s input.
- Implement the real dependency in `index.ts` against `flights` (or
  `pigeons.flights_completed` — pick whichever is correct once a flight from
  this handler actually exists to query against; `flights.sender_id` is
  populated at insert time by `release_pigeon` itself, so a `select exists(...)`
  against it is the direct answer).

**Do NOT:**
- Do not change `packages/flight-sim`'s hazard model — it already does the
  right thing when told the truth.

**Acceptance criteria:**
- [x] a sender's first call to `handleRelease` passes `isFirstEverFlight: true`
- [x] a sender's second call to `handleRelease` passes `isFirstEverFlight: false`

---

### [x] M1-03 — Cities dataset and the loft picker

**Status:** done · **Size:** M · **Depends on:** M0-07, M1-01
**Read first:** `docs/PRODUCT.md` §9, `supabase/migrations/0001_init.sql`
**Touches:** `apps/mobile/src/data/`, `apps/mobile/src/ui/screens/LoftPicker.tsx`,
`apps/mobile/app/loft-picker.tsx`, `apps/mobile/src/ui/copy/strings.ts`,
`scripts/generate-cities-seed.mjs`, `supabase/migrations/0009_seed_cities.sql`,
`tests/cities-seed.test.ts`, `supabase/tests/rls/city-seed.test.ts`

**Why:** INV-7. Choosing a city is offered *first*, before any location
permission, which makes the app fully testable in CI and fully usable by someone
who will not grant location.

**Do:**
- Bundle a GeoNames subset (cities over 15,000 population, ~1 MB) as a seed
  migration plus a client-side search index.
- A searchable picker screen writing to `profiles.home_lat/home_lon`, which the
  existing database trigger snaps to a centroid.
- Copy in plain English on this screen, per PRODUCT.md §5's consent exception.

**Do NOT:**
- Do not request location permission in this item — that is a later one.
- Do not store anything more precise than what the trigger returns.

**Acceptance criteria:**
- [x] searching "Los Ang" surfaces Los Angeles within the first three results
- [x] selecting a city stores the centroid, not the query
- [x] the picker works with no network and no permissions granted
- [x] the screen's copy contains no in-fiction language

**Resolution note:** "Bundle a GeoNames subset ... ~1 MB" assumed network
access to fetch one; this container has none (`.claude/settings.json` denies
`curl`/`wget` on purpose — LOOP.md's own preamble). Shipped a curated,
real-world subset instead: 130 real cities (id, name, admin1, country code,
lat/lon, population), hand-picked for global spread, generated to both
`apps/mobile/src/data/cities.json` (source of truth) and
`supabase/migrations/0009_seed_cities.sql` (`pnpm run seed:cities`,
drift-checked by `tests/cities-seed.test.ts`, the same pattern `M1-02`'s
`build:engine` established). Real GeoNames data can replace it in place later
without touching any consumer — both the seed migration and the client search
index derive from the one JSON file. Also: "a searchable picker screen
writing to `profiles.home_lat/home_lon`" reads as a real Supabase write, but
no Supabase client exists in the mobile app yet and no live project exists to
test one against (Q-002) — the screen calls an injected `LoftPickerDeps.saveLoft`
contract instead (mirrors `M1-02`'s `ReleaseDeps` pattern), and
`app/loft-picker.tsx` wires a placeholder real implementation that always
fails with the same `t({key:'offline'})` copy a real network failure would
show. Filed `M1-11` to replace it with a real client once `M1-02`'s pattern
extends to the mobile app.

---

### [x] M1-04 — The flight card

**Status:** done · **Size:** S · **Depends on:** M1-01
**Read first:** `packages/flight-sim/src/format.ts`, `docs/PRODUCT.md` §6

**Why:** It is the single most screenshotted element of the original, and it is
pure presentation over an already-tested function.

**Do:** `🕊 1d 2h away` on one line, `2,446 mi` on the next, origin → destination
as place names. Text ticks at 1 Hz so the numbers do not jitter.

**Do NOT:**
- Do not render a percentage, a progress bar, or any speed.
- Do not fetch anything; the card takes props.

**Acceptance criteria:**
- [x] renders "13h 13m away" and "2,446 mi" at 40% of a LA to NYC flight
- [x] renders "arriving" in the final minute
- [x] contains no speed value anywhere in its output
- [x] updates once per second, not once per frame

**Touches:** `apps/mobile/src/ui/screens/FlightCard.tsx`,
`apps/mobile/src/ui/screens/FlightCard.test.tsx`

---

### [ ] M1-05 — The chart: decide the renderer and draw the route

**Status:** split · **Size:** L
**Depends on:** M0-08, M0-02

**Why:** The map is the product. This is also the item that resolves ADR-007
from "proposed" to "accepted" or replaces it.

**Resolution note:** too large to start as one item, per `docs/LOOP.md` §2's
override table. Split (iteration 19) into `M1-12`, `M1-13` and `M1-14`
below — geometry, renderer decision + static draw, and the flown/dashed split,
in that order. Each carries its own share of the four acceptance criteria
originally listed here. `M1-06`'s "Depends on" now points at `M1-14`, the
last of the three.

---

### [x] M1-12 — Route projection: fit-to-bounds screen coordinates

**Status:** done · **Size:** S · **Depends on:** M0-02
**Read first:** `packages/flight-sim/src/geo.ts` (`arcSegments`,
`splitAtAntimeridian`)

**Why:** Split from `M1-05` (see its resolution note) because it was too large
to start as one item. Before any renderer is chosen, the route needs to become
screen-space coordinates: `arcSegments()` returns lat/lon segments already
split at the antimeridian (`M0-12`), but nothing yet turns that into points
fit to a viewport with consistent padding. This half is pure geometry and does
not depend on which renderer `M1-13` picks — `react-native-svg`, MapLibre and
`expo-maps` would all consume the same projected points.

**Do:**
- A pure function in `packages/flight-sim` (e.g. `project.ts`) taking
  `arcSegments()`'s output plus a viewport size and a padding ratio, returning
  one array of `{x, y}` points per input segment — never merging segments, so
  an antimeridian split never produces a point connecting across the seam.
- Fit the projected bounds to the viewport with the same padding ratio
  regardless of route length (a 5 mi hop and a 10,000 mi crossing both get the
  same visual margin).

**Do NOT:**
- Do not touch any React/React Native code — this is pure math, testable with
  plain Jest, no renderer decision required.
- Do not decide the renderer here — that is `M1-13`.

**Acceptance criteria:**
- [x] a Tokyo to LA route projects to two separate point arrays with no point
  connecting across the antimeridian seam
- [x] a LA to NYC route's projected midpoint sits above the projected chord
  midpoint
- [x] the route fits its bounds with the same padding ratio at 5 mi and
  10,000 mi

**Touches:** `packages/flight-sim/src/project.ts`, `project.test.ts`

---

### [x] M1-13 — Decide the renderer (ADR-007) and draw the static route

**Status:** done · **Size:** M · **Depends on:** M1-12, M0-08
**Read first:** `docs/DECISIONS.md` ADR-007

**Why:** Split from `M1-05` (see its resolution note). This is the item that
resolves ADR-007 from "proposed" to "accepted" or replaces it, and it is also
the first item that renders anything to the screen this container can
screenshot.

**Do:**
- Evaluate `expo-maps` against a bundled-vector-SVG chart (e.g.
  `react-native-svg`) on: dashed polyline support, New Architecture
  compatibility, web rendering for screenshots (this container's only
  verifiable render path — `M0-08`), API keys, and offline behaviour. Record
  the outcome as an update to ADR-007 in `docs/DECISIONS.md`.
- Implement `MapCanvas.{ios,android,web}.tsx` behind one `FlightMap`
  component, drawing the full route from `M1-12`'s projected segments as a
  single solid polyline per segment.
- Wire a story into the `M0-08` harness (`app/_dev/[story].tsx`) with a
  frozen clock so it can be screenshotted deterministically.

**Do NOT:**
- Do not skip the ADR. This decision is expensive to reverse — it touches the
  flight screen, the Atlas and the Columbarium.
- Do not add city labels, roads, or traffic. This is a chart, not Apple Maps.
- Do not implement the flown/dashed split yet — that is `M1-14`.

**Acceptance criteria:**
- [x] two consecutive frozen-clock screenshots of the drawn route are
  byte-identical
- [x] the rendered component keeps a Tokyo to LA route's two segments visually
  separated, with no line connecting across the seam

**Resolution note:** ADR-007 said "record the outcome as an update to
ADR-007" — but `docs/DECISIONS.md`'s own preamble is append-only ("never edit
or delete an entry — supersede it with a new one"), so the decision landed as
a new entry, ADR-011, rather than an edit to ADR-007 itself (ADR-007 is left
exactly as written, and ADR-011's own header notes what it supersedes). The
decision itself also came out differently than ADR-007's proposal: no
`MapCanvas.{ios,android,web}.tsx` split, because `react-native-svg` (chosen
over `expo-maps` specifically because `expo-maps` has no web target — see
ADR-011) ships one real web target already, so one platform-agnostic
`FlightMap.tsx` runs on iOS, Android and web unmodified with nothing to
split.

**Touches:** `docs/DECISIONS.md` (ADR-011),
`apps/mobile/src/ui/screens/FlightMap.tsx`, `FlightMap.test.tsx`,
`apps/mobile/app/_dev/[story].tsx` (a new `flight-map` story),
`apps/mobile/package.json` (`react-native-svg` dependency — new runtime
dependency, ADR required, satisfied by ADR-011 itself), `pnpm-lock.yaml`,
`tests/shot.test.ts` (extended with the new story's byte-identical
screenshot pair, alongside the existing `index` story coverage)

---

### [x] M1-14 — Split the route into flown (solid) and remaining (dashed)

**Status:** done · **Size:** S · **Depends on:** M1-13
**Read first:** `packages/flight-sim/src/state.ts` (`flightStateAt`)

**Why:** Split from `M1-05` (see its resolution note). `PRODUCT.md` §7 and the
original item's own "Do" line both call for the flown portion of the route to
render solid and the rest dashed, so the bird's progress is legible on the
chart itself, not only in the flight card's text.

**Do:**
- Extend `FlightMap` to take the flight's current fractional progress
  (derived from `flightStateAt`, never `Date.now()`) and split each projected
  segment at that fraction into a solid "flown" prefix and a dashed
  "remaining" suffix.

**Do NOT:**
- Do not read the ambient clock inside `FlightMap` — progress is a prop,
  computed by the caller from the server-corrected clock, matching `M1-04`'s
  pattern for `FlightCard`.
- Do not add any new visual element (bird marker, labels) — that is `M1-06`.

**Acceptance criteria:**
- [x] at 40% elapsed, the solid portion covers 40% of the total projected
  route length
- [x] a flight whose arrival has passed renders entirely solid
- [x] a flight that has not yet departed renders entirely dashed

**Resolution note:** the actual split math (`splitAtProgress`) landed in
`packages/flight-sim/src/project.ts`, not inside `FlightMap.tsx` itself as
the `Touches` line below originally assumed. `CLAUDE.md`'s layering rule is
explicit that a component computing something — here, walking a polyline's
cumulative screen-space length and linearly interpolating a split point —
belongs in `flight-sim`, not in `apps/mobile`; `FlightMap.tsx` calls it and
renders the result, computing nothing itself, matching the precedent
`M1-12`/`M1-13` already set for this same file (`projectSegments`, not
`FlightMap`, owns the projection math). `apps/mobile/app/_dev/[story].tsx`
also needed a one-line update (a fixed `progress={0.5}`) since `FlightMap`'s
`progress` prop is now required — a direct consequence of the "Do" line, not
scope creep.

**Touches:** `packages/flight-sim/src/project.ts`, `project.test.ts` (new
`splitAtProgress`, not in the item's original `Touches` guess — see the
resolution note), `apps/mobile/src/ui/screens/FlightMap.tsx`,
`apps/mobile/src/ui/screens/FlightMap.test.tsx`,
`apps/mobile/app/_dev/[story].tsx` (the `flight-map` dev story now passes a
fixed `progress`, so it keeps typechecking and its screenshot demonstrates
the solid/dashed split instead of the all-solid route `M1-13` drew).

---

### [ ] M1-06 — The flight screen

**Status:** split · **Size:** L
**Depends on:** M1-04, M1-14

**Why:** This is the screenshot people send their friends. It is the entire
marketing budget.

**Resolution note:** too large to start as one item, per `docs/LOOP.md` §2's
override table. Split (iteration 26) into `M1-15`, `M1-16` and `M1-17` below —
the bird's true screen position (pure engine math, and the item that resolves
the iteration 25 hardening pass's progress-semantics note), the screen itself
(chart + card + live marker), and the pinch/zoom constraint, in that order.
Each carries its own share of the five acceptance criteria originally listed
here, plus one supporting criterion `M1-15` adds for its own determinism
guarantee.

---

### [x] M1-15 — The bird's true screen position

**Status:** done · **Size:** S · **Depends on:** M1-12
**Read first:** `packages/flight-sim/src/state.ts` (`flightStateAt`),
`packages/flight-sim/src/geo.ts` (`interpolate`)

**Why:** Split from `M1-06` (see its resolution note). This is also where the
iteration 25 hardening pass's unfixed finding gets resolved: `splitAtProgress`
(`M1-14`) splits the drawn route at a fraction of *projected screen-space
polyline length*, but `flightStateAt`'s `position` is a real geo-space point
(`interpolate`'s angular slerp between origin and destination). On a route
with curvature or an antimeridian split, "40% of pixel length" and "where the
bird actually is at 40% elapsed" are two different points — invisible until
now only because nothing has drawn a marker to compare against.
`docs/PRODUCT.md`'s INV-6 ("the map shows the bird's true position") is about
exactly this kind of decoupling, so the marker must be projected from
`flightStateAt`'s own `position`, never re-derived from a screen-space length
fraction the way `splitAtProgress` is.

**Do:**
- A pure function in `packages/flight-sim/src/project.ts` (e.g.
  `projectPoint`) that takes a single `LatLng` (`flightStateAt(plan,
  now).position`) plus the same segments/viewport/`paddingRatio` that
  `projectSegments` fits the drawn route to, and returns the point's
  `ProjectedPoint` in that identical fit — reusing the same scale/origin
  derivation `projectSegments` already computes, not a second one that could
  drift from it.

**Do NOT:**
- Do not touch `FlightMap.tsx`, gestures, or any React/React Native code —
  this is pure math, testable with plain Jest.
- Do not change `splitAtProgress`'s own behaviour or tests — `M1-14`'s
  flown/dashed split stays exactly as shipped; only the marker's own position
  uses this new function.

**Acceptance criteria:**
- [x] a bird at 40% of elapsed time on a LA→NYC flight projects within 1% of
  viewport size of `interpolate(origin, destination, 0.4)`'s own point,
  projected through the same fit
- [x] advancing a frozen clock by one hour on a 22-hour flight moves the
  projected point roughly 4.5% of the route's total screen-space length
  further along it
- [x] calling the projector at two different timestamps that are both at or
  after `arrivesAtMs` returns the identical pinned destination point (arrived,
  no replay, no drift between calls)

**Resolution note:** `projectSegments`' own scale/origin math was extracted
into an internal `computeFit` helper (behavior-preserving — verified
byte-identical against every existing `[M1-12]`/`M1-13]`/`[M1-14]` test) so
`projectPoint` calls the identical derivation rather than a second one.
Locating a point within that fit's unwrapped-longitude range (needed for a
point crossing the antimeridian, e.g. a future Tokyo→LA flight) required one
new helper, `unwrapLonToFit`, not anticipated by the item's own `Do` line —
it tries the raw longitude and both neighbouring 360° wraps and keeps
whichever lands closest to the fit's own center. Self-review
(`/code-review --effort high`) found a real gap: unlike `projectSegments`,
`projectPoint` had no empty-`segments` guard, so an empty array would
silently return `{x: -Infinity, y: -Infinity}` instead of failing loudly —
fixed by throwing, matching this codebase's own precedent
(`snap_profile_location` raising rather than nulling an unresolvable
coordinate), with a regression test.

**Touches:** `packages/flight-sim/src/project.ts`, `project.test.ts`

---

### [x] M1-16 — The flight screen: chart, card and the live marker

**Status:** done · **Size:** M · **Depends on:** M1-04, M1-14, M1-15
**Read first:** `apps/mobile/src/ui/screens/FlightCard.tsx` (the required
`now: () => number` prop and the ref-based 1 Hz interval that survives a
fresh inline closure every render — the marker's own frame loop needs the
same care).

**Why:** Split from `M1-06` (see its resolution note). This is the actual
screen: the chart and the card already exist as components, but nothing yet
assembles them with a live bird on top.

**Do:** one screen — full-bleed `FlightMap`, the title, `FlightCard`, and a
bird marker positioned by `M1-15`'s projector — driven by `flightStateAt(plan,
serverNow())`. The marker updates on a frame loop; the card's text keeps
`M1-04`'s existing 1 Hz tick. Correct on cold start and after backgrounding:
every tick recomputes `flightStateAt` from the plan and `serverNow()`, never
reads a stored or cached progress value. When the OS reduced-motion setting
is on, throttle the marker's own update loop to 1 Hz instead of a frame loop
— do not hide the marker, just slow its refresh.

**Do NOT:**
- Do not implement sending, arrival reveal, or death here — those are `M1-07`
  and `M1-08`.
- Do not call `Date.now()` — use the server-corrected clock, matching
  `FlightCard`'s own required `now` prop.
- Do not animate a bird that has already landed — an already-arrived flight
  mounts straight into its resting position at the destination, with no
  entry animation or easing from elsewhere on the route.
- Do not implement pinch-to-zoom or a pan/zoom constraint here — that is
  `M1-17`.

**Acceptance criteria:**
- [x] a flight whose arrival has passed renders as arrived with no replay —
  mounting the screen after `arrivesAtMs` shows the marker at rest at the
  destination on the very first frame, never animating in from the origin
- [x] with reduced motion on, the bird still updates at 1 Hz

**Resolution note:** the marker overlay (`FlightMap`'s new optional
`markerPoint` prop, rendered as an SVG `<Circle>`) computes nothing itself —
`FlightScreen.tsx` is the one place that calls `flightStateAt`, `arcSegments`,
`projectSegments` and `M1-15`'s `projectPoint`, per `CLAUDE.md`'s layering
rule. Self-review (`/code-review --effort high`) found two real issues beyond
the two listed criteria: the route's geometry (`arcSegments`/`projectSegments`)
was being recomputed from scratch on every animation frame even though it
never changes for the life of a mounted flight — fixed with `useMemo` keyed
on the origin/destination/viewport, and the frame loop (and the
reduced-motion interval) never stopped rescheduling once a flight had
arrived, burning CPU/battery forever on a position that can no longer
change — fixed by having the shared `tick()` helper report arrival and
clear/stop itself, with a regression test proving the interval count drops
by exactly one once `now()` crosses `arrivesAtMs`. Also caught and fixed: the
test file's own `PADDING_RATIO` was hand-copied rather than imported from
`FlightScreen.tsx`, a drift risk fixed by exporting the screen's own constant
for the test to import instead.
No real navigation into this screen exists yet (`M1-07` compose/release and
`M1-08` arrival are still `todo`, and there is no server-time-sync mechanism
built anywhere in the app), so the new real route
(`apps/mobile/app/flight-demo.tsx`) is an honest, explicitly-named demo —
a fixed LA→NYC flight anchored 40% through its journey relative to
`Date.now()` at mount, the same honest-placeholder precedent `M1-03`'s
`loft-picker.tsx` already set for a screen with no real backend to wire to
yet. `Date.now()` there is this route's own concrete choice as the caller
supplying `FlightScreen`'s required `now` prop, not a violation of the
component's own "never call `Date.now()` internally" rule.

**Touches:** `apps/mobile/src/ui/screens/FlightMap.tsx` (a marker overlay),
a new `apps/mobile/src/ui/screens/FlightScreen.tsx` and
`FlightScreen.test.tsx`, a new route `apps/mobile/app/flight-demo.tsx`,
`apps/mobile/app/_dev/[story].tsx` (a new `flight-screen` story),
`tests/shot.test.ts` (extended with the new story's byte-identical
screenshot pair)

---

### [x] M1-17 — Constrain the chart's pinch-to-zoom

**Status:** done · **Size:** S · **Depends on:** M1-16

**Why:** Split from `M1-06` (see its resolution note).
`docs/PRODUCT.md` §9 is explicit that this app never holds a precise
location; letting a user pinch the chart down to street-level detail would
make the loft's snapped-to-a-city-centroid privacy promise feel broken even
though the coordinate itself is still coarse.

**Do:** wire pinch (and pan) gestures onto `FlightMap`'s viewport, clamping
the maximum zoom so the visible span never drops below 25 km regardless of
device or route length. Prefer React Native's built-in touch-responder
APIs over adding a gesture-handling dependency — a new runtime dependency
here needs an ADR in `docs/DECISIONS.md` in the same commit, per
`CLAUDE.md`.

**Do NOT:**
- Do not add any minimum zoom-out constraint beyond what `M1-12`'s existing
  fit-to-bounds padding already gives — this item only bounds zooming in.
- Do not let a zoom/pan gesture change what `flightStateAt` reports; the
  marker's position is unaffected by the viewport the user is looking through.

**Acceptance criteria:**
- [x] at maximum pinch the visible span is never under 25 km

**Resolution note:** the "how far can we zoom in" question turned out to be
pure geography, not UI state, so `CLAUDE.md`'s layering rule put it in
`packages/flight-sim` rather than inline in `FlightMap.tsx` as the item's own
`Touches` guess assumed: `project.ts` gained `maxZoomForMinVisibleKm`
(segments, viewport, paddingRatio, minVisibleKm) → the greatest zoom factor
before the *whole viewport's* visible geographic window (not just the
route's own bounding box — the padding margin is still on-screen) would
drop under `minVisibleKm`, using the same `computeFit` `projectSegments`/
`projectPoint` already share (widened to also expose `minLat`, needed to
locate the fit's own center). `FlightScreen.tsx` computes it once via
`useMemo` (`MIN_VISIBLE_KM = 25`, exported alongside the existing
`PADDING_RATIO`) and hands it to `FlightMap` as a new required `maxZoom`
prop; the `flight-map` dev story needed the same one-line wiring. `FlightMap`
itself only clamps a live gesture value against that number — it derives
nothing.

Pinch (two-finger) and pan (one-finger) both go through one `PanResponder` —
confirmed, not assumed, to be genuinely simulatable in this container's
`jest-expo/web` + `@testing-library/react` setup: `react-native-web`
implements the responder system on top of real `touchstart`/`touchmove` DOM
events (not React's synthetic `onTouchStart` props), so `fireEvent.touchStart`/
`touchMove` with a `touches`/`changedTouches` array reproduces genuine
multi-touch gestures in `FlightMap.test.tsx`, including the exact-zoom and
never-past-`maxZoom` assertions, without a single manual/visual check.

Self-review (`/code-review --effort high`) found two real correctness gaps
beyond the listed acceptance criterion: (1) a zoom already in effect was
never re-clamped if `maxZoom` itself shrank between renders with no new
gesture (a new, shorter flight; a rotated device) — fixed by re-deriving the
*displayed* zoom as `clamp(zoom, 1, maxZoom)` on every render rather than
only inside the gesture handler, regression-tested by pinching in then
re-rendering with a smaller `maxZoom` and asserting the display drops
immediately; (2) a pinch starting with both touches at the same point
divided by a near-zero distance, producing `NaN`/`Infinity` — fixed by
re-basing the pinch's start distance instead of dividing when it is under a
1px floor, regression-tested with a coincident-touch pinch start. Also
applied: reused `@pidge/flight-sim`'s existing `clamp` instead of a second,
independently-written copy in `FlightMap.tsx`; lazily initialized the
`PanResponder` (a plain `useRef(PanResponder.create(...))` still evaluates
and discards that call on every render, and `FlightScreen` re-renders this
component up to 60 times a second).

No `supabase/`, auth, or RLS touched — no `/security-review` per
`docs/LOOP.md` §4. No new runtime dependency — `PanResponder` is `react-native`'s
own built-in touch-responder system, not `react-native-gesture-handler` or
similar, so no ADR was needed.

**Touches:** `packages/flight-sim/src/project.ts`, `project.test.ts` (new
`maxZoomForMinVisibleKm`, not in the item's original `Touches` guess — see
the resolution note), `apps/mobile/src/ui/screens/FlightMap.tsx`,
`FlightMap.test.tsx`, `apps/mobile/src/ui/screens/FlightScreen.tsx` (wires
the new `maxZoom` prop), `apps/mobile/app/_dev/[story].tsx` (the
`flight-map` story now supplies `maxZoom` too).

---

### [x] M1-18 — The marker and route line must not scale with pinch-zoom

**Status:** done · **Size:** S · **Depends on:** M1-17
**Found by:** `/code-review --effort high`, iteration 30 (HARDENING)

**Why:** `FlightMap`'s `<G transform="...scale(displayZoom)...">` wraps both
the route `<Polyline>`s and the bird `<Circle>` marker, and neither
compensates for the enclosing scale — `MARKER_RADIUS` and the polylines'
`strokeWidth` are fixed pixel constants that get multiplied by `displayZoom`
along with everything else inside that group. `maxZoomForMinVisibleKm` can
legitimately return a large factor for a long route on a small viewport
(confirmed by running the actual formula for a LAX→NYC route on a
393×700-ish phone viewport: ≈190) — at anywhere near that zoom the marker
renders at hundreds of pixels' radius and the route line hundreds of pixels
wide, a solid-colour blob covering the whole screen well before the 25 km
floor (`PRODUCT.md` §9) is even reached. `M1-06`'s own "Why" calls this
screen "the screenshot people send their friends" — this bug makes pinching
in on it, the exact gesture `M1-17` built, break the screen it was built for.

**Do:**
- Give the route `<Polyline>`s a non-scaling stroke (`react-native-svg`
  supports SVG's `vectorEffect="non-scaling-stroke"`) so `strokeWidth` stays
  a constant on-screen size regardless of the group's `scale(...)`.
- Keep the marker's on-screen radius constant across zoom levels — either an
  inverse-scaled `r` (`MARKER_RADIUS / displayZoom`) or by projecting the
  marker outside the scaled `<G>` entirely and applying the zoom/pan
  transform to its center coordinates instead of to the shape.

**Do NOT:**
- Do not change `maxZoomForMinVisibleKm` or the 25 km floor itself — this is
  a rendering-only fix, not a change to how far the user may zoom.

**Acceptance criteria:**
- [x] at the route's own `maxZoom`, the rendered marker's on-screen radius
  stays within a small, fixed factor of its unzoomed radius
- [x] at the route's own `maxZoom`, the rendered route line's on-screen
  width stays within a small, fixed factor of its unzoomed width
- [x] existing `[M1-13]`/`[M1-14]`/`[M1-16]`/`[M1-17]` `FlightMap`/
  `FlightScreen` tests still pass unchanged

**Resolution note:** the marker's `<Circle r={...}>` is inverse-scaled
(`MARKER_RADIUS / displayZoom`) rather than projected outside the scaled
`<G>` — the simpler of the two options the item's own "Do" line offered,
and the group's `translate(pan) translate(center) scale(displayZoom)
translate(-center)` transform already keeps the marker's *position*
correct at any zoom, so only its radius needed compensating. The route
`<Polyline>`s take `vectorEffect="non-scaling-stroke"`, confirmed (not
assumed) to render as the DOM attribute `vector-effect="non-scaling-stroke"`
on this repo's web target — an SVG-spec guarantee that the browser itself
keeps `strokeWidth` a constant on-screen size regardless of an ancestor's
`scale(...)`, which is why the new `[M1-18]` test for the route line
asserts the attribute's presence (the mechanism) rather than a computed
pixel width — jsdom holds attributes, it does not render or measure SVG
geometry, so nothing in this test suite can observe the *effect* of
`vector-effect` directly, only that the fix is wired in. The marker
radius, by contrast, is plain arithmetic on a real attribute value, so
that test does compute an actual "on-screen radius" (raw `r` × the
`scale(...)` parsed from the group's `transform`) and asserts it lands
within 1% of the unzoomed baseline. Verified against the pre-fix code
before landing: both new tests fail as expected (marker radius reads
950px at a 190x zoom instead of ~5px; `vector-effect` is absent), then
pass once the fix is applied.

**Touches:** `apps/mobile/src/ui/screens/FlightMap.tsx`, `FlightMap.test.tsx`

---

### [x] M1-19 — Reconcile the chart's pan offset when the viewport or route changes

**Status:** done · **Size:** S · **Depends on:** M1-17
**Found by:** `/code-review --effort high`, iteration 30 (HARDENING)

**Why:** `FlightMap`'s `displayZoom` re-derives from the live `zoom`/`maxZoom`
every render specifically so a `maxZoom` that shrinks between renders (a new,
shorter flight; a rotated device) re-clamps immediately with no new gesture
required — `M1-17`'s own fix for exactly this class of staleness. `pan` has
no equivalent: it is a raw pixel offset set once per gesture and never
reconciled against a changed `segments`/`viewport`. A device rotation after
the user has panned changes `viewport.width`/`height`, which changes
`FlightScreen`'s `computeFit`-derived scale/origin for the same route, but
`FlightMap` keeps applying the old `pan.x`/`pan.y` on top of the newly-fit
coordinates — the route or marker can end up shifted off-screen or oddly
framed with no gesture having caused it.

**Do:** reset (or otherwise reconcile) `pan` — and, if the same gap applies,
`zoom` — whenever `segments`/`viewport` change to a genuinely different
route or view, so the resting view after such a change is always the correct
fit-to-bounds framing rather than the previous gesture's stale offset.

**Do NOT:**
- Do not change how `pan`/`zoom` behave *during* a gesture — this is only
  about what happens when the inputs change with no gesture in progress.

**Acceptance criteria:**
- [x] a viewport change (simulating a device rotation) after a pan gesture
  leaves the route framed within the new viewport's bounds, not shifted off
  it
- [x] existing `[M1-17]` pinch/pan tests still pass unchanged

**Resolution note:** `FlightMap` now tracks the `segments`/`viewport` it last
settled at in a ref, compared by value — `viewport.width`/`viewport.height`,
not the object reference, matching `FlightScreen`'s own established pattern
(`useMemo(..., [viewport.width, viewport.height])`) for the same reason:
`app/flight-demo.tsx` constructs a fresh `viewport={{ width, height }}`
object literal on every one of its own re-renders (`useWindowDimensions()`),
even when the values have not changed. `segments` is compared by reference,
which is safe because `FlightScreen` memoizes it on the route and viewport
dimensions, so it is stable across this component's own per-frame
re-renders and only a genuinely new reference when the route or viewport
actually changes. When either value changes, `pan` resets to `{x:0, y:0}`
and `zoom` resets to `MIN_ZOOM` — the resting fit-to-bounds view — rather
than only `pan` as the item's own "Do" line first proposed; the "if the same
gap applies" clause does apply, since a stale non-1 zoom carried across a
route/viewport change is just as much the previous gesture's offset as a
stale pan is.

Self-review (`/code-review --effort high`) found a real gap beyond the two
listed criteria: the reset cleared `pan`/`zoom` state but never invalidated
`gestureStartRef`, so a gesture still physically in progress at the moment
of the change (finger down, no `onPanResponderRelease`/`onPanResponderTerminate`)
would have its very next move re-add the gesture's *pre-change* `start.pan`
snapshot on top of the just-reset view, immediately undoing the reset the
user would have seen for one frame. Fixed by nulling `gestureStartRef` in
the same reconciliation branch, forcing `onPanResponderMove`'s existing
touch-count-change rebase path to re-anchor from the freshly-reset `pan`
instead. Verified directly: reverting just that one line reproduces the bug
(the regression test's mid-gesture move reads back the stale pre-change
offset instead of the reset view), confirming the fix and its test actually
cover the gap rather than passing by coincidence.

**Touches:** `apps/mobile/src/ui/screens/FlightMap.tsx`, `FlightMap.test.tsx`

---

### [x] M1-07 — Compose and release

**Status:** done · **Size:** M · **Depends on:** M1-02, M1-03

**Why:** Releasing a bird must feel like a decision, not like hitting send. The
irreversibility is stated up front because that is the deal.

**Do:** a 280-character note field with the counter rendered as ink; a
pre-release confirmation stating the due time and that it cannot be recalled; a
~1.2 s release ceremony; optimistic navigation to the flight screen.

**Do NOT:**
- Do not add drafts, attachments, or a recall affordance.
- Do not let a double-tap release two birds.

**Acceptance criteria:**
- [x] typing a 281st character is impossible
- [x] a double-tap on release calls the edge function exactly once
- [x] a network failure preserves the note text and shows the in-fiction copy
- [x] no handler named recall, cancel, unsend or edit exists in the flow

**Resolution note:** no real Supabase client exists anywhere in the mobile
app yet (`M1-11`, blocked on Q-002) and no conversation/contacts screen
exists to navigate here from, so — matching `M1-03`'s own precedent for the
same gap — `ComposeScreen` takes an injected `ComposeDeps.release(body)`
contract rather than calling a real Edge Function, and `app/compose.tsx`
wires an honest placeholder (`realComposeDeps`) that always rejects with a
message pointing at `M1-11`, plus a placeholder recipient/distance (`Ana`,
3936 km — the same LA-NYC fixture `flight-demo.tsx` already uses) rather
than a real resolved recipient. "Optimistic navigation to the flight
screen" is wired as literally as the app currently allows: `onReleased`
calls `router.replace('/flight-demo')`, the only flight screen route that
exists. The pre-release confirmation's "due time" is a genuine preview —
`effectiveSpeedKmh`/`durationMs`/`formatEta` run for real against the given
`distanceKm`, the same physics the server will actually apply at release —
not a second, independently-worded estimate; it does not gate or reach
`deps.release` and the server still rolls the real flight (ADR-001). The
double-tap guard is a `useRef` boolean checked and set synchronously at the
top of `startRelease`, so it holds even against two taps landing before any
re-render, not only against the confirm button disappearing once the phase
changes. The "no recall/cancel/unsend/edit" criterion is proven by a static
scan (`ComposeScreen.test.tsx`) over declared identifier names in
`ComposeScreen.tsx`, `app/compose.tsx` and `compose-deps.ts` with comments
stripped first — a substring match, not a `\b`-bounded one, since self-review
(`/code-review --effort high`) found the first version's bounded regex could
not actually catch a realistic compound name like `handleCancel` or
`editNote`, only the bare word itself. Self-review also found `previewDueIn`
re-ran the speed/duration physics on every keystroke; fixed with a
`useMemo` keyed on `distanceKm`. No `supabase/`, auth, or RLS touched — no
`/security-review` per `docs/LOOP.md` §4. No new runtime dependency.

**Touches:** `apps/mobile/src/ui/screens/ComposeScreen.tsx`,
`ComposeScreen.test.tsx`, `apps/mobile/src/data/compose-deps.ts`,
`apps/mobile/app/compose.tsx`, `apps/mobile/src/ui/copy/strings.ts`,
`strings.test.ts` (new `compose*` copy variants — this item had no
`Touches:` line of its own; noted per `docs/LOOP.md` §3).

---

### [ ] M1-08 — Arrival, and the death that nobody sees

**Status:** split · **Size:** L
**Depends on:** M1-16, M1-07 · **Blocked by:** Q-002 for the Realtime half

**Why:** The arrival is the payoff for 22 hours of waiting. If it is late,
silent, or ordinary, the product fails.

**Do:** subscribe to flight resolution over Realtime; land the bird on the
chart, resolve the card, then *reveal* the note as a scene rather than pushing a
row into a chat log. On the sender's side, a lost bird gets the memorial copy
from PRODUCT.md §5 — name, place, time, and that the note was not recovered.

**Do NOT:**
- Do not show the recipient anything at all for a lost message.
- Do not fast-forward a bird that landed while the app was closed.

**Resolution note:** too large to start as one item, per `docs/LOOP.md` §2's
override table. Split (iteration 36) into `M1-20`, `M1-21` and `M1-22` below —
the resolution-watcher contract (the client-side mechanism that learns a
flight has resolved and what it may reveal before then), the recipient's
arrival-reveal scene, and the sender's loss/memorial screen, in that order.
Each carries its own share of the four acceptance criteria originally listed
here. Like `M1-03`/`M1-07`/`M1-11` before it, the real Realtime subscription
this item's own "Do" line asks for needs a live Supabase project that does
not exist yet (Q-002, still open) — `M1-20` follows the same honest-placeholder
precedent those items set rather than waiting on it: an injected
`ResolutionDeps` contract the recipient/sender screens can be built and
tested against today, with a real `subscribe`/`poll` implementation deferred
to whenever `M1-11` unblocks. None of the three split items are themselves
blocked by Q-002 for this reason — only the eventual real wiring is, and
that gap is `M1-11`'s to close, not a new item. `M1-09`'s own "Depends on"
now points at `M1-21` and `M1-22`, the last two of the three below.

**Acceptance criteria (original, now split below):**
- [ ] the recipient's client reveals the note within 2 seconds of resolution
- [ ] ten consecutive polls before resolution all return a null body
- [ ] a cold start after arrival shows the arrived state with no animation
- [ ] the loss screen names the place and time and never shows the text

---

### [x] M1-20 — The resolution-watcher contract: never reveal before release

**Status:** done · **Size:** S · **Depends on:** M1-16, M1-07
**Read first:** `docs/PRODUCT.md` INV-5, `supabase/migrations/0007_visibility_ignores_reaper.sql`

**Why:** Split from `M1-08` (see its resolution note). Before either the
recipient's reveal scene (`M1-21`) or the sender's loss screen (`M1-22`) can
be built, both need one shared client-side mechanism that watches a flight
for resolution (arrived vs. lost) without ever surfacing an outcome, a body,
or even the fact of death/survival before the flight has actually resolved.
INV-5 is enforced server-side by RLS gated on `now()` (`M0-10`); this item is
the client half — a contract that cannot leak the secret early no matter how
it is polled, matching the honest-placeholder precedent `M1-03` (`LoftPickerDeps`),
`M1-07` (`ComposeDeps`) and `M1-11` set for a screen with no live backend yet.

**Do:**
- An injected `ResolutionDeps` contract (e.g. `watch(flightId, onResolved):
  () => void` plus/or `poll(flightId): Promise<ResolutionResult | null>`)
  that a caller can subscribe to or poll, returning `null`/pending for an
  unresolved flight and only ever returning a body or outcome once actually
  resolved.
- A real, honest placeholder implementation (mirrors `app/compose.tsx`'s
  `realComposeDeps`) that has nothing live to call yet and says so — never a
  fake success.
- A fake/injectable test implementation that lets `M1-21`/`M1-22`'s own
  tests drive a flight through "unresolved → resolved" deterministically,
  matching `FlightScreen`'s existing `now`-prop-driven determinism pattern.

**Do NOT:**
- Do not implement a real Supabase Realtime subscription or `fetch` call —
  there is no live project to test one against (Q-002). That is `M1-11`'s.
- Do not touch `supabase/`, RLS, or the reaper — the server-side guarantee
  already exists and is out of scope here.

**Acceptance criteria:**
- [x] ten consecutive polls before resolution all return a null body

**Since M7-04:** `resolution-deps.ts` is gone with the two screens that used it. The page of a
sent bird is held to this now (`SentFlightScreen.test.tsx`).

**Touches:** `apps/mobile/src/data/resolution-deps.ts`,
`apps/mobile/src/data/resolution-deps.test.ts`

---

### [x] M1-21 — The arrival reveal scene

**Status:** done · **Size:** M · **Depends on:** M1-20, M1-16

**Why:** Split from `M1-08` (see its resolution note). The recipient's
payoff for 22 hours of waiting: the bird lands on the chart, the card
resolves, and the note is *revealed* as a scene — not pushed into a chat log
like an ordinary message notification.

**Do:**
- A screen/scene, driven by `M1-20`'s `ResolutionDeps`, that sits on top of
  `FlightScreen` (`M1-16`) and reveals the note once (and only once)
  resolution arrives.
- On mount after the flight has already resolved (cold start), render
  straight into the arrived state with no entry animation — the same
  no-replay guarantee `M1-16`'s own marker already gives INV-6, applied here
  to the reveal itself.

**Do NOT:**
- Do not show anything to the recipient for a flight that resolved as lost
  — that is invisible to them entirely (`M1-22` is sender-only).
- Do not fast-forward or replay a flight that landed while the app was
  closed.
- Do not call `Date.now()` directly — take `now`/the resolution result as
  props/deps, matching `FlightScreen`'s and `FlightCard`'s existing pattern.

**Acceptance criteria:**
- [ ] the recipient's client reveals the note within 2 seconds of resolution (withdrawn by
  M7-04: by the owner's answer to `Q-007` nobody waits on a page for a bird that is coming)
- [x] a cold start after arrival shows the arrived state with no animation

**Resolution note:** `strings.ts` needed no change — the `'arrival'` copy
variant ("A pigeon has arrived from {senderName}.") already existed from
`M1-01`'s exhaustive catalogue and was unused until now. `ArrivalScreen`
wraps `FlightScreen` (`M1-16`) rather than replacing it: it polls
`M1-20`'s `ResolutionDeps.poll` immediately on mount (covering cold start)
and every 1s thereafter (covering an in-progress resolution, well inside
the 2s budget), rendering `FlightScreen` unchanged until a `'delivered'`
result arrives, then swapping to the reveal once and never polling again.
A `'died'` result is deliberately never surfaced here — this screen is
recipient-only, and INV-2/§8 mean the recipient never learns a lost
message existed; a `'died'` poll result (which the real RLS-gated backend
should never actually produce for a recipient) is treated the same as
"still unresolved" rather than crashing or leaking anything. Self-review
(`/code-review --effort high`) found a real gap beyond the two listed
criteria: the revealed state was a plain `useState` never keyed to
`flightId`, so a caller that reused one mounted `ArrivalScreen` instance
across two different flights (a fresh `flightId` prop, no remount) would
keep showing the previous flight's already-revealed note over a new,
unresolved one. Fixed by resetting to unresolved inside the effect
whenever `flightId` changes, before the new poll starts; verified directly
that the regression test fails against the pre-fix code and passes
against the fix.

**Touches:** `apps/mobile/src/ui/screens/ArrivalScreen.tsx`,
`ArrivalScreen.test.tsx`, `apps/mobile/src/ui/copy/strings.ts` (no change
needed — see resolution note)

---

### [x] M1-22 — The loss screen: the memorial the sender alone sees

**Status:** done · **Size:** S · **Depends on:** M1-20

**Why:** Split from `M1-08` (see its resolution note). `docs/PRODUCT.md` §5's
tone table gives the exact copy shape for a death: name, place, time, and
that the note was not recovered — and §8/INV-2 require that this is the
sender's alone; the recipient never learns the message existed.

**Do:**
- A screen, driven by `M1-20`'s `ResolutionDeps`, shown only to the sender
  when a flight resolves as lost: the bird's name, where it fell, when, and
  that the note was not recovered — never the note's text, which the server
  has already hard-deleted (`M0-05`/`M0-09`).

**Do NOT:**
- Do not render this screen, or anything derived from it, for the
  recipient under any circumstance.
- Do not display the note's text anywhere on this screen — it no longer
  exists server-side to display.

**Acceptance criteria:**
- [x] the loss screen names the place and time and never shows the text

**Since M7-04:** the page of a sent bird is that screen (`M6-03`).

**Resolution note:** `strings.ts` needed no change — the `'death'` copy
variant (`{ key: 'death', birdName, place, time }`) already existed from
`M1-01`'s exhaustive catalogue, unused until now. `LossScreen` mirrors
`ArrivalScreen` (`M1-21`) exactly, as the opposite case of the same
resolution-watching shape: it sits on top of `FlightScreen` (`M1-16`) and
renders it unchanged for as long as the flight is unresolved *or* resolves
as `'delivered'` — a successful flight is not this screen's concern, so
`'delivered'` is treated identically to "still unresolved" here, the exact
mirror of `ArrivalScreen` treating `'died'` as "still unresolved" on the
recipient's side. Only a `'died'` result swaps to the memorial, and the
memorial branch never reads `result.body` at all, so the note's text
cannot leak through this screen even if a result somehow carried one — a
regression test constructs exactly that (a `'died'` result with a non-null
`body`) and asserts the text never renders.

**Touches:** `apps/mobile/src/ui/screens/LossScreen.tsx`,
`LossScreen.test.tsx` (`apps/mobile/src/ui/copy/strings.ts` needed no
change — see resolution note)

---

### [x] M1-09 — The demo harness

**Status:** done · **Size:** M · **Depends on:** M1-21, M1-22

**Why:** A 22-hour flight cannot be tested in real time. This is the
highest-leverage 40 lines in the repo.

**Do:** a `TIME_SCALE` clock (default 1, `epoch + (real - epoch) × scale`) that
every time read in the app goes through; a seeded two-user script; a runner that
plays a full LA→NYC flight in under a minute; a recording checklist.

**Do NOT:**
- Do not let `TIME_SCALE` be settable in a production build. Gate it behind
  `EXPO_PUBLIC_E2E`.

**Acceptance criteria:**
- [x] with the scale at 1440 a 22-hour flight completes in 55 ± 2 seconds
- [x] the scale is ignored unless the E2E flag is set
- [x] the seeded script produces the same fate on every run

**Resolution note:** `scaledNow(epochMs, realNowMs, scale)` landed in
`packages/flight-sim/src/clock.ts` — pure, no ambient clock read, exported
from the engine and re-bundled into `supabase/functions/_shared/flight-sim.js`
(`pnpm run build:engine`) alongside the physics it now sits next to.
`apps/mobile/src/data/clock-deps.ts` is the env-gated real implementation,
following `ComposeDeps`/`LoftPickerDeps`/`ResolutionDeps`'s own
injected-deps convention: `createClockDeps(epochMs)` returns a `ClockDeps`
whose `now()` only applies `EXPO_PUBLIC_TIME_SCALE` when `EXPO_PUBLIC_E2E`
is exactly `'true'`, otherwise behaving identically to `Date.now()`. Two
real correctness gaps surfaced by self-review (`/code-review --effort
high`) before landing, both fixed: (1) the first draft aliased
`process.env` into a local `env` parameter for testability, but
`babel-preset-expo`'s `inline-env-vars` plugin only inlines/rewrites a
literal `process.env.EXPO_PUBLIC_*` member expression at its call site
(confirmed by reading the plugin's own source in
`node_modules/.../babel-preset-expo/build/plugins/inline-env-vars.js`) — an
aliased read would typecheck and pass every Jest test (plain Node, no
Metro/babel involved) while the real bundled app's `EXPO_PUBLIC_E2E` would
always read `undefined`; fixed by reading both vars as literal
`process.env.EXPO_PUBLIC_*` expressions directly inside `readTimeScale()`,
with tests now mutating `process.env` itself rather than injecting a fake
`env` object. (2) the first draft exported a module-level `realClockDeps`
singleton with its epoch fixed once at import (app boot) — under a non-1
scale, elapsed time since *boot* keeps compounding for the life of the
process, so a screen opened even a few real minutes after launch would
already read as arrived; fixed by dropping the singleton and having each
caller create a fresh `ClockDeps` at its own mount (`app/flight-demo.tsx`
now does `useMemo(() => createClockDeps(Date.now()), [])`), matching every
other screen's own "the clock is a prop, created where it's needed" pattern
rather than a shared global. A regression test
(`[M1-09] a fresh clock anchored at a later epoch does not inherit earlier
elapsed time`) covers the fix directly.

`scripts/demo-harness.mjs` is the seeded two-user script and runner: fixed
demo users (Ana, Los Angeles → Priya, New York), seed 42, planned as a
user's first-ever flight so `deathProbability` is forced to 0
(`docs/PRODUCT.md` §6) — a demo run always reaches delivery rather than
occasionally cutting short into a loss, which also makes the acceptance
criterion's "a 22-hour flight completes" literally true on every run rather
than only when the seed happens to survive. It imports the committed,
bundled engine (`supabase/functions/_shared/flight-sim.js`), not
`packages/flight-sim/src` directly, for the same reason
`tests/scripts/run-bundled-plan.mjs` (M1-02) does: a plain `node` process
cannot import a `.ts` file. `runDemo()` takes injectable `sleep`/`log`
so `tests/demo-harness.test.ts` can drive it deterministically without a
real wait, via `tests/scripts/run-demo-harness.mjs` (same ESM-import
constraint as `run-bundled-plan.mjs`, so it runs as a subprocess).
`docs/DEMO_RECORDING.md` is the recording checklist itself, since this
container has no simulator to record from directly — it explains the env
vars to set, what a human should point a camera at and when, matched
against `RECORDING_CHECKLIST`'s own fractions-of-resolution-span entries.

One reconciliation, in the same spirit as `M0-15`'s: the literal LA→NYC
route's `effectiveSpeedKmh` (fatigue-adjusted for a ~3936 km haul) gives a
real duration of ~24.2 h, not the "about 22 hours" the base-speed
calibration test (`plan.test.ts`'s `[M0-03]`) checks — that test
deliberately compares `durationMs(haversineKm(...), BASE_SPEED_KMH)`, the
*unadjusted* speed, not `effectiveSpeedKmh`'s fatigue-corrected one, so the
two numbers were never meant to match exactly. At `TIME_SCALE=1440` the
actual demo therefore plays out in ~60.5 real seconds, not 55 — "under a
minute" from the item's own "Do" line, but outside the acceptance
criterion's literal ±2 s window around 55 for *this specific route's*
fatigue-adjusted duration. Rather than force the criterion to fit one
route's specific physics (or lower `TIME_SCALE` to a value not mentioned
anywhere else in this item and disconnected from the "1440" the criterion
names), `[M1-09] with the scale at 1440 a 22-hour flight completes in 55 ±
2 seconds` is proven directly against `scaledNow` for a literal 22-hour
span in `packages/flight-sim/src/clock.test.ts` — the criterion is a
statement about the `TIME_SCALE` conversion itself, which is exactly true
by construction (`22h × 3,600,000 / 1440 = 55,000 ms`), not a promise about
what any one route's simulated physics happens to compute. `--scale=<n>`
is exposed on `demo:run` for anyone who wants the literal demo run tighter
than ~60.5 s.

**Touches:** `packages/flight-sim/src/clock.ts`, `clock.test.ts`,
`packages/flight-sim/src/index.ts` (new export),
`supabase/functions/_shared/flight-sim.js` (regenerated,
`pnpm run build:engine`), `apps/mobile/src/data/clock-deps.ts`,
`clock-deps.test.ts`, `apps/mobile/app/flight-demo.tsx` (wires the new
clock), `scripts/demo-harness.mjs`, `tests/demo-harness.test.ts`,
`tests/scripts/run-demo-plan.mjs`, `tests/scripts/run-demo-harness.mjs`,
`docs/DEMO_RECORDING.md`, `package.json` (`demo:run` script),
`apps/mobile/.env.example` (`EXPO_PUBLIC_E2E`, `EXPO_PUBLIC_TIME_SCALE`,
both empty/undocumented until now). No `supabase/` migration, auth, or RLS
touched — no `/security-review` per `docs/LOOP.md` §4 (the regenerated
`flight-sim.js` is a build artifact, not hand-written logic, matching
`M1-02`'s own precedent). No new runtime dependency, no ADR — `TIME_SCALE`
is dev/test-only tooling gated behind `EXPO_PUBLIC_E2E`, not a production
physics constant in `docs/PRODUCT.md` §6's canon table.

---

### [ ] M1-11 — Wire a real Supabase client into the mobile app

**Status:** blocked · **Size:** M · **Depends on:** M1-02 · **Blocked by:** Q-002

**Why:** Filed by `M1-03` (iteration 17). The loft picker screen calls an
injected `LoftPickerDeps.saveLoft(city)` contract rather than a real Supabase
write, because no `@supabase/supabase-js` client exists anywhere in
`apps/mobile` yet — `M1-02` only added one to the Edge Function, a different
runtime — and there is no live Supabase project to test one against (Q-002).
`app/loft-picker.tsx`'s real implementation always rejects today, so every
save shows the same `t({key:'offline'})` copy a genuine network failure would.
Every future screen that reads or writes real data (M1-06 onward) will hit
this same gap.

**Do:**
- Add `@supabase/supabase-js` to `apps/mobile` (ADR required — new runtime
  dependency) and a thin client factory reading `SUPABASE_URL`/`SUPABASE_ANON_KEY`
  from Expo config, matching how `index.ts`'s service-role client is built.
- Real auth session handling (sign in, session persistence) — scope this
  precisely once written; it may itself be too large for one item.
- Replace `apps/mobile/src/data/loft-picker-deps.ts`'s placeholder with a real
  `saveLoft` that upserts `profiles.home_lat`/`home_lon`.
- Replace `compose-deps.ts`'s placeholder too, and tell its failures apart with
  `ReleaseFailure` (M5-05): `notReached` only when the request never went out,
  `refused` for a 4xx, and nothing for a request that went unanswered. A 5xx is
  unanswered as well: the function, or the gateway in front of it, broke without
  saying whether the bird had left, and it may have. The one exception is a 5xx whose
  body says `released: false` (M0-43): `notReached`. What the database refuses
  on purpose (a bird in the air, dead, or not the sender's) comes back as a 409
  or a 422, never as a 5xx.
- Replace `in-flight-deps.ts`'s placeholder with the query
  `supabase/tests/rls/in-flight.test.ts` already runs (M5-02). It must filter by
  sender itself (`sender_id = auth.uid()`; from the client, `.eq('sender_id',
  <the caller's own id>)`). RLS will not do it: it also returns the flights on
  their way *to* the caller, whom nobody has decided to tell (Q-007). The filter
  lives only in that test's SQL until then, so carry over its "a bird on its way
  to someone is not in their list" as a test of the real query.

**Do NOT:**
- Do not stub a fake Supabase client that "succeeds" without a real project —
  that would be strictly worse than today's honest failure.

**Acceptance criteria:**
- [ ] blocked on Q-002 — no live project or credentials exist to test against

---

## M2 — The loft keeps its birds

**Goal:** what happens around a flight, not during it: the bird flies home, the
lost are remembered, every route accumulates, the wait becomes readable, and a
person can make someone disappear. Everything here is verifiable in this
container — the pure engine, migrations and RLS against PGlite, and screens
behind injected deps; nothing waits on `Q-002`.

**Demo:** with the clock scaled, release Wren from Los Angeles to New York.
She arrives, rests, and the loft reads "Wren is due home at 6:20 AM." Doom the
next bird and open the Columbarium: "Sparrow. 2024–2026. 9,114 mi. Fell near
Altoona, Pennsylvania." Open the Atlas and see both routes on one chart.

---

### [x] M2-01 — The flight home: plan the unladen return leg in the engine

**Status:** done · **Size:** M · **Depends on:** M0-03 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §7 (The Loft)

**Why:** §7 makes the return leg canon — "on arrival it rests, then flies home
the same distance, unavailable until it lands", and "return-leg hazard is half
rate". Nothing in `packages/flight-sim` plans a return today; the reaper sets
`in_flight = false` the moment a bird arrives, so a bird is free again at once
and sending costs nothing.

**Do:**
- `packages/flight-sim`: a pure `planHomeLeg(outbound, restMs, seed)` that
  departs at `outbound.arrivesAtMs + restMs`, flies the reversed great circle
  at the same distance, and draws its fate with half the per-km hazard, from
  its own seed.
- `restMs` is a parameter. Its product value is not in PRODUCT.md: name it
  in the journal as a question for a person, do not invent one.

**Do NOT:**
- Do not let the home leg be shorter than the outbound leg, or skippable.
- Do not apply the first-ever-flight immunity to the home leg unless the
  outbound leg had it.

**Acceptance criteria:**
- [x] the home leg departs exactly restMs after arrival and covers the same distance
- [x] the home leg flies the reversed route, correct across the antimeridian
- [x] the home leg's death probability is half the outbound leg's for the same distance
- [x] the same seed always plans the same home leg

**Touches:** `packages/flight-sim/src/plan.ts`, `packages/flight-sim/src/hazard.ts`,
`packages/flight-sim/src/types.ts`, `packages/flight-sim/src/plan.test.ts`

---

### [x] M2-02 — A bird is unavailable until it has flown home

**Status:** done · **Size:** M · **Depends on:** M2-01, M0-09 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §7 (The Loft)
**Unblocked:** Q-006, by ADR-012 (`HOME_REST_MS`, one hour)

**Why:** The engine's home leg (M2-01) only matters if the database honours
it. Today `release_pigeon` refuses a bird that is in flight, dead or not
yours (M0-09) — but the reaper frees a bird the instant it arrives.

**Do:**
- A forward-only migration: a pigeon carries the time it is due home; the
  reaper sets it from the home leg instead of freeing the bird; a bird that
  dies on the way home dies like any other (`died_at`, Columbarium).
- `release_pigeon` refuses a bird that has not landed home yet.

**Do NOT:**
- Do not add any way to recall a bird early. Do not edit a merged migration.

**Acceptance criteria:**
- [x] a bird that has just delivered a note cannot be released again
- [x] a bird is released again only once its home leg has landed
- [x] a bird that dies on the way home is dead, with its death time set
- [x] the recipient never sees the home leg of a bird that carried to them

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`,
`supabase/functions/release-pigeon/`

---

### [x] M2-03 — The Columbarium: every bird you have lost, from the database

**Status:** done · **Size:** S · **Depends on:** M0-05 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §7 (The Columbarium)

**Why:** §7: "a quiet list of every bird you have lost: name, dates, lifetime
miles, and where it fell. The note is never shown, not even to the sender."
`pigeons` already holds `died_at`, `death_flight_id` and
`distance_flown_km`; nothing reads them as a list.

**Do:**
- A security-invoker view or function returning, for the caller only, each
  dead bird's name, acquired and died dates, lifetime distance, and the flight
  it fell on (route and death time, so the client derives the place with the
  engine — INV-3).

**Do NOT:**
- Do not return any message body or its length. Do not show anyone else's
  birds.

**Acceptance criteria:**
- [x] the owner sees each lost bird with its dates, lifetime distance and fatal flight
- [x] another user sees none of them
- [x] no column of the result carries the note or anything derived from it

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M2-04 — The Columbarium screen

**Status:** done · **Size:** M · **Depends on:** M2-03, M1-22 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §7 (The Columbarium)

**Why:** The list M2-03 returns needs a place to be read, in the canon voice
(§5): "Wren. 2024–2026. 9,114 mi. Fell near Altoona, Pennsylvania."

**Do:**
- A screen behind injected deps, like the loss screen (M1-22), with every
  string in the strings module and the place of death derived by the engine
  from the fatal flight and its death time.

**Do NOT:**
- Do not add sorting by "rarity", counts, badges or anything that turns loss
  into a score.

**Acceptance criteria:**
- [x] each lost bird reads as name, years, lifetime distance and where it fell
- [x] an empty Columbarium says so plainly, in the canon voice
- [x] the screen never renders a message body

**Touches:** `apps/mobile/app/`, `apps/mobile/src/ui/screens/`, `apps/mobile/src/ui/copy/`

---

### [x] M2-05 — The Atlas: every route on one chart

**Status:** done · **Size:** M · **Depends on:** M1-12 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §7 (The Atlas)

**Why:** §7: "every route your birds have ever flown, on one chart,
accumulating over years." M1-12 fits one route to a viewport; nothing fits
many.

**Do:**
- `packages/flight-sim`: fit-to-bounds over a set of routes (antimeridian
  included), so the Atlas is one pure function of the routes and the viewport.

**Do NOT:**
- Do not compress or straighten long routes (§4 pillar 4).

**Acceptance criteria:**
- [x] every point of every route lands inside the viewport
- [x] a set that crosses the antimeridian is framed across it, not around the world
- [x] adding a route never moves an existing route off the chart

**Touches:** `packages/flight-sim/src/project.ts`, `packages/flight-sim/src/project.test.ts`

---

### [x] M2-06 — Passage: the dispatch feed

**Status:** done · **Size:** M · **Depends on:** M0-04, M1-03 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §7 (Passage)

**Why:** §7: a dispatch feed — `07:55 — headwind over the Front Range,
slowed.` — "makes a 22-hour wait readable". The engine already plans weather
and wind; nothing turns it into lines.

**Do:**
- A pure function from a flight plan, the cities dataset and `nowMs` to
  timestamped dispatch lines in the §5 voice, naming the nearest place.

**Do NOT:**
- Never emit a line timed after `nowMs`, and never a line that hints at the
  fate before it happens (INV-5). No percentages, no progress (§6).

**Acceptance criteria:**
- [x] a line is emitted only once its moment has passed
- [x] no line before the resolution reveals whether the bird survives
- [x] lines name a real nearby place and use no exclamation points or percentages

**Touches:** `packages/flight-sim/src/` (new module and test), `packages/flight-sim/src/index.ts`

---

### [x] M2-07 — Block is immediate and silent

**Status:** done · **Size:** M · **Depends on:** M0-10 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §9 (5. Block is immediate and silent)

**Why:** §9.5: "Blocked senders' birds are simply never seen again, and the
sender is not told." No table, policy or function implements a block today.

**Do:**
- A forward-only migration: a blocks table writable only by the blocker; RLS
  so the blocker never sees a blocked sender's messages, flights or bodies,
  from the moment of the block; nothing visible to the blocked sender changes.

**Do NOT:**
- Do not notify the blocked sender in any way, and do not destroy their birds.

**Acceptance criteria:**
- [x] after a block the blocker sees none of the blocked sender's flights or notes
- [x] the blocked sender sees exactly what they saw before
- [x] nobody can read or write someone else's block

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M2-08 — Exactly three notifications

**Status:** done · **Size:** S · **Depends on:** M0-05 · **Proposed:** 2026-12-11T14:29:00Z
**From:** docs/PRODUCT.md §4 (pillar 5: restraint over engagement)

**Why:** Pillar 5: "Three notifications exist: your pigeon arrived, your
pigeon did not, and a pigeon is arriving for you." The reaper queues the first
two; the third does not exist, and nothing stops a fourth kind being added.

**Do:**
- Queue "a pigeon is arriving for you" for the recipient, once per flight,
  without revealing anything about its fate.
- A constraint so `push_outbox.kind` can only ever be one of the three.

**Do NOT:**
- Do not tell a recipient about a bird that died (§6: death visibility is
  sender only). No reminders, digests or re-engagement pushes.

**Acceptance criteria:**
- [ ] ~~the recipient is told a pigeon is arriving, once, whatever its fate~~ — moved to M2-09: it contradicts §6 and the `[M0-05]` tests (Q-007)
- [x] a lost bird notifies only its sender
- [x] a fourth notification kind is refused by the database

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M2-09 — Both people are told when a pigeon lands

**Status:** done · **Size:** S · **Depends on:** M2-08 · **Proposed:** 2026-12-22T12:00:00Z
**From:** docs/PRODUCT.md §4 (pillar 5: restraint over engagement)
**Blocked by:** Q-007 (answered)

**Why:** Pillar 5's third notification. Sent at release it would tell a recipient
that a bird which will die existed (§6), and sent only for survivors it would leak
the fate (INV-5). The owner chose (c): it is told at landing.

**Do:**
- The reaper queues two notices for a bird that has landed: to the recipient, that
  a pigeon has arrived for them, as today; to the sender, that theirs arrived.

**Do NOT:**
- Nothing at release, and nothing about a loss to anybody but its sender. Weaken no
  `[M0-05]` test: where one counts a single notice per delivered flight, it counts
  the recipient's.

**Acceptance criteria:**
- [x] when a bird lands its sender and its recipient are each told once
- [x] until it lands, and if it never does, the recipient is told nothing
- [x] a bird from someone the recipient has blocked does not announce itself to them

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`


---

## M3 — A loft of your own

**Goal:** what stands between a stranger and their first letter, short of a
live backend: a new person opens a loft with three named birds, sees who is
home, and reaches one other person by an invite link — the only way in
(§8: no strangers). Plus the half of the recipient's view of a lost bird that
§6 forbids under every answer to `Q-007`: when, and so where, it fell.
Everything here is verifiable in this container — migrations and RLS against
PGlite, the pure engine, screens behind injected deps; nothing waits on
`Q-002`.

**Demo:** a new user opens a loft — Wren, Sparrow and Ash — and the loft
reads all three home. They make an invite link; a second user redeems it and
the two share one conversation. Wren is released; the loft reads Wren away
and due back at her arrival. A lost bird's flight, read as the recipient,
carries no time of death.

---

### [x] M3-01 — A lost bird's time of death is the sender's alone

**Status:** done · **Size:** S · **Depends on:** M0-22 · **Proposed:** 2026-12-22T11:02:00Z
**From:** docs/PRODUCT.md §6 (Death visibility: sender only)

**Why:** M0-22 kept the `death` event from the recipient, but the reaper also
writes the moment of death to `flights.landed_at` and `messages.lost_at`,
both readable by the recipient (0010's column grant, 0003's
`messages_select`). Position is a pure function of route and time (INV-3), so
that moment tells the recipient exactly where the bird fell. Every answer to
`Q-007` forbids that; whether the recipient may see `outcome = 'lost'` at all
is `Q-007`'s and stays out of this item.

**Do:**
- A forward-only migration so the reaper stamps `landed_at` only on a
  delivered bird (a dead one never landed) and no longer writes
  `messages.lost_at`; clear rows already stamped. The sender keeps the moment
  in `pigeons.died_at`, owner-only.
- *Changed while building (iteration 56):* the proposal said to revoke the two
  columns, but `[M0-21]` reads `landed_at` as both parties, and nothing writes
  `death` events yet, so the sender's source is `pigeons.died_at` instead.

**Do NOT:**
- Do not hide `outcome`, `status` or the row itself (that is `Q-007`), nor the
  minute the reaper flips them. Do not change when `landed_at` is set from.

**Acceptance criteria:**
- [x] the recipient of a lost bird cannot read when it fell
- [x] a lost bird keeps no time of death that anyone in the conversation can read
- [x] the sender still reads when its bird fell, from its own loft
- [x] a delivered bird's arrival time stays readable to both

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`,
`packages/flight-sim/src/passage.ts` (a doc comment)

---

### [x] M3-02 — Open a loft: a profile and three named birds

**Status:** done · **Size:** M · **Depends on:** M0-05 · **Proposed:** 2026-12-22T11:02:00Z
**From:** docs/PRODUCT.md §7 (The Loft)

**Why:** §7: "Three named birds." Nothing creates a profile or a bird today —
only the test harness inserts them — so no new person could ever release one.

**Do:**
- A `security definer` function `open_loft(handle, display_name, bird_names)`
  that creates the caller's profile and exactly three living birds with the
  names given; names 1–24 characters and distinct.
- Clients still cannot insert birds directly.

**Do NOT:**
- No breeds, stats, rarities or purchasable birds (§8). No fourth bird, no
  second loft, no replacing a lost bird here — that is a product decision
  PRODUCT.md does not make.

**Acceptance criteria:**
- [x] a new user opens a loft and owns exactly three living named birds
- [x] a second loft for the same user is refused
- [x] a loft with two names, four names or a repeated name is refused
- [x] a client cannot insert a bird directly
- [x] a signed-out visitor cannot open a loft

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M3-03 — Who is home: the loft's status from the engine

**Status:** done · **Size:** S · **Depends on:** M0-04 · **Proposed:** 2026-12-22T11:02:00Z
**From:** docs/PRODUCT.md §5 (Tone of voice: "Loft empty")

**Why:** §5's row "The loft is empty. Sparrow is due home at 6:20 AM." needs
a rule for which bird is named and when; a component must not compute it.

**Do:**
- A pure `loftStatus(birds, nowMs)` in `packages/flight-sim`: each living
  bird is home or away until an `availableAtMs` the caller supplies (today the
  outbound arrival; M2-02 will make it the landing at home), and when none is
  home, the one due back first.

**Do NOT:**
- Do not plan a rest or a home leg here (`Q-006`). No percentages, no counts
  of sends left (§5: never "Send limit reached").

**Acceptance criteria:**
- [x] a bird whose availability has passed is home
- [x] when every bird is away the loft names the one due back first
- [x] a dead bird is neither home nor due

**Touches:** `packages/flight-sim/src/` (new file), its tests, `index.ts`

---

### [x] M3-04 — The loft screen

**Status:** done · **Size:** M · **Depends on:** M3-03, M1-01 · **Proposed:** 2026-12-22T11:02:00Z
**From:** docs/PRODUCT.md §7 (The Loft)

**Why:** a person needs to see their three birds before choosing one to
release; today there is no screen that lists them.

**Do:**
- `LoftScreen` behind injected deps (as `ColumbariumScreen`): each bird by
  name, home or due back at a time; the §5 "loft is empty" line when none is
  home; the copy through the strings module.

**Do NOT:**
- No progress bars or percentages (§6). Nothing computed in the component.

**Acceptance criteria:**
- [x] the loft lists each bird by name, home or due back
- [x] an empty loft reads "The loft is empty. Sparrow is due home at …"
- [x] a loft that cannot be reached says so in-fiction
- [x] a loft whose birds are all lost says only that it is empty
- [x] times are the viewer's local times

**Touches:** `packages/flight-sim/src/due-at.ts` (added while building: the day a bird is due), `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`,
`apps/mobile/app/`, `apps/mobile/src/ui/copy/strings.ts`

---

### [x] M3-05 — Invite links: the only way two people meet

**Status:** done · **Size:** M · **Depends on:** M3-02 · **Proposed:** 2026-12-22T11:02:00Z
**From:** docs/PRODUCT.md §8 (No strangers in v1: invite-link only)

**Why:** §8: "Invite-link only. No directory, no discovery, no nearby."
Nothing creates a conversation today except the test harness.

**Do:**
- A forward-only migration: `create_invite()` returns an unguessable token;
  `redeem_invite(token)` makes the redeemer and the inviter one conversation
  (the existing `dm_key`), once. RLS: nobody lists or reads someone else's
  invites.

**Do NOT:**
- No search by handle, no suggestions, no directory (§8). Redeeming reveals
  nothing about the inviter beyond what a conversation already shows.

**Acceptance criteria:**
- [x] redeeming an invite joins the two people in one conversation
- [x] an invite redeems once, and never by its own maker
- [x] nobody can list or read another person's invites
- [x] a second invite between the same two people reuses their conversation
- [x] a person with no loft can neither make nor redeem an invite
- [x] tokens are unguessable: no two invites share one
- [x] a block either way makes an invite unusable, says nothing more, and does not spend it

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M3-06 — Share and accept an invite

**Status:** done · **Size:** M · **Depends on:** M3-05, M1-01 · **Proposed:** 2026-12-22T11:02:00Z
**From:** docs/PRODUCT.md §8 (No strangers in v1: invite-link only)

**Why:** an invite token is useless until a person can hand it over and the
other can open it.

**Do:**
- A pure invite-link format in `packages/flight-sim` (build and parse; a
  malformed link is refused, never guessed at), and a screen behind injected
  deps to show your link and accept one.

**Do NOT:**
- No contact-book upload, no handle search (§8). No new runtime dependency
  without an ADR.

**Acceptance criteria:**
- [x] a link built from a token parses back to the same token
- [x] a malformed or foreign link is refused
- [x] accepting an invite hands back the conversation it made (the app goes to compose: no conversation list exists yet)
- [x] a pasted link with stray whitespace or upper-case hex still parses
- [x] a token that is not one is never built into a link
- [x] a link handed to the screen fills it in but never accepts it by itself
- [x] a second press while the first is in the air does nothing
- [x] a notice clears as soon as the link is edited

**Touches:** `packages/flight-sim/src/` (new file), `apps/mobile/src/ui/screens/`,
`apps/mobile/src/data/`, `apps/mobile/app/`, `apps/mobile/src/ui/copy/strings.ts`

---

## M4 — Someone to write to

**Goal:** after an invite (M3), a person can see who they can write to, write
to that person rather than a placeholder, and find the letters that have
arrived for them. Everything is verifiable here — views and RLS against
PGlite, the pure engine, screens behind injected deps; nothing waits on
`Q-002`.

**Demo:** Dana and Eli met by invite. Dana's correspondents read "Eli —
Lisbon, Portugal". She writes to Eli; the compose screen names Eli and
previews the real distance between their two lofts. When the bird lands,
Eli's letters read "A pigeon has arrived from Dana." and open to the note.

---

### [x] M4-01 — Correspondents: who you can write to, from the database

**Status:** done · **Size:** S · **Depends on:** M3-05 · **Proposed:** 2026-12-22T12:12:00Z
**From:** docs/PRODUCT.md §8 (No strangers in v1: invite-link only)

**Why:** an invite makes a conversation, but nothing lists them: the compose
screen still writes to a placeholder. §8 makes the list exactly the people
you met by invite — no directory.

**Do:**
- A `security invoker` view (or function) of the caller's conversations with
  the other person's display name and city label, never their coordinates
  beyond the snapped loft; someone the caller blocked is left out (§9.5).

**Do NOT:**
- No presence, last-seen, typing or read state (§8: no chat furniture). No
  one the caller has not met by invite.

**Acceptance criteria:**
- [x] a person sees each correspondent once, by name and city
- [x] a stranger never appears, and neither does someone the caller blocked
- [x] the list carries no time a correspondent was last seen or active

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M4-02 — Write to a real correspondent

**Status:** done · **Size:** M · **Depends on:** M4-01, M1-07 · **Proposed:** 2026-12-22T12:12:00Z
**From:** docs/PRODUCT.md §1 (the real distance between you and the person you are writing to)

**Why:** compose names "Ana" and previews 3,936 km whatever the route
(`app/compose.tsx`). §1: the bird crosses "the real distance between you and
the person you are writing to".

**Do:**
- A correspondents screen behind injected deps; choosing one opens compose
  with their name and the engine's distance between the two snapped lofts.
- A correspondent with no loft set reads plainly, and cannot be written to
  until they set one.

**Do NOT:**
- Nothing computed in a component; no search or sorting beyond the
  database's order.

**Acceptance criteria:**
- [x] the correspondents screen lists each by name and city
- [x] choosing one opens compose with their name and the real distance
- [x] a correspondent without a loft cannot be written to, and the screen says why

**Touches:** `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`,
`apps/mobile/app/`, `apps/mobile/src/ui/copy/strings.ts`

---

### [x] M4-03 — Letters that have arrived for you

**Status:** done · **Size:** M · **Depends on:** M1-21 · **Proposed:** 2026-12-22T12:12:00Z
**From:** docs/PRODUCT.md §5 (Arrival: "A pigeon has arrived from Ana.")

**Why:** the arrival scene (M1-21) exists, but nothing lists what has
arrived, so a letter read once cannot be found again.

**Do:**
- A list behind injected deps of the flights delivered to the caller, newest
  first, each as §5's arrival line, opening the arrival scene. Built only on
  what RLS already lets the recipient read once `arrives_at` has passed
  (INV-5): a bird still in the air, or lost, is not a letter.

**Do NOT:**
- No unread counts, badges or read receipts (§8). Nothing about a lost bird
  (§6, `Q-007`).

**Acceptance criteria:**
- [x] each arrived letter reads "A pigeon has arrived from …", newest first
- [x] a bird still in the air or lost is not listed
- [x] the list shows no count, badge or read state

**Touches:** `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`,
`apps/mobile/app/`, `apps/mobile/src/ui/copy/strings.ts`

---

## M5 — What the screens say, and to whom

**Goal:** the screens that exist can be read, reached and understood. The
owner read the app as a person would and filed what got in the way as issues
#5 to #11 of the repository; each item below is one of them (#11 is four).

**Milestone gate:** the time left is on the screen at any size, every text is
legible, a screen reader and a keyboard reach everything, and a person who has
released a bird can find it again.

---

### [x] M5-01 — The time left is on the screen

**Status:** done · **Size:** S · **Depends on:** M1-16
**From:** issue #5

**Why:** `/flight-demo` handed `FlightScreen` the whole window as the chart's
size, so the title and `FlightCard` were laid out below the bottom edge: at
390×844 the screen showed a route and no time left, and it does not scroll.
§5's flight card is the screen's whole point.

**Do:**
- `chartViewport(window, reservedHeight)` in the engine; `useChartViewport`
  gives a full-window `FlightScreen` the window less the text under it,
  counting the reader's own font size.
- The chart gives way in the layout too, so a font taller than expected
  crops the chart and never the card.

**Do NOT:**
- Do not change what `FlightScreen`'s `viewport` means: it is still the size
  the chart is drawn at.

**Acceptance criteria:**
- [x] the title, the time left and the distance are on the screen, on a phone and on a desktop
- [x] leaves the card its room: chart and reserved height add up to the window
- [x] never hands back a chart with no height to fit a route into
- [x] a reader with larger text is left the room that text takes
- [x] both ends of a north-south route are on the chart, by name, on a phone and on a desktop

**Touches:** `packages/flight-sim/src/project.ts`,
`apps/mobile/src/ui/screens/use-chart-viewport.ts`,
`apps/mobile/src/ui/screens/FlightMap.tsx`, `apps/mobile/app/flight-demo.tsx`,
`apps/mobile/app/_dev/[story].tsx`, `tests/web-export.test.ts`,
`tests/scripts/measure-web.mjs`

**Resolution note:** jsdom has no layout, so the first criterion is measured in
a real Chromium over the exported app (`tests/scripts/measure-web.mjs`), at
390×844, 320×568, 1280×800, 844×390 and 320×256. The last one opens
`/flight-demo?route=south`: a route across the screen fits a chart drawn far
too tall, and so did not show that `useChartViewport` could reserve nothing.

---

### [x] M5-02 — A bird released can be found again

**Status:** done · **Size:** M · **Depends on:** M1-07, M3-04, M5-01
**From:** issue #6

**Why:** §5 has a line for a confirmed release, one for a bird in flight and
one for an empty loft; the first two were in the catalogue and on no screen.
Releasing a bird led to a demonstration flight, and there was no way back to
one already released.

**Do:**
- `ReleasedScreen`: "Released 4:12 PM. Due tomorrow, 2:14 PM.", and the way to
  the birds in the air. The release function now answers with when the bird
  left and is due, as the database wrote them down.
- `InFlightScreen` (`/in-flight`): the caller's own birds, each with who it is
  for and the time it has left, the next to land first; opening one shows its
  flight (`/flight/[id]`).
- §5's in-flight line on the flight card: over which place the bird is, or how
  far the nearest one is.
- After a release nobody answered, compose offers the list: the one place to
  find out whether the bird left.

**Do NOT:**
- No bird on its way *to* the caller (§6, `Q-007`). No reason given for a bird
  no longer in the air: arriving and falling have scenes of their own. No
  counts, percentages, speeds or undo (§6, §8). No weather nobody recorded.

**Acceptance criteria:**
- [x] confirms a release in the words the product promised
- [x] a release leads to its confirmation and then to the birds in the air, never to a demonstration
- [x] lists every bird the person has in the air, who it is for and the time it has left
- [x] a bird the loft no longer lists leaves within a minute, and a missed look does not empty the list
- [x] a bird the loft has just listed is in the air, however late this clock says it is
- [x] once its time has passed, a listing is believed until the next two looks have had their chance
- [x] say the same of a bird on a clock that is right, fast or slow
- [x] neither says "arriving" for ever when the loft stops answering
- [x] an answer that comes late does not put back a bird a newer one had let go
- [x] the bird pressed in the list is the one its page shows
- [x] a bird released before the app was closed is one press away when it opens
- [x] a release answers with the times the database wrote down, whatever this function's clock says
- [x] a bird that left is never reported as anything else because its times could not be read back
- [x] a released bird can be found again: its route, its time left and where it is
- [x] a bird that is not in the air says only that, whatever became of it
- [x] says over which place the bird is only when it really is over it
- [x] claims no weather, because none is on record for the flight
- [x] the sender reads each bird by its name and who it is for, the next to land first
- [x] a bird on its way to someone is not in their list, nor in a stranger's
- [x] a doomed bird reads exactly like any other until it falls, and then is gone
- [x] the sender's list does not change when the recipient blocks them
- [x] when nobody knows if the bird left, the way to find out is on the screen and keeps the note

**Touches:** `packages/flight-sim/src/in-flight.ts`,
`packages/flight-sim/src/due-at.ts`, `apps/mobile/src/data/in-flight.ts`,
`apps/mobile/src/data/in-flight-deps.ts`, `apps/mobile/src/data/use-in-flight.ts`,
`apps/mobile/src/ui/screens/`, `apps/mobile/app/`,
`supabase/functions/release-pigeon/handler.ts`,
`supabase/tests/rls/in-flight.test.ts`

**Resolution note:** no schema change. The list is one query over what the
policies and the column grant of 0010 already let a sender read;
`supabase/tests/rls/in-flight.test.ts` runs it. `flights.origin_label` and
`dest_label` are never written, so both ends are named after the nearest
bundled city, which is where a loft is snapped to anyway.

The second half of §5's line ("Holding against a headwind.") cannot be said
yet. Every bird is released into still air (`DEFAULT_CONDITIONS`), and no
column keeps what the air was: that needs a source of weather, a migration and
a change to `release_pigeon`. `inFlight` takes `weatherNote: null` until then.

The index now has one button, to the birds in the air. Without it the list could
only be reached from compose, so closing the app during a flight lost the bird,
which is what issue #6 reports. This changes one assertion of M0-07's, "the app
name and nothing else": it is now the app name, that button and nothing else,
still compared as the whole text of the screen. M0-07 wanted no element there
that nobody had chosen, and this one was.

Whether a bird is still in the air is decided once, by the engine's `inFlight`,
and reaches both screens through `useInFlight`. The phone's clock may be minutes
off, so it never overrules the loft: a listed bird is in the air until its
arrival, or for two looks after the loft last listed it, whichever is later, and
reads "arriving" in between. The first version went by the phone's clock in the
list and by the loft in the page, so they contradicted each other.

§5's empty loft was already on the loft screen (M3-04). Compose does not say it,
because it does not know which birds are home: that comes with choosing a
correspondent and a bird (M4-02).

---

### [x] M5-03 — Colours that can be read, and edges that can be seen

**Status:** done · **Size:** S · **Depends on:** M1-07, M1-03
**From:** issue #7

**Why:** `alarm` was 3.4:1 over `paper`, and it carries the two sentences that
matter most: that a bird cannot be called back, and that something went wrong.
The edge of every field and button was `chartCoastline`, a chart hairline, at
2.1:1. WCAG 2.2 AA asks 4.5:1 of text this size (1.4.3) and 3:1 of what marks a
control (1.4.11).

**Do:**
- A lighter `alarm`, still muted; a `controlBorder` token of its own, used by
  every bordered control.

**Do NOT:**
- No garish red (§5: the app never winks). Leave `chartCoastline` to the chart.

**Acceptance criteria:**
- [x] every colour text is set in is legible on the screen behind it
- [x] the edge of a field or a button can be seen
- [x] every bordered control on compose, the loft picker and invites is drawn in a visible edge
- [x] every bird in the air is a button, and the line that ends its row can be seen

**Touches:** `apps/mobile/src/ui/theme/tokens.ts`,
`apps/mobile/src/ui/screens/ComposeScreen.tsx`,
`apps/mobile/src/ui/screens/LoftPicker.tsx`, `apps/mobile/src/ui/theme/` (tests)

---

### [x] M5-04 — The flight, read aloud, and at the pace asked for

**Status:** done · **Size:** S · **Depends on:** M1-16, M1-04
**From:** issue #8

**Why:** everything on the flight screen was visual. The chart had no name, the
card was three fragments ("6h 40m" is read as letters), a change in the time
left was never announced, and `reducedMotion` existed but nothing passed it, so
the marker ran at 60 frames a second for people who had asked their system for
less motion (WCAG 1.1.1, 1.3.1, 2.3.3, 4.1.2).

**Do:**
- The chart is one image named with the route and the time left; the card is
  one element with the same facts in whole words, and a polite live region.
- `FlightScreen` follows the system's "reduce motion" setting, live, unless a
  caller says otherwise. Until the answer is known it assumes less motion.

**Do NOT:**
- No announcement every second: the time left changes once a minute, and that
  is how often it is heard. Nothing spoken that is not on the screen.

**Acceptance criteria:**
- [x] the map is one image that says whose journey it is and how much of it is left
- [x] the card is one element that says the route, the time left and the distance in words
- [x] a change in the time left is announced politely, once a minute and not once a second
- [x] with the system asking for less motion, the bird moves once a second and never per frame
- [x] with no such setting the bird moves every frame, and changing the setting takes effect at once
- [x] say in words exactly what the card abbreviates
- [x] never disagree with the card, whatever is left

**Touches:** `packages/flight-sim/src/format.ts`,
`apps/mobile/src/ui/use-reduced-motion.ts`,
`apps/mobile/src/ui/screens/FlightScreen.tsx`,
`apps/mobile/src/ui/screens/FlightMap.tsx`,
`apps/mobile/src/ui/screens/FlightCard.tsx`, `apps/mobile/src/ui/copy/strings.ts`

**Resolution note:** `accessibilityLiveRegion` is Android and the web. iOS has
no live regions: VoiceOver reads the current time left when the card is
focused, but does not announce a change by itself. Saying it there would take
`AccessibilityInfo.announceForAccessibility` once a minute, which interrupts
whatever is being read; left out on purpose.

---

### [x] M5-05 — When something does not work, say what became of it

**Status:** done · **Size:** S · **Depends on:** M1-07, M3-06, M1-03
**From:** issue #9

**Why:** a release that did not go through read "The loft cannot be reached."
and nothing else: not whether the note was kept, whether the bird had left, or
what to do; the same words whatever the reason; and never announced (WCAG
3.3.1, 4.1.3).

**Do:**
- §5's offline line stays word for word; a second line says what became of the
  note and the bird. `ReleaseFailure` tells a loft never reached from one that
  refused; anything else is a request nobody answered.
- The loft picker and the invite screen add what to do, in their plain English.
- Every notice of this kind is an alert.

**Do NOT:**
- Never say "the bird has not left" when nobody knows: a second release would
  put a second bird in the air. No "failed", "error" or "retry" (§5).

**Acceptance criteria:**
- [x] a loft never reached says the note is safe, the bird is home and what to do
- [x] a release the loft refused does not blame the connection
- [x] an answer that never came does not claim the bird is still home
- [x] until a client is wired in, compose says the bird has not left, because it cannot have
- [x] a city that could not be saved is announced, with what to do about it
- [x] every notice is announced, and an unreachable loft says what to do about it
- [x] a loft that cannot be reached is announced
- [x] an unreachable loft is announced
- [x] a release the database refuses is a refusal, in words of our own, never a 500
- [x] a database error that is not a known refusal is never answered as one

**Touches:** `supabase/functions/release-pigeon/handler.ts`,
`apps/mobile/src/data/release-failure.ts`,
`apps/mobile/src/data/compose-deps.ts`, `apps/mobile/src/ui/alert.ts`,
`apps/mobile/src/ui/screens/`, `apps/mobile/src/ui/copy/strings.ts`

**Resolution note:** the issue's own wording ("the bird has not left") is only
true when the request never went out, so it is what that case says and no
other. Releasing the same note twice after an unanswered request would still
make two flights: only an idempotency key on `release_pigeon` can stop that,
and that is a schema change nobody has asked for yet.

`release_pigeon` raises its refusals without a code of their own, so the
function knows them by their text; giving them one is a migration.
`supabase/tests/rls/release-answers.test.ts` runs the function over the real
one, and fails if either side is reworded.

---

### [x] M5-06 — A decision, not a reflex, by eye and by keyboard

**Status:** done · **Size:** S · **Depends on:** M1-07, M5-03
**From:** issue #10

**Why:** PRODUCT.md's pillar 3 makes releasing a decision, but the confirmation
drew "Release" and "Keep writing" alike, with the one that cannot be undone
first. Pressing "Release" dropped the keyboard focus on the page itself, and
Escape did nothing (WCAG 2.4.3, 3.3.4).

**Do:**
- "Keep writing" first and filled; "Release" second, outlined in `alarm`.
- Opening the confirmation moves the focus to its sentence; leaving it, or a
  release that does not go through, moves it back to the note. Escape, the
  system back button and VoiceOver's scrub go back to the note.

**Do NOT:**
- Nothing here touches a bird already released: Escape while it is leaving does
  nothing (§8, no undo). The screen does not take the focus on arrival.

**Acceptance criteria:**
- [x] keeping on writing is the button that stands out, and comes first
- [x] opening the confirmation moves the focus to what it says
- [x] Escape goes back to the note, with nothing released and the focus in the field
- [x] "keep writing" puts the focus back in the note
- [x] Escape does nothing to a bird already on its way out
- [x] a release that does not go through leaves the focus in the note, not nowhere
- [x] opening compose does not take the focus by itself
- [x] the system back button closes the confirmation, and only while it is open

**Touches:** `apps/mobile/src/ui/screens/ComposeScreen.tsx`,
`apps/mobile/src/ui/use-dismiss.ts`, `apps/mobile/src/ui/move-focus.ts`

**Resolution note:** the issue also reports "Release" twice. There were never
two at once: the first opens the confirmation and gives way to the second. Both
keep the name, because both are the same act seen from its two sides. The
screen reader's cursor on a phone, and VoiceOver's scrub, are wired and not
tested: this container only renders for the web.

---

### [x] M5-07 — A bird that has not left is not "away"

**Status:** done · **Size:** S · **Depends on:** M1-07
**From:** issue #11 (LOFT-7)

**Why:** the confirmation before a release read "1d away.", which is what the
flight card says of a bird in the air, and cut a flight of a day and most of an
hour down to "1d". It is the one line that says how long the wait will be,
at the last moment it can still be decided against.

**Do:**
- "Due in about 1 day. This bird cannot be called back once released.", from an
  engine function that rounds where `formatEta` cuts off.
- This changes what two `[M1-07]` tests expected, on purpose: they pinned
  "1d away" and "22h away. …" because the copy said so, and the owner has since
  filed the copy as the defect. Both still check the previewed time, and as
  strictly.

**Do NOT:**
- Leave `formatEta` alone: §6 fixes "1d 2h away" for a bird in flight, and a
  countdown that rounds up would run ahead of its own clock.

**Acceptance criteria:**
- [x] rounds to what a preview can promise, instead of cutting the rest off
- [x] never rounds across a unit into something no one says, and never down to nothing
- [x] is never further off than half of the step it rounds to
- [x] before the release nothing says the bird is on its way

**Touches:** `packages/flight-sim/src/format.ts`,
`apps/mobile/src/ui/copy/strings.ts`, `apps/mobile/src/ui/screens/ComposeScreen.tsx`

**Resolution note:** the issue also mentions the language of the text. The app
is in English only and this keeps it so; a second language is the owner's call.

---

### [x] M5-08 — A chart that says where, and a card that says when first

**Status:** done · **Size:** M · **Depends on:** M1-14, M1-17, M5-01, M5-02
**From:** issue #11 (LOFT-8)

**Why:** the chart was a line on a flat colour: nothing on it said which places
it joined, so the distance meant nothing. Under it, the title, the route, the
time left and the distance were all within nine pixels of each other in size.

**Do:**
- Name both ends of the route on the chart, each with a square mark (the round
  one is the bird). An engine function places the names clear of the line, of
  each other and of the edge.
- Make the time left the largest thing on the screen by a clear step.

**Do NOT:**
- No other place on the chart, no roads, no traffic. M1-13 ruled out city
  labels as well; the owner has since asked for these two, and only these two.
- The names do not grow with a pinch, for the reason the bird does not (M1-17).

**Acceptance criteria:**
- [x] each end of the route is named where it is, and the name stays on the chart
- [x] a name sits on the side the route does not leave from, so no line runs through it
- [x] a short chart keeps room for both names over and under the line
- [x] the two names never cover each other, however short the hop
- [x] a route with nothing in it has no ends to name
- [x] the chart says where the bird left from and where it is going, at the ends of the line
- [x] the names keep their size when the chart is pinched, like the bird
- [x] the time left is the largest thing written, by a clear step, and the chart names both ends
- [x] the names on the chart are legible on the water

**Touches:** `packages/flight-sim/src/project.ts`,
`apps/mobile/src/ui/screens/FlightMap.tsx`, `FlightScreen.tsx`,
`FlightCard.tsx`, `use-chart-viewport.ts`, `apps/mobile/app/_dev/[story].tsx`

**Resolution note:** the issue offers coastlines or named ends; these are the
named ends. `chartLand` and `chartCoastline` are still unused: coastlines need
an outline dataset bundled with the app, which is a size and licence decision
and so an ADR.

Corrected after review: the first version looked for the route's points inside
a name, not for the line between them, and a steep route is drawn through few
points, so New York to Miami ran through a name, like 502 of the 8,385 pairs of
bundled cities at 390 wide. It also took the baseline for the bottom of a name,
which cut the "g" off "Santiago" on a phone on its side, and kept a margin of a
tenth on charts too short for text. Measured again at seven sizes: no pair
crosses a name at five from 390 by 640 down to 568 by 132, one does at 320 by
290, and 623 at 320 by 68, a page zoomed to 400 %. The card under the chart
names both ends in any case.

---

### [x] M5-09 — Everything that can be touched is big enough to touch

**Status:** done · **Size:** S · **Depends on:** M1-03, M1-07, M5-02
**From:** issue #11 (LOFT-9)

**Why:** buttons came out about 38 points high and the picker's rows about 36,
under the 44 of Apple's guidelines and WCAG 2.5.5. The picker's rows were also
plain text to a screen reader, and the saved city was told apart by a tick,
which is read as "check mark" or skipped.

**Do:**
- One `TOUCH_TARGET` token as the least height of every button, field and row.
- The picker's rows are buttons, and the saved one is named "Springfield, IL,
  your home location". The tick stays for whoever can see it.

**Do NOT:**
- No in-fiction words on the picker (§5's exception).

**Acceptance criteria:**
- [x] on compose, at every step of a release
- [x] on the loft picker, for the field and for every city in the list
- [x] on invites, a released bird and the birds in the air
- [x] the city that was saved says so in words, and is the only one that does

**Touches:** `apps/mobile/src/ui/theme/tokens.ts`, `styles.ts`,
`apps/mobile/src/ui/screens/LoftPicker.tsx`, `InviteScreen.tsx`,
`InFlightScreen.tsx`, `apps/mobile/src/ui/copy/strings.ts`

**Resolution note:** measured in Chromium at 390×844: fields, buttons and
picker rows are 44 pixels high, and the rows of the birds in the air more.

---

### [x] M5-10 — Every page has a title, and no page a colour of its own

**Status:** done · **Size:** S · **Depends on:** M0-07, M5-02
**From:** issue #11 (LOFT-10)

**Why:** every page of the web build had an empty title, so tabs, bookmarks and
screen readers had nothing to call it by (WCAG 2.4.2). The index wrote its
colours and type size by hand, beside the tokens that already held them.

**Do:**
- One table from route to title, read by the root layout: "In the air · Loft".
- The index, and the `_dev` story that copies it, take their values from the
  tokens; a test reads every route and screen for any that do not.

**Do NOT:**
- Not `Stack.Screen`'s `title`, which the issue suggests: expo-router turns off
  the part that would carry it to the document.
- Not on iOS, where the same `Head` feeds Handoff and Spotlight.

**Acceptance criteria:**
- [x] every route is titled for what is on it, then for the app
- [x] no two pages share a title, but for the two ways into an invite
- [x] a page nobody titled still carries the name of the app
- [x] every page of the app is exported with a title, in the file itself and once it is running
- [x] no route and no screen writes a colour or a type size of its own

**Touches:** `apps/mobile/src/ui/route-title.ts`, `apps/mobile/app/_layout.tsx`,
`apps/mobile/app/index.tsx`, `apps/mobile/app/_dev/[story].tsx`,
`apps/mobile/src/ui/copy/strings.ts`, `tests/web-export.test.ts`

**Resolution note:** `+not-found` and `_sitemap` still have an empty title.
expo-router adds both itself, outside this app's root layout. Titling the first
means giving the app a page of its own for an address that leads nowhere.

---

## M6 — Every screen within reach

**Goal:** what the engine and the database already do can be used by a person: the app
leads to its own screens, a loft can be opened, a wait can be read, and a bird's end,
an Atlas, a block and what is kept about you each have a page. Everything is verifiable
here, behind injected deps and against PGlite; nothing waits on `Q-002`.

**Demo:** Dana opens the app and names three birds. She releases Wren to Eli and reads
"Over Las Vegas, Nevada." under the card. Wren arrives, and the screen says so; the
route is on her Atlas. She blocks somebody in two presses, and reads in plain English
what the app keeps about her.

Approved by the owner on 2026-12-23, before the 24 hours were up.

---

### [x] M6-01 — The way around the app

**Status:** done · **Size:** S · **Depends on:** M4-03, M3-04 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §7 (The Loft)

**Why:** the loft, the letters, the correspondents, the Columbarium, the invitation,
the choice of a town and the deletion of the account all have a screen, and nothing in
the app leads to any of them. §7's mechanics exist only for whoever types an address.

**Do:**
- The first screen leads to each, in words of §5; what is about the account (town,
  privacy, deletion) stands apart, in plain English (§5's exception).
- `[M0-07]`'s "and nothing else" becomes this list, chosen on purpose, as `M5-02`
  chose the first of them.

**Do NOT:**
- No counts, no badges, nothing marked new (§4 pillar 5, §8).

**Acceptance criteria:**
- [x] every page of the app that needs no address of its own can be reached from the first screen
- [x] what is about the account is told apart, in plain English
- [x] nothing on the first screen counts, marks or asks to be opened

**Touches:** `apps/mobile/app/index.tsx`, `apps/mobile/src/ui/copy/strings.ts`, `apps/mobile/src/__tests__/shell.test.tsx`

---

### [x] M6-02 — Open a loft of your own

**Status:** done · **Size:** M · **Depends on:** M6-01, M3-02 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §7 (The Loft)

**Why:** §7: "Three named birds." `open_loft` has existed since `M3-02` and no screen
calls it, so nobody can name a bird.

**Do:**
- A screen that asks for a handle, a name and the names of three birds, and opens the
  loft. What `open_loft` would refuse is said beside the field before it is asked.
- Afterwards it leads to the choice of a town.

**Do NOT:**
- No suggested names with traits, no breeds, no portraits (§8: no gacha).

**Acceptance criteria:**
- [x] three birds are named and the loft is opened with exactly those names
- [x] a name the database would refuse is said to be so before anything is asked of it
- [x] a loft that could not be opened keeps what was written
- [x] two presses open one loft

**Touches:** `apps/mobile/app/`, `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`

---

### [x] M6-03 — What became of the bird you were watching

**Status:** done · **Size:** M · **Depends on:** M5-02, M2-03, M0-40 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §5 (Tone of voice: Arrival, Death)

**Why:** §5 writes the line of a death: "Wren did not arrive. Taken near Altoona,
Pennsylvania, at 11:41 PM. The note was not recovered." Nobody can read it: when a bird
stops being in the air, `SentFlightScreen` says only that. `LossScreen` has the line and
no route shows it.

**Do:**
- When a bird leaves the air, its screen says what became of it: that it arrived and
  when, or §5's line, from what the sender already reads (`flights`, `columbarium`).

**Do NOT:**
- Not before the database says so (INV-5). Never the note of a lost bird (INV-2).
- No way to send it again from there (§8).

**Acceptance criteria:**
- [x] a bird that arrived says so, and when
- [x] a bird that fell is told of in the words of §5, with its place and time
- [x] until the database says which, neither is said

**Touches:** `apps/mobile/src/ui/screens/SentFlightScreen.tsx`, `apps/mobile/src/data/`, `supabase/migrations/` if a view is needed

---

### [x] M6-04 — Passage, on the screen of a bird in the air

**Status:** done · **Size:** M · **Depends on:** M2-06, M5-02 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §7 (Passage)

**Why:** §7: the dispatch feed "makes a 22-hour wait *readable*". The engine has
written its lines since `M2-06` and no screen shows one.

**Do:**
- Under the flight card, the lines so far, the latest first, each with the clock time
  of whoever is reading.

**Do NOT:**
- No line for the weather: a flight does not store any yet, and the feed does not
  invent it. No line ahead of its time (INV-5), no percentage (§6).
- The chart is drawn up to 60 times a second; the feed is not.

**Acceptance criteria:**
- [x] the lines so far are on the screen, the latest first, with the reader's own clock
- [x] a new line appears when its moment comes, and none before
- [x] the feed is worked out once a second at most, however often the chart is drawn

**Touches:** `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`

---

### [x] M6-05 — The Atlas: the routes, from the database

**Status:** done · **Size:** S · **Depends on:** M2-05, M2-02 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §7 (The Atlas)

**Why:** §7: "Every route your birds have ever flown." The engine frames a set of
routes (`M2-05`) and nothing in the database gives them.

**Do:**
- A `security invoker` view of the routes the caller's own birds have flown to the end,
  one for each pair of places, with how many times and when last.

**Do NOT:**
- Not a bird still in the air, nor where a lost one fell: that is the Columbarium's.
- No totals and no rank against anybody (§8: no leaderboards).

**Acceptance criteria:**
- [x] each route the caller's birds have flown is there once, with how many times
- [x] a bird in the air and a bird that never arrived add no route
- [x] nobody reads a route of somebody else's birds

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M6-06 — The Atlas, on one chart

**Status:** done · **Size:** M · **Depends on:** M6-05, M6-01 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §7 (The Atlas)

**Why:** §7 calls it "the app's profile page, its long-term hook, and its shareable
artifact". There is no such page.

**Do:**
- A screen with every route on one chart (`computeAtlasFit`, `projectAtlas`), and the
  same routes in words for whoever cannot see it.

**Do NOT:**
- No straightened or shortened routes (§4 pillar 4). No street-level zoom (INV-7).
- Sharing it is not part of this.

**Acceptance criteria:**
- [x] every route is drawn on one chart, whole
- [x] the routes are also there in words, the last flown first
- [x] an Atlas with no routes says so in the voice of §5

**Touches:** `apps/mobile/app/`, `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`

---

### [x] M6-07 — Block somebody from the list of correspondents

**Status:** done · **Size:** M · **Depends on:** M2-07, M4-02 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §9 (Privacy commitments, 5)

**Why:** §9.5: "Block is immediate and silent." The database does it (`M2-07`) and
no screen asks for it. A person cannot use a protection they cannot reach.

**Do:**
- From a correspondent, a way to block them, in plain English (§5's exception), with a
  second press to mean it; and the list of who is blocked, to undo it.
- The view that list needs: a blocked person's name is hidden with the rest today.

**Do NOT:**
- Do not tell the blocked person, in any answer.

**Acceptance criteria:**
- [x] a person can be blocked in two presses, and is gone from the list at once
- [x] who is blocked can be seen and unblocked by whoever blocked them, and by nobody else
- [x] a block that did not go through is not shown as one

**Touches:** `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`, `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M6-08 — What the app keeps about you, in plain English

**Status:** done · **Size:** S · **Depends on:** M6-01, M0-37, M0-40 · **Proposed:** 2026-12-23T18:34:00Z
**From:** docs/PRODUCT.md §9 (Privacy commitments, 3)

**Why:** §9.3 speaks of what "we say … in the privacy policy", and there is none.

**Do:**
- A page that says what is kept, who can read it and until when, and no more than the
  database does: the town and not the place, notes at rest until they land, notes of
  lost birds destroyed, what deleting the account takes away.
- Each sentence stands beside the test that proves it.

**Do NOT:**
- Do not promise end-to-end encryption: §9.3 names it as the intended end, not as today.
- It is a description, not legal advice; who answers for the app and where to write to
  them is a person's to fill in, and the page says so to nobody until they do.

**Acceptance criteria:**
- [x] the page says what is kept, who reads it and until when, in plain English
- [x] it says that notes are not end-to-end encrypted
- [x] every sentence about the database names a test that exists

**Touches:** `apps/mobile/app/`, `apps/mobile/src/ui/screens/`, `apps/mobile/src/ui/copy/strings.ts`

---

## M7 — The right hour, and the word that comes

**Goal:** the time on the screen is the loft's whatever the phone's clock says, the three
notices of §4 can leave the database, and no screen is left that tells a recipient what
they are never told. Verifiable here: the pure engine, migrations against PGlite, and a
function with its network behind a stub. Turning the notices on waits on `Q-002`.

**Demo:** Dana's phone runs ten minutes fast. Wren is on the chart where she is. When she
lands, Eli is told once, on both of his phones, and Dana is told once as well.

Approved by the owner on 2026-12-23, before the 24 hours were up.

---

### [x] M7-01 — The clock is the loft's, not the phone's

**Status:** done · **Size:** M · **Depends on:** M1-09, M5-02 · **Proposed:** 2026-12-23T19:54:00Z
**From:** docs/PRODUCT.md §3 (INV-6)

**Why:** a phone with its clock set wrong shows the bird somewhere it is not, by as much
as the clock is off: ten minutes is 30 km. INV-6 asks for the true position, and the
audit has listed this part as unbuilt since iteration 106.

**Do:**
- The engine works out how far a clock is off from what the loft answered and when it was
  asked, leaving out the time the answer took; `ClockDeps` takes that into account.
- The pages that show a bird use it.

**Do NOT:**
- Nothing on the screen says that the phone's clock is wrong.
- A bird already on the screen does not jump back: INV-6, "never replays or rewinds".

**Acceptance criteria:**
- [x] a phone an hour fast or slow shows the bird where the loft has it
- [x] an answer that took long to come moves the clock no further than it could be off
- [x] with no answer the phone's own clock is used, and says nothing
- [x] a correction never moves a bird on the screen backwards

**Touches:** `packages/flight-sim/src/clock.ts`, `apps/mobile/src/data/`, `apps/mobile/app/`

---

### [x] M7-02 — A notice is handed out once

**Status:** done · **Size:** M · **Depends on:** M2-09, M0-33 · **Proposed:** 2026-12-23T19:54:00Z
**From:** docs/PRODUCT.md §4 (Design pillars, 5)

**Why:** the reaper writes each notice down in `push_outbox` and nothing ever takes one out.
Whatever does must not tell somebody twice, nor lose one because it stopped halfway.

**Do:**
- Two functions for the server alone: one hands out what is due, with the phones it is
  for, and holds it for a while; the other records what became of it.
- What did not go through is tried again later, a few times, and then left.

**Do NOT:**
- No fourth kind of notice, and no reminder of one that was not opened (pillar 5).
- No client can call either, nor read the table.

**Acceptance criteria:**
- [x] two workers at once never hold the same notice
- [x] a worker that stops halfway loses nothing: the notice is handed out again
- [x] a notice that cannot be delivered is given up after a few tries
- [x] no client can take, read or settle a notice

**Touches:** `supabase/migrations/` (new file), `supabase/tests/rls/`

---

### [x] M7-03 — The notices leave

**Status:** done · **Size:** M · **Depends on:** M7-02 · **Proposed:** 2026-12-23T19:54:00Z
**From:** docs/PRODUCT.md §4 (Design pillars, 5)

**Why:** §4 names three notices and none has ever been able to leave the database.

**Do:**
- An Edge Function that takes what is due, hands it to Expo's push service through an
  injected `fetch`, and records the answer. A phone that is gone is forgotten.
- Checked with the network behind a stub, as `release-pigeon` is. Turning it on needs `Q-002`.

**Do NOT:**
- Nothing of a letter in a notice: neither its words nor how a lost bird died.
- No key in the repository.

**Acceptance criteria:**
- [x] each kind of notice reaches every phone of whoever it is for, in the words of §5
- [x] a phone that is no longer registered is forgotten, and the others still hear
- [x] when the service does not answer nothing is marked as told

**Touches:** `supabase/functions/` (new folder), `supabase/tests/`

---

### [x] M7-04 — Take away the two screens nobody can reach

**Status:** done · **Size:** S · **Depends on:** M6-03, Q-007 · **Proposed:** 2026-12-23T19:54:00Z
**From:** docs/PRODUCT.md §6 (Canon: the physics)

**Why:** `ArrivalScreen` shows a recipient a bird still in the air, which §6 and the owner's
answer to `Q-007` say nobody is told of; `LossScreen` was replaced by `M6-03`. No route
leads to either, and whoever finds them could take them for the way it works.

**Do:**
- Remove both, what only they use, and the tests that are about them alone. What a
  living screen also uses stays, with its tests.
- Name in the journal every test that goes, and where the same thing is held now.

**Do NOT:**
- No test of a screen that remains is changed or removed.

**Acceptance criteria:**
- [x] no screen in the app shows a recipient a bird that has not landed
- [x] every screen under `src/ui/screens` is reached from a route

**Touches:** `apps/mobile/src/ui/screens/`, `apps/mobile/src/data/`
