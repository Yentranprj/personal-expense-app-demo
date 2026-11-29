-- =============================================================================
-- Atomic sinking-goal delete
-- Migration: 20261015112130_delete_sinking_goal_rpc (renamed from 20261015180000 on 2026-10-20 to match the live history version)
-- Purpose: code-review finding on deleteSinkingGoal. The client ran stamp updates,
-- goal-only row delete and goal delete as three separate calls, so a failure after
-- step 2 left the goal alive with its history gone. One function = one transaction:
-- all three steps commit together or none do.
-- Same order and stamp text as src/lib/goalStamp.ts (idempotent).
-- SECURITY INVOKER: RLS still applies as the signed-in user.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.delete_sinking_goal(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  SELECT name INTO v_name FROM sinking_goals WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Goal % not found', p_id;
  END IF;

  -- (1) stamp the goal name into fund-linked rows, skipping already-stamped ones
  UPDATE transactions
  SET description = CASE
    WHEN coalesce(description, '') = '' THEN format('Was "%s"', v_name)
    ELSE format('%s — was "%s"', description, v_name)
  END
  WHERE goal_id = p_id
    AND fund_id IS NOT NULL
    AND coalesce(description, '') <> format('Was "%s"', v_name)
    AND coalesce(description, '') NOT LIKE '% — was "' || replace(replace(replace(v_name, '\', '\\'), '%', '\%'), '_', '\_') || '"';

  -- (2) goal-only rows would become fund-less orphans (fund-or-goal CHECK)
  DELETE FROM transactions WHERE goal_id = p_id AND fund_id IS NULL;

  -- (3) the goal; FK ON DELETE SET NULL clears goal_id on the stamped rows
  DELETE FROM sinking_goals WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_sinking_goal(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_sinking_goal(uuid) TO authenticated;
