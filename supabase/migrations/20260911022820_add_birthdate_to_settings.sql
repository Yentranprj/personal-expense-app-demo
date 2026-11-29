-- =============================================================================
-- Phase 14.4: FIRE Goal Velocity
-- Migration: 20260911022820_add_birthdate_to_settings
-- Purpose: Store the user's birthdate so the FIRE velocity projection can render
-- an age at which the FIRE number is reached, not only a target date
-- (14.4-CONTEXT.md D-06).
--
-- Column decisions (see 14.4-CONTEXT.md):
--   birthdate   D-06  `date` type. NULLABLE on purpose: the single existing row is
--                     backfilled below with the value, so no null-handling UI
--                     is needed today, but the column stays nullable so a future
--                     non-single-tenant row is not forced to invent a birthdate
--                     (D-06 "don't paint into a corner" discretion note).
--
-- No new RLS policy is added: `settings` already has RLS enabled with an
-- "authenticated users only" FOR ALL policy from 20260507042401_initial_schema.sql.
-- Adding a column to an already-protected table inherits that policy — the
-- CREATE TABLE + immediate ENABLE ROW LEVEL SECURITY convention in
-- 20260830134107_add_recurring_series.sql applies to NEW tables only.
-- =============================================================================

ALTER TABLE settings ADD COLUMN IF NOT EXISTS birthdate date;

-- (Phase 15.3: a data UPDATE that backfilled the single settings row's birthdate was removed from this
-- file so no personal date lives in the repo. The value lives in the database row; set it in Settings.)
