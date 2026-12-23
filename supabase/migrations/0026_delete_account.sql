-- ─────────────────────────────────────────────────────────────────────────────
-- 0026 — leaving takes a person's data with them (M0-37, Q-008)
--
-- The owner's answer to Q-008 is (a): everything goes. Every conversation the
-- person was in, with every letter in it, whoever wrote it and whether or not it
-- was read; their loft, birds, phones, invites and blocks.
--
-- It hangs from `profiles`, not from the function below, so it is the same
-- however the account ends: by its owner, or by an operator who removes the
-- `auth.users` row, which cascades here. Until now either failed for anybody who
-- had ever released or been sent a bird, because `flights` would let go of
-- neither party.
--
-- A correspondent's bird is not the leaver's to take. The flight that held its way
-- home is going, so it is home at once, alive, whatever the vault had for it: with
-- no flight there is nothing left to say how it fell. Nobody is told (§9.5's
-- silence is the model). A bird that had already fallen stays in its owner's
-- Columbarium, with no place on record.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.forget_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_flights uuid[];
begin
  -- What has already happened is written down first, so that a bird whose moment
  -- came a second ago is not brought back by its flight being forgotten.
  perform public.resolve_due_flights(1000000);

  -- Locked, so that a reaper running at this moment finishes before we look.
  select array_agg(held.id)
    into v_flights
    from (select f.id
            from public.flights f
           where f.sender_id = old.id or f.recipient_id = old.id
             for update) held;

  if v_flights is not null then
    update public.pigeons p
       set in_flight = false, home_departs_at = null, due_home_at = null
      from public.flights f
     where f.id = any (v_flights)
       and p.id = f.pigeon_id
       and p.is_alive
       and p.owner_id <> old.id
       -- A bird that has flown again since is out on a flight of its own.
       and (f.status = 'in_flight'
            or exists (select 1 from public.flight_secrets s
                        where s.flight_id = f.id and s.home_resolve_at is not null));

    update public.pigeons set death_flight_id = null where death_flight_id = any (v_flights);

    -- "A pigeon has arrived", about a letter that is no longer there. That a bird
    -- was lost stays true, and its owner is still told.
    delete from public.push_outbox o
     where o.kind = 'arrived'
       and o.sent_at is null
       and o.data ->> 'flight_id' = any (v_flights::text[]);

    delete from public.messages m
     using public.flights f
     where f.id = any (v_flights) and m.id = f.message_id;
  end if;

  delete from public.conversations c
   using public.conversation_members cm
   where cm.conversation_id = c.id and cm.user_id = old.id;

  return old;
end;
$$;

revoke all on function public.forget_person() from public, anon, authenticated;

create trigger profiles_forget_person
  before delete on public.profiles
  for each row execute function public.forget_person();

-- For the caller alone: it takes no argument, so nobody else can be named.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'delete_my_account: sign in first';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
