-- ─────────────────────────────────────────────────────────────────────────────
-- 0024 — the loft, as its owner reads it (M0-34)
--
-- PRODUCT.md §5: "The loft is empty. Sparrow is due home at 6:20 AM." One row for
-- each of the caller's birds, with the public times that sentence is made of: the
-- flight it is out on, or, once it has arrived, when it is due home (0022).
--
-- While a bird is on its way out the way home is still in the vault, and it stays
-- there: a bird with none would be one that dies. The engine works the time out of
-- the flight's own two times (`dueHomeAtMs`), the same way for every bird.
--
-- `security_invoker`: `pigeons_select_own` and `flights_select` decide the rest.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create view public.loft
  with (security_invoker = true)
as
select p.id as pigeon_id,
       p.name,
       p.is_alive,
       f.departs_at,
       f.arrives_at,
       p.due_home_at
  from pigeons p
  left join flights f on f.pigeon_id = p.id and f.status = 'in_flight'
 where p.owner_id = (select auth.uid())
 order by p.acquired_at, p.name, p.id;

revoke all on public.loft from public, anon, authenticated;
grant select on public.loft to authenticated;

-- `flights.pigeon_id` had no index: the join above would read every flight.
create index flights_pigeon_in_the_air_idx on flights (pigeon_id) where status = 'in_flight';
