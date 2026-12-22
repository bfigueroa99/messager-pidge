-- ─────────────────────────────────────────────────────────────────────────────
-- 0018 — invite links: the only way two people meet (M3-05)
--
-- PRODUCT.md §8: "No strangers in v1. Invite-link only. No directory, no
-- discovery, no nearby." Until now only the test harness created a
-- conversation. An invite is an unguessable token one person makes and one
-- other person redeems, once; redeeming puts the two in one conversation,
-- reusing the pair's `dm_key` thread if they already have one.
--
-- The table has RLS on, no policies and no grants: only these two security
-- definer functions touch it, so nobody can list, read, forge or redeem an
-- invite by any other path. A failed redeem says only "cannot be used",
-- whatever the reason, so the function is no oracle for which tokens exist.
--
-- Blocks (0013, §9.5 "never seen again"): if either person has blocked the
-- other, the invite "cannot be used" — the same words as every refusal, so
-- the blocked person learns nothing — and it is not spent.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create table public.invites (
  -- Two v4 UUIDs, dashes removed: 64 hex characters carrying 244 random bits.
  token       text primary key check (token ~ '^[0-9a-f]{64}$'),
  inviter_id  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  redeemed_by uuid references public.profiles(id) on delete set null,
  redeemed_at timestamptz,
  -- A redeemer always has a moment; a deleted redeemer (set null) keeps the
  -- moment, so the invite stays spent.
  check (redeemed_by is null or redeemed_at is not null)
);

create index invites_inviter_idx on public.invites (inviter_id);

alter table public.invites enable row level security;
revoke all on public.invites from public, anon, authenticated;

create or replace function public.create_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_token text;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'create_invite: open a loft first';
  end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.invites (token, inviter_id) values (v_token, v_uid);
  return v_token;
end;
$$;

create or replace function public.redeem_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_inviter uuid;
  v_key     text;
  v_conv    uuid;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'redeem_invite: open a loft first';
  end if;

  select i.inviter_id
    into v_inviter
    from public.invites i
   where i.token = p_token
     and i.redeemed_by is null
     and i.redeemed_at is null
     for update;

  if v_inviter is null or v_inviter = v_uid
     or exists (
          select 1 from public.blocks b
           where (b.blocker_id = v_inviter and b.blocked_id = v_uid)
              or (b.blocker_id = v_uid and b.blocked_id = v_inviter)
        ) then
    raise exception 'redeem_invite: this invite cannot be used';
  end if;

  update public.invites
     set redeemed_by = v_uid, redeemed_at = now()
   where token = p_token;

  v_key := case when v_uid::text < v_inviter::text
                then v_uid::text || ':' || v_inviter::text
                else v_inviter::text || ':' || v_uid::text end;

  insert into public.conversations (dm_key) values (v_key)
  on conflict (dm_key) do nothing;

  select c.id into v_conv from public.conversations c where c.dm_key = v_key;

  insert into public.conversation_members (conversation_id, user_id)
  values (v_conv, v_inviter), (v_conv, v_uid)
  on conflict do nothing;

  return v_conv;
end;
$$;

revoke all on function public.create_invite() from public, anon;
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
