-- ─────────────────────────────────────────────────────────────────────────────
-- 0027 — both people are told when a pigeon lands (M2-09, Q-007)
--
-- PRODUCT.md §4, pillar 5: "your pigeon arrived, your pigeon did not, and a pigeon
-- is arriving for you." The owner's answer to Q-007 is (c): the third is told when
-- the bird lands, not when it leaves, because at release it would announce a letter
-- that may be lost (§6), or give the fate away (INV-5).
--
-- So the first is the sender's, whose pigeon it is, and until now nobody sent it.
--
-- The reaper's body is 0022's with that notice and no other change.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.resolve_due_flights(batch integer default 500)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_home  integer;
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
              f.outcome, f.resolve_at, f.distance_km,
              s.home_departs_at, s.home_arrives_at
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
           -- Not free: it rests, then flies home (PRODUCT.md §7). Null for a bird
           -- released before this migration, which is home the moment it lands.
           home_departs_at = case when r.outcome = 'delivered' and p.is_alive then r.home_departs_at end,
           due_home_at     = case when r.outcome = 'delivered' and p.is_alive then r.home_arrives_at end,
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
    -- To the sender whether or not the recipient has blocked them: `lost` or
    -- silence would tell them (§9.5).
    select r.sender_id,
           'arrived',
           'Your pigeon arrived',
           'The note was handed over.',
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

  -- Then the birds on their way home. A statement of its own, so that after an
  -- outage it sees the arrivals the one above has just written.
  with due as (
    select s.flight_id, s.home_resolve_at as ended_at
      from flight_secrets s
     where s.home_resolve_at <= now()
       and exists (select 1 from flights f where f.id = s.flight_id and f.status = 'arrived')
     order by s.home_resolve_at
     limit batch
       for update skip locked
  ),
  ended as (
    update flight_secrets s
       set home_resolve_at = null
      from due
     where s.flight_id = due.flight_id
    returning s.flight_id, s.home_outcome, due.ended_at
  ),
  -- Nothing is queued: PRODUCT.md §4 has three notifications and this is none of
  -- them. The note arrived; only the bird's owner can see that the bird did not.
  birds as (
    update pigeons p
       set is_alive  = (e.home_outcome = 'delivered'),
           died_at   = case when e.home_outcome = 'died' then e.ended_at end,
           death_flight_id = case when e.home_outcome = 'died' then e.flight_id end,
           -- Kept on a bird that fell: they say which way it was flying (columbarium).
           home_departs_at = case when e.home_outcome = 'died' then p.home_departs_at end,
           due_home_at     = case when e.home_outcome = 'died' then p.due_home_at end,
           distance_flown_km = p.distance_flown_km
                             + case when e.home_outcome = 'delivered' then f.distance_km else 0 end
      from ended e
      join flights f on f.id = e.flight_id
     where p.id = f.pigeon_id
       and p.is_alive
    returning p.id
  )
  select count(*) into v_home from ended;

  return v_count + v_home;
end;
$$;

revoke all on function public.resolve_due_flights from public, anon, authenticated;
