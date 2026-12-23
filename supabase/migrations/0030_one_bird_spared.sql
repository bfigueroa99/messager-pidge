-- ─────────────────────────────────────────────────────────────────────────────
-- 0030 — only one bird is ever spared (M0-41)
--
-- PRODUCT.md §6: a person's "first-ever flight never dies". That was asked of the
-- `flights` table, which since 0026 forgets the flights to a deleted account: whoever
-- wrote only to them was a beginner again. And two releases planned at the same time
-- both found no flight.
--
-- One bit on the sender remembers it, and `release_pigeon` is where it is decided.
-- The function is the one of 0022 with one argument and one statement more; it is
-- dropped and created because its arguments change. A release function deployed before
-- this migration goes on working: the argument defaults to false.
--
-- No client reads or writes the bit: 0019 and 0025 grant `profiles` column by column.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.profiles add column has_released boolean not null default false;

update public.profiles p
   set has_released = true
 where exists (select 1 from public.flights f where f.sender_id = p.id)
    or exists (select 1 from public.pigeons b
                where b.owner_id = p.id and (b.flights_completed > 0 or not b.is_alive));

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
  p_home_cause          death_cause default null,
  p_first_ever          boolean default false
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

  -- Whoever is second waits here for the first to commit, and then finds nothing
  -- to update. After every other refusal, and undone with the rest if the release
  -- fails, so that a bird that did not leave spends nothing.
  update profiles set has_released = true where id = p_sender_id and not has_released;
  if p_first_ever and not found then
    raise exception 'release_pigeon: not the first bird';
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

-- A new function is executable by everyone until this line.
revoke all on function public.release_pigeon from public, anon, authenticated;
grant execute on function public.release_pigeon to service_role;
