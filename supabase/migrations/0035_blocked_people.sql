-- ─────────────────────────────────────────────────────────────────────────────
-- 0035 — who you have blocked (M6-07)
--
-- `correspondents` (0023) leaves out whoever the caller blocked, so nothing named
-- them, and a block nobody can find is one nobody can lift.
--
-- `security_invoker`: `blocks_select_own` (0013) gives each person their own blocks
-- and nobody else's, so being blocked cannot be read here either (PRODUCT.md §9.5).
-- It says who and not when.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create view public.blocked_people
  with (security_invoker = true)
as
select p.id as user_id,
       p.display_name
  from blocks b
  join profiles p on p.id = b.blocked_id
 where b.blocker_id = (select auth.uid())
 order by p.display_name, p.id;

revoke all on public.blocked_people from public, anon, authenticated;
grant select on public.blocked_people to authenticated;
