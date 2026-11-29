-- =============================================================================
-- Phase 8: Add investment_account_id to transactions
-- Migration: 20260708150147_add_investment_account_id_to_transactions
-- Purpose: SCHEMA-04 — nullable FK, set only for fund-in/fund-out transactions
-- targeting the Investment fund (D-02). Historical Investment transactions
-- stay null -> displayed under "Unassigned" bucket (D-03), no backfill.
--
-- DEVIATION from goal_id precedent (20260520042952_add_goal_id_to_transactions.sql):
-- do NOT add ON DELETE SET NULL. Omit the ON DELETE clause entirely so it
-- defaults to RESTRICT — deleting an investment_accounts row with linked
-- transactions must be rejected by Postgres, not silently orphan them (D-06).
-- =============================================================================

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS investment_account_id uuid REFERENCES investment_accounts(id);
