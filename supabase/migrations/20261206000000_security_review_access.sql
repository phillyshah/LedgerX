-- ============================================================================
-- Security review (Dec 2026) — S1 + S2: who can read and change what.
--
-- WHAT THIS FIXES
--   S2. The app scopes ordinary users and contractors to their OWN
--       transactions (Dashboard → useExpenses({ ownOnly: true })), but the
--       database did not: the expenses SELECT policy let any household member
--       read every household expense, UPDATE/DELETE let any member edit or
--       delete anyone's, and the receipts bucket let any member read, overwrite
--       or delete any object under the household folder. The UI was the only
--       thing hiding a housemate's receipts. Policies now match the app:
--
--       role → operation matrix (expenses; expense_images follows its parent)
--       ┌──────────────────────┬────────────┬──────────────────┬──────────────┐
--       │                      │ SELECT     │ INSERT           │ UPDATE/DELETE│
--       ├──────────────────────┼────────────┼──────────────────┼──────────────┤
--       │ full admin           │ all        │ as self, member  │ all          │
--       │ household admin      │ own + HH   │ as self, member  │ own + HH     │
--       │ member / contractor  │ own only   │ as self, member  │ own, if still│
--       │                      │            │                  │ a member     │
--       │ former member        │ own only   │ —                │ —            │
--       │ other household      │ —          │ —                │ —            │
--       └──────────────────────┴────────────┴──────────────────┴──────────────┘
--       "HH" = households the caller currently belongs to.
--       Reconciliation (Labs) keeps its own RPC-only, SECURITY DEFINER path
--       (can_act_on_expense) — unchanged here, plus read access to the receipt
--       images of expenses it is allowed to act on.
--
--       Storage (receipts bucket, everything except the statements/ and
--       email-inbox/ folders, which keep their own policies):
--         read   — admin; the uploader; a household admin for their
--                  households' folders; or anyone who can SEE a row that
--                  references the object (expense, expense image, invoice,
--                  invoice image, estimate, estimate attachment) — checked
--                  through those tables' own RLS, so attachment visibility can
--                  never drift from record visibility again.
--         write  — upload into a household folder you belong to (unchanged);
--                  overwrite only your own object; delete your own object, or
--                  any object in your households' folders if household admin.
--
--   S1. OCR edge functions get a per-user daily quota (consume_ocr_quota),
--       callable only by the service role.
--
--   Also: get_user_last_activity was REVOKEd from `authenticated` in
--   20260525000000 but PUBLIC still held EXECUTE, so the revoke did nothing.
--   estimate_audience had no caller check at all. Both are server-only now.
--
-- SAFE TO RE-RUN. No data is changed except new indexes and tables.
-- APPLY ORDER: this migration BEFORE deploying the matching edge functions
-- (extract-* call consume_ocr_quota). The frontend in the same release works
-- against both the old and the new policies.
-- ============================================================================

-- ── S1: OCR quota ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ocr_usage (
  user_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind      text NOT NULL,
  day       date NOT NULL,
  calls     integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, kind, day)
);
ALTER TABLE ocr_usage ENABLE ROW LEVEL SECURITY;
-- No policies: nobody reads or writes this through the API.

CREATE OR REPLACE FUNCTION consume_ocr_quota(p_user_id uuid, p_kind text, p_daily_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_calls integer;
BEGIN
  INSERT INTO ocr_usage (user_id, kind, day, calls)
  VALUES (p_user_id, p_kind, (now() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (user_id, kind, day) DO UPDATE SET calls = ocr_usage.calls + 1
  RETURNING calls INTO v_calls;
  RETURN v_calls <= p_daily_limit;
END;
$$;
REVOKE ALL ON FUNCTION consume_ocr_quota(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION consume_ocr_quota(uuid, text, integer) TO service_role;

-- ── Server-only helpers that PUBLIC could still execute ─────────────────────
REVOKE ALL ON FUNCTION get_user_last_activity(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_user_last_activity(uuid) TO service_role;
REVOKE ALL ON FUNCTION estimate_audience(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION estimate_audience(uuid) TO service_role;

-- ── S2: expenses ────────────────────────────────────────────────────────────
-- Writes on an expense: admin, or (creator OR household admin) while the
-- caller still belongs to the expense's household.
CREATE OR REPLACE FUNCTION can_write_expense(p_expense_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT is_admin() OR EXISTS (
    SELECT 1 FROM expenses e
    WHERE e.id = p_expense_id
      AND e.household_id IN (SELECT user_households())
      AND (e.created_by = auth.uid() OR is_household_admin())
  );
$$;
REVOKE ALL ON FUNCTION can_write_expense(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_write_expense(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can view expenses" ON expenses;
DROP POLICY IF EXISTS "Users can update expenses" ON expenses;
DROP POLICY IF EXISTS "Household members can delete expenses" ON expenses;
DROP POLICY IF EXISTS "Household members can create expenses" ON expenses;
DROP POLICY IF EXISTS "Expenses: select by role" ON expenses;
DROP POLICY IF EXISTS "Expenses: insert as self into own household" ON expenses;
DROP POLICY IF EXISTS "Expenses: update by role" ON expenses;
DROP POLICY IF EXISTS "Expenses: delete by role" ON expenses;

CREATE POLICY "Expenses: select by role" ON expenses
  FOR SELECT TO authenticated
  USING (
    is_admin()
    OR created_by = (SELECT auth.uid())
    OR (is_household_admin() AND household_id IN (SELECT user_households()))
  );

-- Previously only household membership was checked, so a member could file
-- an expense under someone else's name. created_by must be the caller.
CREATE POLICY "Expenses: insert as self into own household" ON expenses
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND household_id IN (SELECT user_households())
  );

CREATE POLICY "Expenses: update by role" ON expenses
  FOR UPDATE TO authenticated
  USING (
    is_admin()
    OR ((created_by = (SELECT auth.uid()) OR is_household_admin())
        AND household_id IN (SELECT user_households()))
  )
  WITH CHECK (
    is_admin()
    OR ((created_by = (SELECT auth.uid()) OR is_household_admin())
        AND household_id IN (SELECT user_households()))
  );

CREATE POLICY "Expenses: delete by role" ON expenses
  FOR DELETE TO authenticated
  USING (
    is_admin()
    OR ((created_by = (SELECT auth.uid()) OR is_household_admin())
        AND household_id IN (SELECT user_households()))
  );

-- ── S2: expense_images follows its parent expense ───────────────────────────
DROP POLICY IF EXISTS "Users can view images for their household expenses" ON expense_images;
DROP POLICY IF EXISTS "Users can insert images for their household expenses" ON expense_images;
DROP POLICY IF EXISTS "Users can delete images for their household expenses" ON expense_images;
DROP POLICY IF EXISTS "Expense images: visible with parent" ON expense_images;
DROP POLICY IF EXISTS "Expense images: insert with parent write" ON expense_images;
DROP POLICY IF EXISTS "Expense images: delete with parent write" ON expense_images;

-- The subquery runs under the caller's RLS on expenses, so an image is
-- visible exactly when its expense is.
CREATE POLICY "Expense images: visible with parent" ON expense_images
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM expenses e WHERE e.id = expense_images.expense_id));

CREATE POLICY "Expense images: insert with parent write" ON expense_images
  FOR INSERT TO authenticated
  WITH CHECK (can_write_expense(expense_id));

CREATE POLICY "Expense images: delete with parent write" ON expense_images
  FOR DELETE TO authenticated
  USING (can_write_expense(expense_id));

-- ── S2: duplicate check without household-wide reads ────────────────────────
-- The add/edit forms warn about a likely duplicate (same total, ±1 day,
-- same vendor) anywhere in the household. That used to be a direct SELECT on
-- expenses, which only worked because members could read the whole
-- household. This returns the few matching rows and nothing else.
CREATE OR REPLACE FUNCTION find_expense_duplicates(
  p_household_id uuid, p_total numeric, p_date date, p_vendor text, p_exclude_id uuid DEFAULT NULL
)
RETURNS TABLE (id uuid, expense_date date, vendor text, total numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT e.id, e.expense_date, e.vendor, e.total
  FROM expenses e
  WHERE (is_admin() OR p_household_id IN (SELECT user_households()))
    AND e.household_id = p_household_id
    AND e.total = p_total
    AND e.expense_date BETWEEN p_date - 1 AND p_date + 1
    AND (p_vendor IS NULL OR btrim(p_vendor) = '' OR lower(e.vendor) = lower(btrim(p_vendor)))
    AND (p_exclude_id IS NULL OR e.id <> p_exclude_id)
  ORDER BY e.expense_date DESC, e.id
  LIMIT 5;
$$;
REVOKE ALL ON FUNCTION find_expense_duplicates(uuid, numeric, date, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION find_expense_duplicates(uuid, numeric, date, text, uuid) TO authenticated;

-- ── S2: receipts bucket ─────────────────────────────────────────────────────
-- SECURITY INVOKER on purpose: every EXISTS runs under the caller's RLS, so
-- "can see the object" == "can see a record that points at it".
CREATE OR REPLACE FUNCTION receipt_object_visible(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM expenses e WHERE e.image_path = p_name)
      OR EXISTS (SELECT 1 FROM expense_images ei WHERE ei.image_path = p_name)
      OR EXISTS (SELECT 1 FROM contractor_invoices ci WHERE ci.image_path = p_name)
      OR EXISTS (SELECT 1 FROM invoice_images ii WHERE ii.image_path = p_name)
      OR EXISTS (SELECT 1 FROM estimates es WHERE es.file_path = p_name)
      OR EXISTS (SELECT 1 FROM estimate_attachments ea WHERE ea.file_path = p_name);
$$;
REVOKE ALL ON FUNCTION receipt_object_visible(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION receipt_object_visible(text) TO authenticated;

-- Reconciliation reviewers may act on expenses outside their own scope
-- (documented Labs model, can_act_on_expense). Let them view those receipts.
CREATE OR REPLACE FUNCTION receipt_object_reconcilable(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT is_labs_eligible('labs_cc_reconciliation') AND EXISTS (
    SELECT 1 FROM expenses e
    WHERE (e.image_path = p_name
           OR EXISTS (SELECT 1 FROM expense_images ei WHERE ei.expense_id = e.id AND ei.image_path = p_name))
      AND can_act_on_expense(e.id)
  );
$$;
REVOKE ALL ON FUNCTION receipt_object_reconcilable(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION receipt_object_reconcilable(text) TO authenticated;

-- Lookups by path back the storage checks; without these every signed URL
-- is a sequential scan of six tables.
CREATE INDEX IF NOT EXISTS expenses_image_path_idx ON expenses (image_path) WHERE image_path IS NOT NULL;
CREATE INDEX IF NOT EXISTS expense_images_image_path_idx ON expense_images (image_path);
CREATE INDEX IF NOT EXISTS contractor_invoices_image_path_idx ON contractor_invoices (image_path) WHERE image_path IS NOT NULL;
CREATE INDEX IF NOT EXISTS invoice_images_image_path_idx ON invoice_images (image_path);
CREATE INDEX IF NOT EXISTS estimates_file_path_idx ON estimates (file_path) WHERE file_path IS NOT NULL;
CREATE INDEX IF NOT EXISTS estimate_attachments_file_path_idx ON estimate_attachments (file_path);

DROP POLICY IF EXISTS "Users can view receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can update receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete receipts" ON storage.objects;
DROP POLICY IF EXISTS "Receipts: read with parent record" ON storage.objects;
DROP POLICY IF EXISTS "Receipts: overwrite own object" ON storage.objects;
DROP POLICY IF EXISTS "Receipts: delete own or household-admin" ON storage.objects;

CREATE POLICY "Receipts: read with parent record" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (
      is_admin()
      OR owner_id = (SELECT auth.uid())::text
      OR (is_household_admin()
          AND (storage.foldername(name))[1] IN (SELECT user_households()::text))
      OR receipt_object_visible(name)
      OR receipt_object_reconcilable(name)
    )
  );

CREATE POLICY "Receipts: overwrite own object" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'receipts' AND (is_admin() OR owner_id = (SELECT auth.uid())::text))
  WITH CHECK (
    bucket_id = 'receipts'
    AND (is_admin()
         OR (owner_id = (SELECT auth.uid())::text
             AND (storage.foldername(name))[1] IN (SELECT user_households()::text)))
  );

CREATE POLICY "Receipts: delete own or household-admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'receipts'
    AND (
      is_admin()
      OR owner_id = (SELECT auth.uid())::text
      OR (is_household_admin()
          AND (storage.foldername(name))[1] IN (SELECT user_households()::text))
    )
  );

-- ── Paging support (F2) ─────────────────────────────────────────────────────
-- Keyset pages walk (expense_date DESC, id DESC) inside a household or a
-- submitter's own rows.
CREATE INDEX IF NOT EXISTS expenses_household_date_idx ON expenses (household_id, expense_date DESC, id DESC);
CREATE INDEX IF NOT EXISTS expenses_created_by_date_idx ON expenses (created_by, expense_date DESC, id DESC);
