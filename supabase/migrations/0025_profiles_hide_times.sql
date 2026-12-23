-- ─────────────────────────────────────────────────────────────────────────────
-- 0025 — a correspondent sees a name and a city, not when you were there (M0-35)
--
-- PRODUCT.md §8 ("no online presence") and §9.1 ("a loft, not a location").
-- `profiles_select` gives a correspondent the row, and until now the whole of it:
-- when they joined, when they agreed to share a city, and when they last moved.
--
-- Which rows may be read does not change. Which columns, does: the three times
-- stay in the table for the server (`service_role`). A column added later is
-- hidden until a migration grants it.
--
-- `select *` on `profiles` is now refused to a client: name the columns.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

revoke select on public.profiles from public, anon, authenticated;

grant select (id, handle, display_name, city_id, city_label, home_lat, home_lon)
  on public.profiles to authenticated;
