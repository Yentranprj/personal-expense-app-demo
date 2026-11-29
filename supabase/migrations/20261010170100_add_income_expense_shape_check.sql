-- =============================================================================
-- Add CHECK: income/expense transactions have a category and no fund/goal/account
-- Migration: 20261010170100_add_income_expense_shape_check
-- Purpose: Phase 15.3.1. Income/expense rows must carry a category and no fund,
-- goal or investment account. The initial schema only said so in a comment.
-- 0 violating rows among all on 2026-10-10, so the CHECK is added VALIDATED.
-- Drop-then-add makes it re-runnable. Rollback lives in the phase folder.
-- =============================================================================

ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_income_expense_shape_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_income_expense_shape_check
  CHECK (direction NOT IN ('income', 'expense')
         OR (category_id IS NOT NULL AND fund_id IS NULL AND goal_id IS NULL AND investment_account_id IS NULL));
