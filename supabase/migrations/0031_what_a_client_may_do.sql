-- ─────────────────────────────────────────────────────────────────────────────
-- 0031 — what a client may do is a list (M0-42)
--
-- Supabase gives `anon` and `authenticated` every privilege on whatever is created
-- in `public`, and leaves it to RLS to refuse. No policy lets a client write a
-- flight, a message, a note or a bird, so nothing was open; but INV-2 and INV-5
-- hung on the absence of a line. From here on a client has what is granted below,
-- and a new table or function gives it nothing until a migration says so.
--
-- `supabase/tests/rls/client-privileges.test.ts` holds the whole list.
-- ─────────────────────────────────────────────────────────────────────────────

-- Signed out there is nothing to see: the towns come with the app.
revoke all on all tables in schema public from public, anon;
revoke all on all sequences in schema public from public, anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from authenticated;

-- One's own profile, column by column (0019).
grant update (handle, display_name, home_lat, home_lon, location_consent_at)
  on public.profiles to authenticated;
-- To block somebody, and to change one's mind (0013).
grant insert, delete on public.blocks to authenticated;
-- To sign out on a phone (0021).
grant delete on public.devices to authenticated;

revoke all on all functions in schema public from public, anon, authenticated;

-- What a client calls.
grant execute on function
  public.open_loft(text, text, text[]),
  public.create_invite(),
  public.redeem_invite(text),
  public.register_device(text, text),
  public.delete_my_account()
  to authenticated;

-- What the policies call as the person reading. Each answers about its caller only.
grant execute on function
  public.is_conversation_member,
  public.flight_delivered_to_recipient,
  public.blocked_by_me,
  public.message_sender_blocked_by_me,
  public.flight_sender_blocked_by_me
  to authenticated;

-- A trigger's function runs without being granted to whoever fires it, and the
-- service role keeps what Supabase gave it.

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
