-- =============================================================================
-- Phase 8: Investment accounts table
-- Migration: 20260708150132_add_investment_accounts
-- Purpose: SCHEMA-03 — new investment_accounts table (id, name, current_value
-- manual override, freshness timestamp), seeded with Crypto exchange/Fund manager/Gold
-- (D-01). NOT a fixed enum/CHECK — same insert-not-migration pattern as `funds`.
-- name is UNIQUE to prevent duplicate account rows (Settings add-account flow
-- relies on a 23505 unique-violation to show "already exists" — see 08-07-PLAN).
-- =============================================================================

CREATE TABLE investment_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  current_value bigint,
  current_value_updated_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- CRITICAL: Apply RLS BEFORE seed data (matches 20260507042401_initial_schema.sql convention)
ALTER TABLE investment_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated users only"
  ON investment_accounts FOR ALL
  USING (auth.role() = 'authenticated');

INSERT INTO investment_accounts (name) VALUES
  ('Crypto exchange'), ('Fund manager'), ('Gold');
