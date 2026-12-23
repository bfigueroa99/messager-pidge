-- ─────────────────────────────────────────────────────────────────────────────
-- 0020 — nobody can tell when a letter was read (M0-32)
--
-- PRODUCT.md §8: no read receipts beyond arrival, no presence.
-- `conversation_members.last_read_at` (0002) was both, readable by the other
-- member through `members_select` (0003). Nothing ever wrote it, so nothing is
-- lost, and nothing reads it, so no deployed version breaks.
-- `messages.delivered_at` stays: arrival is the one receipt there is.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.conversation_members drop column last_read_at;
