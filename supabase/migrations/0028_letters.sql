-- ─────────────────────────────────────────────────────────────────────────────
-- 0028 — the letters that have arrived for somebody (M4-03)
--
-- PRODUCT.md §5: "A pigeon has arrived from Ana." The arrival scene existed and
-- nothing listed what had arrived, so a letter read once could not be found again.
--
-- `security_invoker`, and it begins at the letter itself: `bodies_select_recipient`
-- (0007) shows a recipient a body only once its bird has landed, by the clock and
-- not by the reaper. A bird still out has no body to show them and a lost one has
-- none at all, so neither can be a row here, and nothing says there was one (§6).
--
-- There is no column for whether it was read, and there will not be (§8, 0020).
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create view public.letters
  with (security_invoker = true)
as
select f.id as flight_id,
       p.display_name as sender_name,
       f.arrives_at,
       b.body
  from flights f
  join message_bodies b on b.message_id = f.message_id
  join profiles p on p.id = f.sender_id
 where f.recipient_id = (select auth.uid())
 order by f.arrives_at desc, f.id;

revoke all on public.letters from public, anon, authenticated;
grant select on public.letters to authenticated;
