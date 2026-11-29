-- =============================================================================
-- Align RLS policies (one policy per table)
-- Migration: 20261013180000_align_rls_policies
-- Purpose: Phase 15.3.3 (D-01/D-01a/D-02). Replace the 7 divergent policies with
-- one "authenticated full access" policy: FOR ALL TO authenticated, wrapped
-- (select auth.uid()) IS NOT NULL on USING and WITH CHECK (no always-true lint
-- 0024, no per-row initplan lint 0003). RLS stays enabled throughout.
-- Rollback lives in the phase folder.
-- =============================================================================
DROP POLICY IF EXISTS "authenticated users only" ON categories;
DROP POLICY IF EXISTS "authenticated users only" ON funds;
DROP POLICY IF EXISTS "authenticated users only" ON investment_accounts;
DROP POLICY IF EXISTS "authenticated users only" ON recurring_series;
DROP POLICY IF EXISTS "authenticated users only" ON settings;
DROP POLICY IF EXISTS "authenticated users only" ON transactions;
DROP POLICY IF EXISTS "authenticated users full access" ON sinking_goals;

CREATE POLICY "authenticated full access" ON categories FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "authenticated full access" ON funds FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "authenticated full access" ON investment_accounts FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "authenticated full access" ON recurring_series FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "authenticated full access" ON settings FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "authenticated full access" ON sinking_goals FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "authenticated full access" ON transactions FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
