-- =============================================================================
-- Add archived_at column to categories
-- Migration: 20261023120000_add_archived_at_to_categories
-- Purpose: Phase 21 D-10/D-20 — archive = hide from pickers; history keeps
-- counting. No view change: lifetime_summary does not filter on it.
-- =============================================================================

ALTER TABLE categories ADD COLUMN IF NOT EXISTS archived_at timestamptz;
