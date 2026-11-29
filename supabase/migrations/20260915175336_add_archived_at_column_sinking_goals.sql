-- =============================================================================
-- Add archived_at column to sinking_goals
-- Migration: 20260915175336_add_archived_at_column_sinking_goals
-- Purpose: soft-delete for sinking goals — archived goals are hidden from the
-- active My Goals list but keep their balance/history, distinct from a hard
-- delete (which unlinks transactions via ON DELETE SET NULL).
-- (Phase 15.3: the sinking_goal_balances view part of this change lives in
-- 20260915175343_add_archived_at_to_sinking_goal_balances_view, matching the applied history.)
-- =============================================================================

ALTER TABLE sinking_goals ADD COLUMN IF NOT EXISTS archived_at timestamptz;
