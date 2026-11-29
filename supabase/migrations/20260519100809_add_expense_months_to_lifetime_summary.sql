-- =============================================================================
-- Add expense_months to lifetime_summary
-- Migration: 20260519100809_add_expense_months_to_lifetime_summary
-- Recovered in Phase 15.3 from Seoul supabase_migrations.schema_migrations (read-only);
-- this migration ran but was never committed. Already applied on Seoul and present
-- on Singapore via the schema dump. Do not re-apply.
-- =============================================================================

CREATE OR REPLACE VIEW lifetime_summary AS
SELECT
  COALESCE(SUM(CASE WHEN direction = 'income'  THEN amount ELSE 0 END), 0) AS total_income,
  COALESCE(SUM(CASE WHEN direction = 'expense' THEN amount ELSE 0 END), 0) AS total_expenses,
  COUNT(DISTINCT DATE_TRUNC('month', date)) FILTER (WHERE direction = 'expense') AS expense_months
FROM transactions;
