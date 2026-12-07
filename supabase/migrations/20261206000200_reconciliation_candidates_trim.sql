-- Security/performance review F3 — bound the reconciliation candidate payload.
--
-- list_reconciliation_candidates() shipped every eligible expense across every
-- Labs household, each with its full OCR transcript, and the browser then
-- threw away the ones already matched on another statement. Now:
--   * expenses already claimed by a DIFFERENT statement are filtered here
--     (ones matched on THIS statement stay, the UI shows their details);
--   * transcript comes back NULL — nothing in the matching UI reads it, and it
--     was the bulk of the payload. The column stays in the result type so the
--     signature (and grants) are unchanged and old clients keep working.
-- Deliberately NOT date-windowed: the manual "browse all receipts" picker
-- (rankAllForBrowse) intentionally surfaces receipts with far-off dates.

CREATE OR REPLACE FUNCTION list_reconciliation_candidates(p_statement_id uuid DEFAULT NULL)
RETURNS TABLE (
  id             uuid,
  expense_date   date,
  vendor         text,
  total          numeric,
  currency       text,
  category       text,
  notes          text,
  transcript     text,
  household_id   uuid,
  household_name text,
  image_path     text,
  image_mime     text,
  image_width    integer,
  image_height   integer,
  created_by     uuid,
  submitter_username text,
  paid_at        timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
  SELECT
    e.id, e.expense_date, e.vendor, e.total, e.currency, e.category, e.notes,
    NULL::text AS transcript,
    e.household_id, h.name AS household_name,
    e.image_path, e.image_mime, e.image_width, e.image_height,
    e.created_by, up.username AS submitter_username, e.paid_at
  FROM expenses e
  JOIN households h ON h.id = e.household_id
  LEFT JOIN user_profiles up ON up.id = e.created_by
  WHERE is_labs_eligible('labs_cc_reconciliation')
    AND (
      is_admin()
      OR (
        COALESCE((h.features_enabled->>'labs_cc_reconciliation')::boolean, false)
        AND (
          e.created_by = auth.uid()
          OR NOT EXISTS (
            SELECT 1 FROM user_roles r
            WHERE r.user_id = e.created_by
              AND (r.is_admin OR r.is_household_admin)
          )
        )
      )
    )
    AND (
      NOT EXISTS (SELECT 1 FROM statement_households sh WHERE sh.statement_id = p_statement_id)
      OR e.household_id IN (SELECT sh.household_id FROM statement_households sh WHERE sh.statement_id = p_statement_id)
      OR e.category IS NULL
    )
    -- Already claimed by another statement → not a candidate here.
    AND NOT EXISTS (
      SELECT 1 FROM statement_line_items li
      WHERE li.matched_expense_id = e.id
        AND li.statement_id IS DISTINCT FROM p_statement_id
    );
$$;
REVOKE ALL ON FUNCTION list_reconciliation_candidates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION list_reconciliation_candidates(uuid) TO authenticated;
