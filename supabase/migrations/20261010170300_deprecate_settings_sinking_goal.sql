-- =============================================================================
-- Deprecate settings.sinking_goal (comment only)
-- Migration: 20261010170300_deprecate_settings_sinking_goal
-- Purpose: Phase 15.3.1. settings.sinking_goal is NULL and has no readers in src
-- (only the mock fixture sets it null). funds.goal_amount carries the Sinking
-- goal. Deprecated by comment only, NOT dropped (removal needs its own approval).
-- Rollback lives in the phase folder.
-- =============================================================================

COMMENT ON COLUMN settings.sinking_goal IS 'DEPRECATED (Phase 15.3.1, 2026-10-10): not read by the app; the Sinking goal lives in funds.goal_amount. Do not write. Drop only in a later migration with explicit user approval.';
