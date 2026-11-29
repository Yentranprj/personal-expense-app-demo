-- =============================================================================
-- Revoke anon privileges
-- Migration: 20261013180100_revoke_anon_privileges
-- Purpose: Phase 15.3.3 (D-03). anon needs nothing in the app schema: revoke all
-- on the 7 tables and 3 views, and stop postgres-created future objects from
-- granting anon by default.
-- D-04: default ACLs owned by supabase_admin cannot be altered by postgres; any
-- residual is detected by verify key security:anon_grants (> 0 = FAIL).
-- D-05: the signed-in role keeps its privileges; it is not touched here.
-- Rollback lives in the phase folder.
-- =============================================================================

REVOKE ALL ON TABLE categories, funds, investment_accounts, recurring_series, settings, sinking_goals, transactions, fund_balances, lifetime_summary, sinking_goal_balances FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;
