-- ─────────────────────────────────────────────────────────────────────────────
-- 0013 — block is immediate and silent (M2-07)
--
-- PRODUCT.md §9.5: "Blocked senders' birds are simply never seen again, and
-- the sender is not told."
--
-- A block hides, from the blocker only, everything the blocked person ever
-- sent them: messages, flights, bodies and flight events — past ones
-- included, from the moment the row exists. It is enforced with RESTRICTIVE
-- policies, which Postgres ANDs onto the permissive ones already in place, so
-- no merged policy is rewritten (forward-only) and every earlier rule still
-- holds. Nothing the blocked sender can see changes: every check is keyed on
-- the *viewer* being the blocker, and the sender cannot read the block.
-- Their birds are not destroyed, and they are not told.
--
-- The reaper still resolves a blocked sender's flight exactly as before (the
-- sender sees it arrive); a trigger on push_outbox drops the push addressed
-- to the blocker, so the bird lands without a word.
-- ─────────────────────────────────────────────────────────────────────────────

create table public.blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

create policy blocks_select_own on public.blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()));

create policy blocks_insert_own on public.blocks
  for insert to authenticated
  with check (blocker_id = (select auth.uid()));

create policy blocks_delete_own on public.blocks
  for delete to authenticated
  using (blocker_id = (select auth.uid()));

revoke all on public.blocks from public, anon, authenticated;
grant select, insert, delete on public.blocks to authenticated;

-- Has the viewer blocked this person? Invoker rights: it reads only the
-- viewer's own block rows, which blocks_select_own already allows.
create or replace function public.blocked_by_me(p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
     where b.blocker_id = (select auth.uid())
       and b.blocked_id = p_user
  );
$$;

create policy messages_hide_blocked on messages
  as restrictive for select to authenticated
  using (not public.blocked_by_me(sender_id));

create policy flights_hide_blocked on flights
  as restrictive for select to authenticated
  using (not public.blocked_by_me(sender_id));

-- Bodies and events name their sender only through messages / flights.
-- Those lookups must see the row even after RLS has hidden it from the
-- blocker, or `not exists` would always be true and these policies would
-- hide nothing on their own. Hence definer-rights helpers, each keyed on the
-- viewer (`(select auth.uid())`) and answering only about the viewer's block.
create or replace function public.message_sender_blocked_by_me(p_message_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.messages m
      join public.blocks b on b.blocked_id = m.sender_id
     where m.id = p_message_id
       and b.blocker_id = (select auth.uid())
  );
$$;

create or replace function public.flight_sender_blocked_by_me(p_flight_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.flights f
      join public.blocks b on b.blocked_id = f.sender_id
     where f.id = p_flight_id
       and b.blocker_id = (select auth.uid())
  );
$$;

revoke all on function public.message_sender_blocked_by_me from public, anon;
revoke all on function public.flight_sender_blocked_by_me from public, anon;
grant execute on function public.message_sender_blocked_by_me to authenticated;
grant execute on function public.flight_sender_blocked_by_me to authenticated;

create policy bodies_hide_blocked on message_bodies
  as restrictive for select to authenticated
  using (not public.message_sender_blocked_by_me(message_id));

create policy events_hide_blocked on flight_events
  as restrictive for select to authenticated
  using (not public.flight_sender_blocked_by_me(flight_id));

-- `flight_delivered_to_recipient` (0007) is a definer-rights RPC: a blocker
-- holding an old flight id could ask it whether the blocked sender's bird
-- arrived. Redefined in full with the block excluded.
create or replace function public.flight_delivered_to_recipient(p_flight_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.flights f
      join public.flight_secrets s on s.flight_id = f.id
     where f.id = p_flight_id
       and f.recipient_id = (select auth.uid())
       and f.arrives_at <= now()
       and s.planned_outcome = 'delivered'
       and not exists (
         select 1 from public.blocks b
          where b.blocker_id = f.recipient_id
            and b.blocked_id = f.sender_id
       )
  );
$$;

-- The reaper (and anything after it) queues pushes as the database owner,
-- with no viewer. Drop any push to a flight's recipient whose sender that
-- recipient has blocked. The sender's own pushes are untouched.
create or replace function public.drop_push_from_blocked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
      from public.flights f
      join public.blocks b on b.blocker_id = f.recipient_id and b.blocked_id = f.sender_id
     where f.id::text = new.data ->> 'flight_id'   -- no cast: a malformed id must not abort the reaper
       and f.recipient_id = new.user_id
  ) then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.drop_push_from_blocked from public, anon, authenticated;

create trigger push_outbox_drop_blocked
  before insert on push_outbox
  for each row execute function public.drop_push_from_blocked();
