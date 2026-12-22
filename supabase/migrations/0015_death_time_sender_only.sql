-- ─────────────────────────────────────────────────────────────────────────────
-- 0015 — a lost bird's time of death is the sender's alone (M3-01)
--
-- PRODUCT.md §6: death visibility is "sender only". M0-22 kept the `death`
-- event from the recipient, but the reaper also stamped the moment of death on
-- two rows the recipient reads: `flights.landed_at` (0010's column grant) and
-- `messages.lost_at` (0003's `messages_select`). A bird's position is a pure
-- function of its route and the time (INV-3), so that moment is the place it
-- fell, too.
--
-- A dead bird never landed, so only a delivered one gets `landed_at` (still
-- from resolve_at, never now()). `messages.lost_at` is no longer written. The
-- sender keeps the moment in their own loft: `pigeons.died_at`, readable only
-- by its owner, which is where the Columbarium already reads it.
--
-- Out of scope, and Q-007's: whether the recipient sees `outcome = 'lost'` at
-- all, and the minute the reaper flips it (a recipient polling every minute
-- still learns roughly when).
--
-- Forward-only: 0006's body is restated with two changes, marked below.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.resolve_due_flights(batch integer default 500)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  with due as (
    select f.id
      from flights f
     where f.status = 'in_flight'
       and f.resolve_at <= now()
     order by f.resolve_at
     limit batch
       for update skip locked          -- safe under overlapping cron ticks
  ),
  resolved as (
    update flights f
       set status = case when s.planned_outcome = 'delivered'
                         then 'arrived'::flight_status
                         else 'lost'::flight_status end,
           outcome = s.planned_outcome,   -- the secret becomes public HERE
           -- A dead bird never landed. Its moment is the sender's alone (pigeons.died_at).
           landed_at = case when s.planned_outcome = 'delivered' then f.resolve_at end
      from flight_secrets s
     where s.flight_id = f.id
       and f.id in (select id from due)
    returning f.id, f.message_id, f.sender_id, f.recipient_id, f.pigeon_id,
              f.outcome, f.resolve_at, f.distance_km
  ),
  stamped as (
    update messages m
       set delivered_at = case when r.outcome = 'delivered' then r.resolve_at end
      from resolved r
     where m.id = r.message_id
    returning m.id
  ),
  -- The note was not recovered. The fiction and the retention policy agree,
  -- so we hard-delete rather than tombstone.
  destroyed as (
    delete from message_bodies b
     using resolved r
     where b.message_id = r.message_id
       and r.outcome = 'died'
    returning b.message_id
  ),
  birds as (
    update pigeons p
       set in_flight = false,
           is_alive  = (p.is_alive and r.outcome = 'delivered'),
           died_at   = coalesce(p.died_at, case when r.outcome = 'died' then r.resolve_at end),
           death_flight_id = coalesce(p.death_flight_id, case when r.outcome = 'died' then r.id end),
           flights_completed = p.flights_completed
                             + case when r.outcome = 'delivered' and p.is_alive then 1 else 0 end,
           distance_flown_km = p.distance_flown_km
                             + case when r.outcome = 'delivered' and p.is_alive then r.distance_km else 0 end
      from resolved r
     where p.id = r.pigeon_id
    returning p.id
  ),
  queued as (
    insert into push_outbox (user_id, kind, title, body, data)
    select r.recipient_id,
           'arrived',
           'A pigeon has arrived',
           'It carried something for you.',
           jsonb_build_object('flight_id', r.id)
      from resolved r
     where r.outcome = 'delivered'
    union all
    -- Only the sender ever learns a lost message existed. The recipient is
    -- never told, which is the cruelty that makes the loss real — and which is
    -- also why the body can be destroyed with no downstream obligation.
    select r.sender_id,
           'lost',
           'Your pigeon did not arrive',
           'The note was not recovered.',
           jsonb_build_object('flight_id', r.id)
      from resolved r
     where r.outcome = 'died'
    returning id
  )
  select count(*) into v_count from resolved;

  return v_count;
end;
$$;


revoke all on function public.resolve_due_flights from public, anon, authenticated;

-- Rows an earlier reaper already stamped.
update flights  set landed_at = null where outcome = 'died' and landed_at is not null;
update messages set lost_at   = null where lost_at is not null;
