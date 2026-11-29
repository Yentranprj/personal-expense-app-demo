-- =============================================================================
-- Add CHECK (NOT VALID): fund-in/fund-out transactions need a fund or a goal
-- Migration: 20261010170200_add_fund_target_check_not_valid
-- Purpose: Phase 15.3.1 (D-01). fund-in/fund-out rows need a fund or a goal
-- (goal-only rows are legitimate; 4 exist). Added NOT VALID so it is enforced
-- for new and changed rows only.
-- Exactly ONE existing row violates it and is deliberately left untouched:
-- id <row id>, 2026-07-30, fund-in. It is the old
-- opening balance of the deleted "a deleted goal" goal, whose goal_id became NULL via
-- ON DELETE SET NULL. The principal was re-recorded under "another goal" on
-- 2026-09-16, so this row is inert (in no fund or goal balance).
-- Do NOT validate this constraint until the user decides about that row.
-- Consequence: any UPDATE of that row, or a goal delete that would null out a
-- goal-only row, is rejected by this CHECK.
-- Drop-then-add makes it re-runnable. Rollback lives in the phase folder.
-- =============================================================================

ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_fund_target_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_fund_target_check
  CHECK (direction NOT IN ('fund-in', 'fund-out')
         OR (fund_id IS NOT NULL OR goal_id IS NOT NULL)) NOT VALID;
