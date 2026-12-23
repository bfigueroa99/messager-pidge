-- ─────────────────────────────────────────────────────────────────────────────
-- 0016 — open a loft: a profile and three named birds (M3-02)
--
-- PRODUCT.md §7, The Loft: "Three named birds." Until now nothing created a
-- profile or a bird — only the test harness did — so a new person could
-- never release one. This is the one way in.
--
-- `profiles` has no insert policy and `pigeons` none at all, so clients still
-- cannot create either directly; this function is security definer and acts
-- only for `auth.uid()`. No breeds, stats or rarities (§8): a bird is a name.
-- Exactly three, once. Replacing a lost bird is a product decision PRODUCT.md
-- does not make, so there is no way to get a fourth.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.open_loft(
  p_handle       text,
  p_display_name text,
  p_bird_names   text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_names text[];
begin
  if v_uid is null then
    raise exception 'open_loft: must be signed in';
  end if;

  if exists (select 1 from public.profiles where id = v_uid)
     or exists (select 1 from public.pigeons where owner_id = v_uid) then
    raise exception 'open_loft: this loft is already open';
  end if;

  if p_bird_names is null or cardinality(p_bird_names) <> 3
     or array_ndims(p_bird_names) <> 1 then
    raise exception 'open_loft: a loft holds exactly three birds';
  end if;

  -- NFC, then trim any Unicode space (not just ' '), so 'Wren' and
  -- 'Wren<NBSP>' are one name. A control or invisible formatting character
  -- (zero-width space, bidi override, BOM) is refused rather than stripped:
  -- 'Wren' and 'Wren<ZWSP>' would otherwise read as two birds with one name.
  select array_agg(
           regexp_replace(normalize(n, NFC), '^[[:space:]\u00A0\u2000-\u200A\u3000]+|[[:space:]\u00A0\u2000-\u200A\u3000]+$', '', 'g')
           order by o)
    into v_names
    from unnest(p_bird_names) with ordinality as t(n, o);

  if exists (
       select 1 from unnest(v_names) n
        where n is null
           or length(n) not between 1 and 24
           or n ~ '[[:cntrl:]\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]'
     ) then
    raise exception 'open_loft: each bird needs a name of 1 to 24 characters';
  end if;

  if p_display_name is null or btrim(p_display_name) = '' then
    raise exception 'open_loft: a display name is required';
  end if;

  if (select count(distinct lower(n)) from unnest(v_names) n) <> 3 then
    raise exception 'open_loft: the three names must be distinct';
  end if;

  -- The handle and display name are checked by the table's own constraints.
  insert into public.profiles (id, handle, display_name)
  values (v_uid, p_handle, p_display_name);

  insert into public.pigeons (owner_id, name)
  select v_uid, n from unnest(v_names) n;
end;
$$;

revoke all on function public.open_loft(text, text, text[]) from public, anon;
grant execute on function public.open_loft(text, text, text[]) to authenticated;
