-- =============================================================================
-- Phase 7: Settings
-- Migration: 20260619064447_add_is_must_have
-- Purpose: SCHEMA-02 — add is_must_have classification to categories.
--          Drives the Must-have / Nice-to-have drag UI (D-06) and the emergency
--          fund avg-monthly-must-have calculation. Default true; income/fund
--          categories keep the default and are filtered out of the UI (D-08).
--
-- DEPENDENCY: categories table (rows already exist)
-- =============================================================================

ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS is_must_have boolean NOT NULL DEFAULT true;
