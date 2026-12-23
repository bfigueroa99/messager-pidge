-- ─────────────────────────────────────────────────────────────────────────────
-- 0034 — the routes the caller's birds have flown (M6-05)
--
-- PRODUCT.md §7, The Atlas: "Every route your birds have ever flown, on one chart."
-- One row for each route, from one place to another, with how many birds arrived by
-- it and when the last one did. The way back is a route of its own: somebody who has
-- moved has flown both.
--
-- `outcome` is 'pending' until the reaper settles a flight, so a bird in the air is
-- not here and nothing says how it will end (INV-5). One that fell never is: where it
-- fell is the Columbarium's (0012).
--
-- `security_invoker`: `flights_select` decides the rest, and `sender_id` leaves out the
-- birds other people sent here.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create view public.atlas
  with (security_invoker = true)
as
select f.origin_lat,
       f.origin_lon,
       f.dest_lat,
       f.dest_lon,
       -- What the two places were called the last time.
       (array_agg(f.origin_label order by f.landed_at desc, f.id))[1] as origin_label,
       (array_agg(f.dest_label order by f.landed_at desc, f.id))[1] as dest_label,
       count(*)::integer as times_flown,
       max(f.landed_at) as last_flown_at
  from flights f
 where f.sender_id = (select auth.uid())
   and f.outcome = 'delivered'
 group by f.origin_lat, f.origin_lon, f.dest_lat, f.dest_lon
 order by max(f.landed_at) desc, f.origin_lat, f.origin_lon, f.dest_lat, f.dest_lon;

revoke all on public.atlas from public, anon, authenticated;
grant select on public.atlas to authenticated;
