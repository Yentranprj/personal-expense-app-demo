-- Phase 15.3.3 D-10: drop the dead settings.sinking_goal column (completes 20261010170300 deprecation).
-- STAGED: plan 04 git mv's this into supabase/migrations/ immediately before the primary apply.
-- No IF EXISTS, no CASCADE: an unexpected dependency must fail loudly.
ALTER TABLE settings DROP COLUMN sinking_goal;
