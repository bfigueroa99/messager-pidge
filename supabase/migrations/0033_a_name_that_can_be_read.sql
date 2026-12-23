-- ─────────────────────────────────────────────────────────────────────────────
-- 0033 — a person's name can be read, and is only a name (M0-44)
--
-- A bird's name may hold nothing hidden (0016). A person's could: a zero-width
-- space, a change of direction that turns the line it is printed in, or nothing but
-- spaces, which `open_loft` refuses and a later update did not. It is what somebody
-- reads to choose who a bird goes to, and a bird cannot be called back.
--
-- On the table, so that it holds however the name gets there. The joiners (U+200C,
-- U+200D) are let through: Persian, Hindi and many emoji are written with them. They
-- are not enough by themselves. Two people may still have the same name.
--
-- `packages/flight-sim/src/open-loft.ts` says the same to whoever is typing, and
-- `loft-form.test.ts` puts the same names to both.
--
-- Checked against every row there is: there is no live project yet (Q-002).
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.profiles
  add constraint profiles_display_name_readable check (
    display_name !~ '[[:cntrl:]\u00AD\u061C\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF]'
    and display_name ~ '[^[:space:]\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000\u200C\u200D]'
  );
