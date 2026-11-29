-- =============================================================================
-- Stop new functions being executable by PUBLIC (and so by anon)
-- Migration: 20261129120000_revoke_public_function_execute
-- Purpose: SEC-04 (security review 2026-11-27). 20261013180100 revoked anon from
-- future postgres-created functions, but Postgres also grants EXECUTE to PUBLIC on
-- every new function, and anon is a member of PUBLIC. Probe on staging before this
-- migration: a function created by postgres in public had acl {=X/postgres,...}
-- and has_function_privilege('anon', fn, 'EXECUTE') = true.
-- Not in this migration (cannot be changed by postgres): default ACLs owned by
-- supabase_admin (functions made from the dashboard), and the platform helper
-- rls_auto_enable(). Existing app functions are untouched (delete_sinking_goal is
-- already limited to postgres, authenticated, service_role).
-- Effect on future functions: the schema-level default for public still grants
-- authenticated and service_role EXECUTE; PUBLIC and anon no longer get it.
-- Rollback: ALTER DEFAULT PRIVILEGES FOR ROLE postgres GRANT EXECUTE ON FUNCTIONS TO PUBLIC;
-- =============================================================================

ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
