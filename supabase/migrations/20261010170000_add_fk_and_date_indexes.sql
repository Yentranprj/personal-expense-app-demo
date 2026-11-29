-- =============================================================================
-- Add indexes on foreign-key columns and transactions.date
-- Migration: 20261010170000_add_fk_and_date_indexes
-- Purpose: Phase 15.3.1. Only primary keys and investment_accounts_name_key existed.
-- The views and app queries join/filter on these FK columns and on transactions.date.
-- Tables are tiny, so plain CREATE INDEX (no CONCURRENTLY). Idempotent.
-- Rollback lives in the phase folder (.planning/phases/15.3.1-*), not here.
-- =============================================================================

CREATE INDEX IF NOT EXISTS transactions_category_id_idx ON transactions (category_id);
CREATE INDEX IF NOT EXISTS transactions_fund_id_idx ON transactions (fund_id);
CREATE INDEX IF NOT EXISTS transactions_goal_id_idx ON transactions (goal_id);
CREATE INDEX IF NOT EXISTS transactions_investment_account_id_idx ON transactions (investment_account_id);
CREATE INDEX IF NOT EXISTS transactions_date_idx ON transactions (date);
CREATE INDEX IF NOT EXISTS recurring_series_category_id_idx ON recurring_series (category_id);
CREATE INDEX IF NOT EXISTS recurring_series_fund_id_idx ON recurring_series (fund_id);
CREATE INDEX IF NOT EXISTS recurring_series_goal_id_idx ON recurring_series (goal_id);
CREATE INDEX IF NOT EXISTS recurring_series_investment_account_id_idx ON recurring_series (investment_account_id);
CREATE INDEX IF NOT EXISTS settings_emergency_fund_id_idx ON settings (emergency_fund_id);
CREATE INDEX IF NOT EXISTS settings_sinking_fund_id_idx ON settings (sinking_fund_id);
CREATE INDEX IF NOT EXISTS settings_investment_fund_id_idx ON settings (investment_fund_id);
