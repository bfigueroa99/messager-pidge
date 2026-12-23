-- ─────────────────────────────────────────────────────────────────────────────
-- 0032 — every foreign key can be followed backwards (M0-39)
--
-- Postgres indexes the row a foreign key points at, never the column that points.
-- Deleting an account (0026) asks each of these "who points at this one?", and with
-- no index the answer is a scan of the whole table, once for every row deleted.
-- `conversation_members.user_id`, `blocks.blocked_id` and `messages.conversation_id`
-- are looked up in that direction on ordinary reads too.
--
-- Not `concurrently`: migrations run inside a transaction, and there is no live
-- project yet whose writes it would hold up.
--
-- `profiles.city_id` is left out: no town is ever deleted.
-- ─────────────────────────────────────────────────────────────────────────────

create index conversation_members_user_idx on public.conversation_members (user_id);
create index blocks_blocked_idx on public.blocks (blocked_id);
create index invites_redeemed_by_idx on public.invites (redeemed_by);
create index messages_conversation_idx on public.messages (conversation_id);
create index messages_sender_idx on public.messages (sender_id);
create index push_outbox_user_idx on public.push_outbox (user_id);
create index flights_pigeon_idx on public.flights (pigeon_id);

-- Only the living were indexed, so an owner's dead birds, which the Columbarium
-- lists, were found by scanning everybody's.
create index pigeons_owned_idx on public.pigeons (owner_id);
drop index public.pigeons_owner_idx;

-- Not declared as a foreign key, but 0026 follows it all the same.
create index pigeons_death_flight_idx on public.pigeons (death_flight_id) where death_flight_id is not null;
