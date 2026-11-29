-- =============================================================================
-- VALIDATE CHECK transactions_fund_target_check
-- Migration: 20261021090657_validate_fund_target_check (applied 2026-10-21; file renamed to the live version)
-- Purpose: the only violating row (<row id>, old "a deleted goal" opening balance) was
-- deleted on 2026-10-21 with the owner's yes, so the NOT VALID constraint added in
-- 20261010170200 can now be validated for existing rows too.
-- Fails (and changes nothing) if any fund-in/fund-out row still has no fund and no goal.
-- Rollback lives in the phase folder.
-- =============================================================================
ALTER TABLE transactions VALIDATE CONSTRAINT transactions_fund_target_check;
