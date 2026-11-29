-- =============================================================================
-- Phase 4: Add goal_id to transactions
-- Migration: 20260520042952_add_goal_id_to_transactions
-- Purpose: FK from transactions to sinking_goals for goal picker step (D-19)
--
-- DEPENDENCY: This migration references the sinking_goals table which must
-- already exist (created in Phase 3). Confirmed by fetchSinkingGoalBalances()
-- querying the sinking_goal_balances view which depends on sinking_goals.
-- =============================================================================

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS goal_id uuid REFERENCES sinking_goals(id) ON DELETE SET NULL;
