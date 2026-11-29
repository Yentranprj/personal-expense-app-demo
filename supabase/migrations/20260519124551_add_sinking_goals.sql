-- =============================================================================
-- Add sinking_goals
-- Migration: 20260519124551_add_sinking_goals
-- Recovered in Phase 15.3 from Seoul supabase_migrations.schema_migrations (read-only);
-- this migration ran but was never committed. Already applied on Seoul and present
-- on Singapore via the schema dump. Do not re-apply.
-- =============================================================================

-- Table
CREATE TABLE sinking_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  target_amount bigint NOT NULL,
  sort_order smallint NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE sinking_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated users full access" ON sinking_goals
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL);

-- FK on transactions
ALTER TABLE transactions ADD COLUMN goal_id uuid REFERENCES sinking_goals(id) ON DELETE SET NULL;

-- Aggregation view
CREATE VIEW sinking_goal_balances AS
SELECT
  sg.id,
  sg.name,
  sg.target_amount,
  sg.sort_order,
  COALESCE(SUM(CASE WHEN t.direction = 'fund-in'  THEN t.amount ELSE 0 END), 0)
  - COALESCE(SUM(CASE WHEN t.direction = 'fund-out' THEN t.amount ELSE 0 END), 0) AS balance
FROM sinking_goals sg
LEFT JOIN transactions t ON t.goal_id = sg.id
GROUP BY sg.id, sg.name, sg.target_amount, sg.sort_order
ORDER BY sg.sort_order;

-- Seed
INSERT INTO sinking_goals (name, target_amount, sort_order) VALUES
  ('New bike', 50000000, 0),
  ('Laptop',   50000000, 1);
