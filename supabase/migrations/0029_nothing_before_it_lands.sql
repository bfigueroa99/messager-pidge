-- ─────────────────────────────────────────────────────────────────────────────
-- 0029 — the person written to sees nothing until a bird lands (M0-40)
--
-- PRODUCT.md §6: "The recipient never learns the message existed." Q-007 is
-- answered: a bird is told of when it lands, and a loss is the sender's alone.
-- Until now the recipient could read the flight and the message from the moment
-- of release, and see the flight turn to `lost`.
--
-- `flight_delivered_to_recipient` (0013) is the one test of "it has landed": the
-- clock and the planned outcome, never the reaper, and nothing from somebody the
-- reader has blocked. `flight_events` needs no change: its policy looks for the
-- flight as its reader sees it, and now there is none to see.
--
-- Forward-only: 0003_rls.sql is not edited.
-- ─────────────────────────────────────────────────────────────────────────────

drop policy flights_select on flights;

create policy flights_select on flights
  for select to authenticated
  using (
    sender_id = (select auth.uid())
    or (recipient_id = (select auth.uid()) and public.flight_delivered_to_recipient(id))
  );

drop policy messages_select on messages;

create policy messages_select on messages
  for select to authenticated
  using (
    public.is_conversation_member(conversation_id)
    and (
      sender_id = (select auth.uid())
      -- The flight as the reader sees it, by the policy above.
      or exists (select 1 from flights f where f.message_id = messages.id)
    )
  );
