-- ─────────────────────────────────────────────────────────────────────────────
-- 0036 — a notice is handed out once (M7-02)
--
-- The reaper writes each notice down in `push_outbox` (0004, 0027) and nothing took
-- one out. Two functions do, for the server alone: `take_notices` hands over what is due,
-- with the phones it is for, and `settle_notice` says what became of it.
--
-- To take a notice is to put off its next try: `scheduled_at` moves on by 2, 8, 32 and
-- 128 minutes in turn. So nobody else is handed it meanwhile, a worker that stops
-- halfway loses nothing, and there is no lock for anybody to forget. After five tries it
-- is left alone, a little under three hours after the first (PRODUCT.md §4, pillar 5: an
-- app that insists is a lie).
--
-- What no database can promise: a worker that told somebody and stopped before saying
-- so will be followed by another that tells them again. The first wait is long enough
-- that only a worker that has died is taken for one.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

-- What was given up has no `sent_at` either, and must not be in the way of the rest.
drop index public.push_outbox_pending_idx;
create index push_outbox_pending_idx
  on public.push_outbox (scheduled_at)
  where sent_at is null and attempts < 5;

create function public.take_notices(p_limit integer default 100)
returns table (notice_id bigint, title text, body text, data jsonb, phones text[])
language sql
security definer
set search_path = ''
as $$
  with due as (
    select o.id
      from public.push_outbox o
     where o.sent_at is null
       and o.attempts < 5
       and o.scheduled_at <= now()
       -- `push_outbox_drop_blocked` (0013) sees to a block that was there when the
       -- bird landed. This is for one made since: it is immediate (§9.5).
       and not exists (
             select 1
               from public.flights f
               join public.blocks b on b.blocker_id = f.recipient_id and b.blocked_id = f.sender_id
              where f.id::text = o.data ->> 'flight_id'
                and f.recipient_id = o.user_id
           )
     order by o.scheduled_at, o.id
     limit p_limit
       for update of o skip locked          -- safe under overlapping workers
  ),
  taken as (
    update public.push_outbox o
       set attempts = o.attempts + 1,
           scheduled_at = now() + interval '2 minutes' * power(4, o.attempts)
      from due
     where o.id = due.id
    returning o.id, o.user_id, o.title, o.body, o.data
  )
  select t.id, t.title, t.body, t.data,
         -- None, for somebody who has no phone: there is nobody to tell, and the
         -- worker settles it as told.
         array(select d.expo_push_token
                 from public.devices d
                where d.user_id = t.user_id
                order by d.created_at, d.id)
    from taken t
   order by t.id;
$$;

-- `p_error` is what went wrong, for whoever looks after the server, and null when
-- nothing did. Once somebody has been told, that stands: a slower worker that says
-- otherwise afterwards changes nothing.
create function public.settle_notice(p_notice_id bigint, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.push_outbox
     set sent_at = case when p_error is null then now() end,
         last_error = left(p_error, 500)
   where id = p_notice_id
     and sent_at is null;
$$;

-- A new function is executable by everyone until these lines.
revoke all on function public.take_notices(integer) from public, anon, authenticated;
revoke all on function public.settle_notice(bigint, text) from public, anon, authenticated;
grant execute on function public.take_notices(integer) to service_role;
grant execute on function public.settle_notice(bigint, text) to service_role;
