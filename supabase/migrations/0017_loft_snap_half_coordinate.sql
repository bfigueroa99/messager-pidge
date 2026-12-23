-- ─────────────────────────────────────────────────────────────────────────────
-- 0017 — half a coordinate is refused by the loft snap (hardening, INV-7)
--
-- 0008's snap returned early when EITHER coordinate was null, clearing the
-- city but keeping the other value as given. So `update profiles set
-- home_lat = 34.0123456` (profiles_update_self lets a client do exactly that)
-- stored a precise latitude, unsnapped. INV-7: we never store a precise
-- location. Found by the security review of M3-02 (iteration 57).
--
-- Forward-only: 0008's body is restated with the one branch changed.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.snap_profile_location()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_city_id    text;
  v_city_label text;
  v_lat        double precision;
  v_lon        double precision;
begin
  -- Half a coordinate is not a loft. Before 0017 this branch also caught it,
  -- cleared the city and stored the one precise value it was given.
  if (new.home_lat is null) <> (new.home_lon is null) then
    raise exception 'snap_profile_location: set both home_lat and home_lon, or neither';
  end if;

  if new.home_lat is null and new.home_lon is null then
    new.city_id             := null;
    new.city_label          := null;
    new.location_updated_at := now();
    return new;
  end if;

  -- Nearest city by approximate ground distance: longitude is wrapped at the
  -- antimeridian (a degree of longitude either side of ±180 is one degree
  -- apart, not 359) and scaled by cos(lat), since a degree of longitude
  -- shrinks toward the poles and is worth nothing at all at one.
  select c.id,
         c.name || ', ' || coalesce(c.admin1, c.country_code),
         c.lat,
         c.lon
    into v_city_id, v_city_label, v_lat, v_lon
    from public.cities c
   order by (c.lat - new.home_lat) ^ 2
          + (
              least(abs(c.lon - new.home_lon), 360 - abs(c.lon - new.home_lon))
              * cos(radians(new.home_lat))
            ) ^ 2
   limit 1;

  if v_city_id is null then
    raise exception 'snap_profile_location: no city found to snap to';
  end if;

  new.city_id             := v_city_id;
  new.city_label          := v_city_label;
  new.home_lat            := v_lat;
  new.home_lon            := v_lon;
  new.location_updated_at := now();
  return new;
end;
$$;

-- A row 0008 already let through: no profile may hold half a coordinate.
update public.profiles
   set home_lat = null, home_lon = null
 where (home_lat is null) <> (home_lon is null);
