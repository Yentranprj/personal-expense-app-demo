-- =============================================================================
-- Add archived_at to sinking_goal_balances view
-- Migration: 20260915175343_add_archived_at_to_sinking_goal_balances_view
-- Recovered in Phase 15.3 from Seoul supabase_migrations.schema_migrations (read-only);
-- this migration ran but was never committed. Already applied on Seoul and present
-- on Singapore via the schema dump. Do not re-apply.
-- =============================================================================

CREATE OR REPLACE VIEW sinking_goal_balances AS
 SELECT sg.id,
    sg.name,
    sg.target_amount,
    sg.sort_order,
    (COALESCE(sum(
        CASE
            WHEN (t.direction = 'fund-in'::text) THEN t.amount
            ELSE (0)::bigint
        END), (0)::numeric) - COALESCE(sum(
        CASE
            WHEN (t.direction = 'fund-out'::text) THEN t.amount
            ELSE (0)::bigint
        END), (0)::numeric)) AS balance,
    sg.archived_at
   FROM (sinking_goals sg
     LEFT JOIN transactions t ON ((t.goal_id = sg.id)))
  GROUP BY sg.id, sg.name, sg.target_amount, sg.sort_order, sg.archived_at
  ORDER BY sg.sort_order;
