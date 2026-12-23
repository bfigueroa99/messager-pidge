-- ─────────────────────────────────────────────────────────────────────────────
-- 0023 — who you can write to (M4-01)
--
-- PRODUCT.md §8: "No strangers in v1. Invite-link only. No directory." The
-- people the caller shares a conversation with are exactly the people they met
-- by invite (0018), so that is the whole list: name, city, and the loft the
-- distance is measured to, already snapped to that city by the database (INV-7).
--
-- A security-invoker view: the caller's own RLS decides whose conversations and
-- profiles it can read (0003) and which blocks it knows about (0013). Somebody
-- the caller blocked is left out. Somebody who blocked the caller is not, and
-- nothing here says so (§9.5: "the sender is not told").
--
-- It carries no time of any kind: when they joined, moved or were last there is
-- not part of who they are.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create view public.correspondents
  with (security_invoker = true)
as
select theirs.conversation_id,
       p.id       as user_id,
       p.display_name,
       p.city_label,
       p.home_lat,
       p.home_lon
  from conversation_members mine
  join conversation_members theirs
    on theirs.conversation_id = mine.conversation_id
   and theirs.user_id <> mine.user_id
  join profiles p on p.id = theirs.user_id
 where mine.user_id = (select auth.uid())
   and not public.blocked_by_me(p.id)
 order by p.display_name, p.id;

revoke all on public.correspondents from public, anon, authenticated;
grant select on public.correspondents to authenticated;
