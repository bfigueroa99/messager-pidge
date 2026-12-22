-- ─────────────────────────────────────────────────────────────────────────────
-- 0012 — the Columbarium (M2-03)
--
-- PRODUCT.md §7: "a quiet list of every bird you have lost: name, dates,
-- lifetime miles, and where it fell. The note is never shown, not even to the
-- sender."
--
-- A security-invoker view, so the caller's own RLS decides what it returns:
-- `pigeons_select_own` limits it to the caller's birds, and `flights_select`
-- plus the column grants of 0010 limit what it can say about the fatal
-- flight. It carries the route and the time of death, never the place: the
-- client derives that with the engine (INV-3, one implementation), from the
-- fraction (died_at − departs_at) / (arrives_at − departs_at).
--
-- Nothing here reads message_bodies, flight_secrets, the cause or the seed.
-- A lost note is already destroyed by the reaper; this view could not show
-- it if it tried.
-- ─────────────────────────────────────────────────────────────────────────────

create view public.columbarium
  with (security_invoker = true)
as
select p.id               as pigeon_id,
       p.name,
       p.acquired_at,
       p.died_at,
       p.distance_flown_km,
       p.death_flight_id,
       f.origin_lat,
       f.origin_lon,
       f.dest_lat,
       f.dest_lon,
       f.origin_label,
       f.dest_label,
       f.departs_at,
       f.arrives_at
  from pigeons p
  left join flights f on f.id = p.death_flight_id
 where not p.is_alive
   and p.owner_id = (select auth.uid());

revoke all on public.columbarium from public, anon, authenticated;
grant select on public.columbarium to authenticated;
