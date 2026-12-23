-- ─────────────────────────────────────────────────────────────────────────────
-- 0010 — a flight's columns must not give its fate away (M0-21, INV-5)
--
-- `flights` reads `outcome = 'pending'` until the bird resolves, but two of its
-- other columns told any signed-in party the outcome hours early:
--
--   resolve_at  min(arrives_at, death_at). For a doomed bird it is earlier
--               than arrives_at — and it is the moment of death.
--   seed        the per-flight seed the engine rolls the fate from.
--
-- RLS filters rows, not columns, so the fix is a column grant: clients may
-- select every column except those two. The reaper, release_pigeon and the
-- visibility functions are security definer and the Edge Function uses the
-- service role, so none of them is affected.
--
-- Consequence for clients: `select *` on flights is refused. A client names
-- the columns it draws (supabase-js: `.select('id, departs_at, …')`).
--
-- Forward-only: earlier migrations are not edited.
-- ─────────────────────────────────────────────────────────────────────────────

revoke select on flights from anon, authenticated;

grant select (
  id, message_id, sender_id, recipient_id, pigeon_id,
  origin_lat, origin_lon, dest_lat, dest_lon, origin_label, dest_label,
  distance_km, initial_bearing_deg,
  departs_at, arrives_at,
  effective_speed_kmh,
  status, outcome, landed_at,
  sim_version, created_at
) on flights to authenticated;
