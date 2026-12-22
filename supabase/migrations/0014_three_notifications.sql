-- ─────────────────────────────────────────────────────────────────────────────
-- 0014 — no fourth notification (M2-08)
--
-- PRODUCT.md §4, pillar 5: "Three notifications exist: your pigeon arrived,
-- your pigeon did not, and a pigeon is arriving for you." Nothing may queue
-- any other kind — no reminder, digest or re-engagement push. The reaper
-- (0006) queues the first two; `arriving` is allowed here because PRODUCT.md
-- names it, but nothing queues it yet.
--
-- Why not yet: announcing a bird to its recipient at release tells them the
-- message existed even when the bird will die, which §6 forbids ("the
-- recipient never learns the message existed", pinned by the [M0-05] tests);
-- announcing only the birds that will live leaks the fate (INV-5). A person
-- decides — Q-007, item M2-09.
-- ─────────────────────────────────────────────────────────────────────────────

alter table push_outbox
  add constraint push_outbox_kind_is_one_of_three
  check (kind in ('arrived', 'lost', 'arriving'));
