-- =============================================================================
-- Phase 14: Recurring transaction series
-- Migration: 20260830134107_add_recurring_series
-- Purpose: Persist the definition of a monthly recurring transaction so the
-- client can detect due occurrences on app open and stage them for confirm.
-- Turns the previously inert transactions.is_recurring boolean into a real
-- feature (PROJECT.md "Auto-generation is v2" -- this is that v2).
--
-- Column decisions (see 14-CONTEXT.md):
--   direction              D-01  any of the four directions may recur
--   amount                 D-02  fixed per series, never edited per occurrence
--   day_of_month           D-04  IMMUTABLE anchor; client clamps to month length
--   next_due_date          D-04  advances after each confirmed generation
--   (no end_date column)   D-05  series run indefinitely until paused or deleted
--   status                 D-11  'active' | 'paused' -- pause is reversible
--   goal_id /
--   investment_account_id  D-15  fund-in/fund-out series can target a sinking
--                                goal or investment account, like transactions
--
-- No Postgres function is added (D-16: confirm uses two sequential client calls,
-- not an RPC). FKs deliberately carry no ON DELETE clause, matching every other
-- FK in 20260507042401_initial_schema.sql.
-- =============================================================================

CREATE TABLE recurring_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  direction text NOT NULL CHECK (direction IN ('income', 'expense', 'fund-in', 'fund-out')),
  category_id uuid REFERENCES categories(id),
  fund_id uuid REFERENCES funds(id),
  goal_id uuid REFERENCES sinking_goals(id),
  investment_account_id uuid REFERENCES investment_accounts(id),
  amount bigint NOT NULL CHECK (amount > 0),
  description text,
  day_of_month integer NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  next_due_date date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at timestamptz DEFAULT now()
);

-- CRITICAL: Apply RLS immediately after table creation (matches 20260507042401_initial_schema.sql convention)
ALTER TABLE recurring_series ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated users only"
  ON recurring_series FOR ALL
  USING (auth.role() = 'authenticated');
