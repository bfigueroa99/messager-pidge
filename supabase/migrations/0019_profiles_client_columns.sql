-- ─────────────────────────────────────────────────────────────────────────────
-- 0019 — a client may update only the profile columns a person chooses
--        (hardening, INV-7)
--
-- `profiles_update_self` (0003) restricts rows, not columns, and the snap
-- trigger fires only on `home_lat`/`home_lon`. So a client could write its own
-- `city_label` — any text, a street address included, which every
-- correspondent reads — or `city_id`, `location_updated_at`, `created_at`.
-- INV-7: every stored location is the database's snap, never the client's.
-- Found by the review of iteration 58.
--
-- RLS filters rows; a column grant filters columns. Clients may update the
-- handle, the display name, the two coordinates (which the trigger snaps)
-- and the consent stamp. Triggers and security definer functions
-- (snap_profile_location, open_loft) are unaffected.
--
-- Forward-only.
-- ─────────────────────────────────────────────────────────────────────────────

revoke update on public.profiles from anon, authenticated;

grant update (handle, display_name, home_lat, home_lon, location_consent_at)
  on public.profiles to authenticated;

-- Rows forged before this migration: touching the coordinates fires the snap,
-- which rewrites city_id/city_label from the nearest city — or clears them
-- when the loft is unset. (It also restamps location_updated_at.)
update public.profiles set home_lat = home_lat, home_lon = home_lon;
