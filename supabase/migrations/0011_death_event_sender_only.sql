-- ─────────────────────────────────────────────────────────────────────────────
-- 0011 — a death event is the sender's alone (M0-22)
--
-- PRODUCT.md §6: death visibility is "sender only — the recipient never learns
-- the message existed"; INV-2: a lost message is "not shown to the recipient".
-- `events_select` (0003) gated flight_events on time alone, so once a `death`
-- event existed its recipient could read it. Nothing writes flight events yet;
-- Passage (M2-06) will, so the gate goes in before the first write.
--
-- Forward-only: 0003_rls.sql is not edited.
-- ─────────────────────────────────────────────────────────────────────────────

drop policy events_select on flight_events;

create policy events_select on flight_events
  for select to authenticated
  using (
    occurs_at <= now()
    and exists (
      select 1
        from flights f
       where f.id = flight_events.flight_id
         and (
           f.sender_id = (select auth.uid())
           or (f.recipient_id = (select auth.uid()) and flight_events.kind <> 'death')
         )
    )
  );
