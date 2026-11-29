-- =============================================================================
-- Phase 7: Settings (gap fix)
-- Migration: 20260703105216_add_must_have_expenses_to_lifetime_summary
-- Adds total_must_have_expenses to lifetime_summary so the emergency fund
-- months-covered calculation can reflect the current Must-have category set
-- (ROADMAP Phase 7 success criterion 3).
-- =============================================================================

CREATE OR REPLACE VIEW lifetime_summary AS
SELECT
  COALESCE(SUM(CASE WHEN t.direction = 'income' THEN t.amount ELSE 0 END), 0) AS total_income,
  COALESCE(SUM(CASE WHEN t.direction = 'expense' THEN t.amount ELSE 0 END), 0) AS total_expenses,
  COUNT(DISTINCT date_trunc('month', t.date::timestamptz)) FILTER (WHERE t.direction = 'expense') AS expense_months,
  COALESCE(SUM(CASE WHEN t.direction = 'expense' AND c.is_must_have THEN t.amount ELSE 0 END), 0) AS total_must_have_expenses
FROM transactions t
LEFT JOIN categories c ON c.id = t.category_id;
