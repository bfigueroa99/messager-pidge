-- ─────────────────────────────────────────────────────────────────────────────
-- 0022 — a bird is unavailable until it has flown home (M2-02)
--
-- PRODUCT.md §7, The Loft: on arrival a bird rests, then flies home the same
-- distance, unavailable until it lands, at half the hazard. Until now the
-- reaper freed a bird the instant it arrived.
--
-- The way home is planned with the way out, at release (INV-4), and waits in
-- the vault: `flight_secrets.home_*`. When the reaper resolves an arrival it
-- copies the two public moments, when the bird sets off and when it is due, to
-- the bird itself. `pigeons` is readable only by its owner (0003), so the
-- recipient has nowhere to see the way home, and a bird that will fall on it
-- looks like any other until it does (INV-5).
--
-- `home_resolve_at` is the reaper's queue: when the way home ends, null once it
-- has.
--
-- `release_pigeon` takes seven more arguments. It is dropped and created, not
-- replaced: another signature would be a second function beside the old one.
-- A caller that does not send them can no longer release a bird that arrives.
-- Its body is 0006's and the reaper's is 0015's, with these changes and no other.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

alter table pigeons
  add column home_departs_at timestamptz,
  add column due_home_at     timestamptz,
  add constraint pigeons_way_home_is_whole
    check ((home_departs_at is null) = (due_home_at is null) and due_home_at > home_departs_at);

alter table flight_secrets
  add column home_departs_at timestamptz,
  add column home_arrives_at timestamptz,
  add column home_resolve_at timestamptz,
  add column home_outcome    flight_outcome,
  add column home_death_lat  double precision,
  add column home_death_lon  double precision,
  add column home_cause      death_cause;

create index flight_secrets_home_due_idx on flight_secrets (home_resolve_at) where home_resolve_at is not null;

drop function public.release_pigeon;

create function public.release_pigeon(
  p_conversation_id uuid,
  p_sender_id       uuid,
  p_recipient_id    uuid,
  p_body            text,
  p_origin_lat      double precision,
  p_origin_lon      double precision,
  p_dest_lat        double precision,
  p_dest_lon        double precision,
  p_distance_km     double precision,
  p_bearing_deg     double precision,
  p_speed_kmh       double precision,
  p_duration_ms     bigint,
  p_seed            bigint,
  p_outcome         flight_outcome,
  p_death_fraction  double precision default null,
  p_death_lat       double precision default null,
  p_death_lon       double precision default null,
  p_cause           death_cause default null,
  p_pigeon_id       uuid default null,
  p_sim_version     integer default 1,
  p_home_rest_ms        bigint default null,
  p_home_duration_ms    bigint default null,
  p_home_outcome        flight_outcome default null,
  p_home_death_fraction double precision default null,
  p_home_death_lat      double precision default null,
  p_home_death_lon      double precision default null,
  p_home_cause          death_cause default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_departs   timestamptz := now();   -- the server owns the clock, not the caller
  v_arrives   timestamptz;
  v_death_at  timestamptz;
  v_resolve   timestamptz;
  v_message   uuid;
  v_flight    uuid;
  v_pigeon    pigeons;
  v_home_departs timestamptz;
  v_home_arrives timestamptz;
  v_home_resolve timestamptz;
begin
  if p_outcome not in ('delivered', 'died') then
    raise exception 'release_pigeon: outcome must be resolved at release time';
  end if;

  if p_pigeon_id is not null then
    -- Lock the bird for the rest of this transaction. Without the lock, two
    -- concurrent releases of the same pigeon could both read `in_flight =
    -- false` and both pass, which is exactly the "same bird carries two
    -- flights at once" defect this migration exists to close.
    select * into v_pigeon from pigeons where id = p_pigeon_id for update;

    if not found then
      raise exception 'release_pigeon: no such pigeon';
    end if;
    if v_pigeon.owner_id <> p_sender_id then
      raise exception 'release_pigeon: that pigeon does not belong to the sender';
    end if;
    if v_pigeon.in_flight then
      raise exception 'release_pigeon: that pigeon is already in the air';
    end if;
    if not v_pigeon.is_alive then
      raise exception 'release_pigeon: that pigeon is dead';
    end if;
    -- Not `due_home_at > now()`: a bird that fell on the way home stays "due"
    -- until the reaper says so, and must not leave again in between.
    if v_pigeon.due_home_at is not null then
      raise exception 'release_pigeon: that pigeon has not flown home yet';
    end if;
  end if;

  v_arrives := v_departs + make_interval(secs => p_duration_ms / 1000.0);

  if p_outcome = 'died' then
    if p_death_fraction is null then
      raise exception 'release_pigeon: a doomed bird needs a death fraction';
    end if;
    v_death_at := v_departs + make_interval(secs => (p_duration_ms * p_death_fraction) / 1000.0);
    v_resolve  := v_death_at;
  else
    v_resolve  := v_arrives;
  end if;

  -- A bird that will arrive has its whole way home decided now (INV-4).
  if p_pigeon_id is not null and p_outcome = 'delivered' then
    if p_home_rest_ms is null or p_home_duration_ms is null
       or p_home_outcome is null or p_home_outcome not in ('delivered', 'died')
       or (p_home_outcome = 'died' and p_home_death_fraction is null) then
      raise exception 'release_pigeon: a bird that arrives needs its way home';
    end if;
    v_home_departs := v_arrives + make_interval(secs => p_home_rest_ms / 1000.0);
    v_home_arrives := v_home_departs + make_interval(secs => p_home_duration_ms / 1000.0);
    v_home_resolve := case when p_home_outcome = 'died'
      then v_home_departs + make_interval(secs => (p_home_duration_ms * p_home_death_fraction) / 1000.0)
      else v_home_arrives end;
  end if;

  insert into messages (conversation_id, sender_id, created_at)
       values (p_conversation_id, p_sender_id, v_departs)
    returning id into v_message;

  insert into message_bodies (message_id, body) values (v_message, p_body);

  insert into flights (
    message_id, sender_id, recipient_id, pigeon_id,
    origin_lat, origin_lon, dest_lat, dest_lon,
    distance_km, initial_bearing_deg,
    departs_at, arrives_at, resolve_at,
    effective_speed_kmh, status, outcome, seed, sim_version
  ) values (
    v_message, p_sender_id, p_recipient_id, p_pigeon_id,
    p_origin_lat, p_origin_lon, p_dest_lat, p_dest_lon,
    p_distance_km, p_bearing_deg,
    v_departs, v_arrives, v_resolve,
    p_speed_kmh, 'in_flight', 'pending',   -- 'pending' in public, truth in the vault
    p_seed, p_sim_version
  ) returning id into v_flight;

  insert into flight_secrets (
    flight_id, planned_outcome, death_at, death_fraction, death_lat, death_lon, cause,
    home_departs_at, home_arrives_at, home_resolve_at, home_outcome,
    home_death_lat, home_death_lon, home_cause
  ) values (
    v_flight, p_outcome, v_death_at, p_death_fraction, p_death_lat, p_death_lon, p_cause,
    v_home_departs, v_home_arrives, v_home_resolve,
    case when v_home_departs is not null then p_home_outcome end,
    case when v_home_departs is not null then p_home_death_lat end,
    case when v_home_departs is not null then p_home_death_lon end,
    case when v_home_departs is not null then p_home_cause end
  );

  if p_pigeon_id is not null then
    update pigeons set in_flight = true where id = p_pigeon_id;
  end if;

  return v_flight;
end;
$$;

revoke all on function public.release_pigeon from public, anon, authenticated;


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

-- A bird that fell on the way home fell on the same route flown the other way,
-- so the view turns it round: the client still places the death at
-- (died_at − departs_at) / (arrives_at − departs_at) of the way (0012).
create or replace view public.columbarium
  with (security_invoker = true)
as
select p.id               as pigeon_id,
       p.name,
       p.acquired_at,
       p.died_at,
       p.distance_flown_km,
       p.death_flight_id,
       case when p.due_home_at is null then f.origin_lat   else f.dest_lat     end as origin_lat,
       case when p.due_home_at is null then f.origin_lon   else f.dest_lon     end as origin_lon,
       case when p.due_home_at is null then f.dest_lat     else f.origin_lat   end as dest_lat,
       case when p.due_home_at is null then f.dest_lon     else f.origin_lon   end as dest_lon,
       case when p.due_home_at is null then f.origin_label else f.dest_label   end as origin_label,
       case when p.due_home_at is null then f.dest_label   else f.origin_label end as dest_label,
       coalesce(p.home_departs_at, f.departs_at) as departs_at,
       coalesce(p.due_home_at, f.arrives_at)     as arrives_at
  from pigeons p
  left join flights f on f.id = p.death_flight_id
 where not p.is_alive
   and p.owner_id = (select auth.uid());
