-- ─────────────────────────────────────────────────────────────────────────────
-- 0021 — a phone hears only about the birds of whoever is signed in on it
--        (M0-33)
--
-- PRODUCT.md §6: death visibility is "sender only". `devices` (0001) was
-- unique on (user_id, expo_push_token), so when a second person signed in on a
-- phone its token belonged to both, and the first one's losses were announced
-- to the second. A token now belongs to one person: the last to register it.
--
-- Taking a row from someone else is not something RLS can let a client do, so
-- it goes through a security definer function that acts only for auth.uid().
-- Clients keep reading and deleting their own rows (signing out).
--
-- The new owner gets a row that looks new, id and created_at included: nothing
-- they can read says the phone was somebody else's.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

-- Where two people hold one token, the last one seen on it keeps it.
delete from public.devices d
 using public.devices later
 where later.expo_push_token = d.expo_push_token
   and (later.last_seen_at, later.id) > (d.last_seen_at, d.id);

alter table public.devices
  drop constraint devices_user_id_expo_push_token_key,
  add constraint devices_expo_push_token_key unique (expo_push_token);

-- The old constraint's index was also the one that found a person's phones.
create index devices_user_idx on public.devices (user_id);

create function public.register_device(p_expo_push_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'register_device: open a loft first';
  end if;

  -- One statement, so two people registering at once cannot both keep it.
  insert into public.devices as d (user_id, expo_push_token, platform)
  values (v_uid, p_expo_push_token, p_platform)
  on conflict (expo_push_token) do update
     set id           = case when d.user_id = excluded.user_id then d.id else excluded.id end,
         created_at   = case when d.user_id = excluded.user_id then d.created_at else excluded.created_at end,
         user_id      = excluded.user_id,
         platform     = excluded.platform,
         last_seen_at = excluded.last_seen_at;
end;
$$;

revoke all on function public.register_device(text, text) from public, anon;
grant execute on function public.register_device(text, text) to authenticated;

revoke insert, update on public.devices from anon, authenticated;

drop policy devices_own on public.devices;

create policy devices_select_own on public.devices
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy devices_delete_own on public.devices
  for delete to authenticated
  using (user_id = (select auth.uid()));
