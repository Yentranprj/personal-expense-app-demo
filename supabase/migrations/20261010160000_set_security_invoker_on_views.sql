-- =============================================================================
-- Set security_invoker on the three public views
-- Migration: 20261010160000_set_security_invoker_on_views
-- Purpose: both projects have security_invoker=true on fund_balances,
-- lifetime_summary and sinking_goal_balances, so views run with the caller's rights
-- and RLS on transactions/funds/sinking_goals applies. No earlier migration sets it
-- (found by the Phase 15.3 replay-from-empty check), so a rebuild from this folder
-- would otherwise create views that bypass RLS. Idempotent: a no-op on primary.
-- =============================================================================

ALTER VIEW fund_balances SET (security_invoker = true);
ALTER VIEW lifetime_summary SET (security_invoker = true);
ALTER VIEW sinking_goal_balances SET (security_invoker = true);
