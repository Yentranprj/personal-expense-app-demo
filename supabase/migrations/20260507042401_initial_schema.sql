-- =============================================================================
-- Phase 1: Foundation Schema
-- Migration: 20260507042401_initial_schema
-- =============================================================================

-- -------------------------
-- Table: funds
-- 3 fixed rows: Emergency, Sinking, Investment
-- -------------------------
CREATE TABLE funds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  goal_amount bigint,                    -- nullable; Sinking = 100000000, others NULL
  created_at timestamptz DEFAULT now()
);

-- -------------------------
-- Table: categories
-- Fixed lookup: 6 expense + 3 income rows
-- -------------------------
CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  direction text CHECK (direction IN ('income', 'expense')),
  created_at timestamptz DEFAULT now()
);

-- -------------------------
-- Table: transactions
-- D-04: is_recurring boolean NOT NULL DEFAULT false
-- D-05: amount is bigint (VND, always positive)
-- -------------------------
CREATE TABLE transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0),  -- always positive, always VND
  direction text NOT NULL CHECK (direction IN ('income', 'expense', 'fund-in', 'fund-out')),
  description text,                            -- nullable free text
  category_id uuid REFERENCES categories(id), -- required for income/expense, null for fund-in/fund-out
  fund_id uuid REFERENCES funds(id),           -- required for fund-in/fund-out, null for income/expense
  is_recurring boolean NOT NULL DEFAULT false, -- D-04
  created_at timestamptz DEFAULT now()
);

-- -------------------------
-- Table: settings
-- Single row enforced by CHECK (id = 1)
-- -------------------------
CREATE TABLE settings (
  id integer PRIMARY KEY DEFAULT 1,
  starting_balance bigint NOT NULL DEFAULT 0,
  fire_goal_override bigint,                   -- NULL = use calculated value (net_worth * fire_multiplier)
  fire_multiplier integer NOT NULL DEFAULT 25,
  emergency_fund_id uuid REFERENCES funds(id),
  sinking_fund_id uuid REFERENCES funds(id),
  investment_fund_id uuid REFERENCES funds(id),
  sinking_goal bigint,
  CONSTRAINT one_row CHECK (id = 1)
);

-- -------------------------
-- View: fund_balances
-- Computes per-fund balance from fund-in minus fund-out transactions
-- -------------------------
CREATE OR REPLACE VIEW fund_balances AS
SELECT
  f.id,
  f.name,
  f.goal_amount,
  COALESCE(SUM(CASE WHEN t.direction = 'fund-in'  THEN t.amount ELSE 0 END), 0)
  - COALESCE(SUM(CASE WHEN t.direction = 'fund-out' THEN t.amount ELSE 0 END), 0)
  AS balance
FROM funds f
LEFT JOIN transactions t ON t.fund_id = f.id
GROUP BY f.id, f.name, f.goal_amount;

-- -------------------------
-- View: lifetime_summary
-- Total income and expense across all time (used for net worth calculation)
-- -------------------------
CREATE OR REPLACE VIEW lifetime_summary AS
SELECT
  COALESCE(SUM(CASE WHEN direction = 'income'  THEN amount ELSE 0 END), 0) AS total_income,
  COALESCE(SUM(CASE WHEN direction = 'expense' THEN amount ELSE 0 END), 0) AS total_expenses
FROM transactions;

-- -------------------------
-- Row Level Security (RLS)
-- D-06: auth.role() = 'authenticated' — single-user pattern
-- CRITICAL: Apply RLS BEFORE seed data so app sees seed rows correctly.
-- -------------------------
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories    ENABLE ROW LEVEL SECURITY;
ALTER TABLE funds         ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings      ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated users only"
  ON transactions FOR ALL
  USING (auth.role() = 'authenticated');

CREATE POLICY "authenticated users only"
  ON categories FOR ALL
  USING (auth.role() = 'authenticated');

CREATE POLICY "authenticated users only"
  ON funds FOR ALL
  USING (auth.role() = 'authenticated');

CREATE POLICY "authenticated users only"
  ON settings FOR ALL
  USING (auth.role() = 'authenticated');
