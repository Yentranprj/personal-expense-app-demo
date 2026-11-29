-- =============================================================================
-- Phase 7: Settings
-- Migration: 20260619064224_add_usd_exchange_rate
-- Purpose: SCHEMA-01 — add USD exchange rate to settings for the Add Transaction
--          drawer USD-equivalent hint. Default 26000 VND/USD (D-10).
--
-- DEPENDENCY: settings table (single row id=1 already exists)
-- =============================================================================

ALTER TABLE settings
  ADD COLUMN IF NOT EXISTS usd_exchange_rate numeric NOT NULL DEFAULT 26000;
