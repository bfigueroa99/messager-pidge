-- ─────────────────────────────────────────────────────────────────────────────
-- 0037 — whose bird a notice is about (M7-03)
--
-- PRODUCT.md §5 names somebody in each notice: "A pigeon has arrived from Ana.", "Wren did
-- not arrive." The rows of `push_outbox` name nobody, so `take_notices` (0036) now says who
-- as well, and `supabase/functions/send-notices` puts it into words.
--
-- Whoever a bird was for is told who wrote and not which bird; whoever sent it, which
-- bird. Nothing here says what a letter held, nor how or where a bird was lost.
--
-- Only the columns are new: what is due, and how it is taken, is as in 0036. The type a
-- function returns cannot be replaced, so it is dropped first. Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

drop function public.take_notices(integer);

create function public.take_notices(p_limit integer default 100)
returns table (
  notice_id bigint, title text, body text, data jsonb, phones text[],
  kind text, bird text, writer text
)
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
    returning o.id, o.user_id, o.title, o.body, o.data, o.kind
  )
  select t.id, t.title, t.body, t.data,
         -- None, for somebody who has no phone: there is nobody to tell, and the
         -- worker settles it as told.
         array(select d.expo_push_token
                 from public.devices d
                where d.user_id = t.user_id
                order by d.created_at, d.id),
         t.kind, n.bird, n.writer
    from taken t
    left join lateral (
      select case when f.sender_id = t.user_id then p.name end as bird,
             case when f.recipient_id = t.user_id then w.display_name end as writer
        from public.flights f
        left join public.pigeons p on p.id = f.pigeon_id
        left join public.profiles w on w.id = f.sender_id
       where f.id = (t.data ->> 'flight_id')::uuid
    ) n on true
   order by t.id;
$$;

-- Dropping it took these with it.
revoke all on function public.take_notices(integer) from public, anon, authenticated;
grant execute on function public.take_notices(integer) to service_role;
