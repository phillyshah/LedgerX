-- ============================================================================
-- Security review (Dec 2026) — S3 + S4: who an email is "from", and making a
-- statement confirmation all-or-nothing.
--
-- S3. SENDER ADDRESSES MUST BE PROVEN.
--     Anyone could add any address to their own "forwarding addresses" list —
--     including someone else's — and resolve_sender_email() picked one
--     matching row at random (LIMIT 1 over a per-user uniqueness rule). An
--     address now has to be verified with a 6-digit code mailed to it
--     (edge function sender-email-verification + confirm_sender_email below),
--     only verified rows route mail, and an address can be verified by at most
--     one account.
--
--     Existing addresses: rows whose address belongs to exactly ONE account
--     are grandfathered as verified (verified_via = 'grandfathered') so mail
--     forwarding keeps working on deploy day. Addresses claimed by two or more
--     accounts are left UNVERIFIED for everyone — that is exactly the
--     ambiguous case this closes — and those users have to verify again.
--
-- S4. STATEMENT CONFIRMATION IS ONE TRANSACTION.
--     statement-email used to insert the statement, then its line items, then
--     its households, then mark the draft — four separate requests, with the
--     line-item and household errors only logged. A failure in the middle
--     left a "ready" statement with missing lines, and two deliveries of the
--     same "confirm" could both create a statement. promote_statement_email_
--     draft() does it all under a row lock on the draft, checks the revision
--     the admin was shown, re-checks admin rights, validates every line, and
--     is idempotent: a second call for a confirmed draft returns the SAME
--     statement id. credit_card_statements.source_draft_id is UNIQUE, so even
--     a bug elsewhere cannot promote one draft twice.
--
--     statement_email_ingest records each processed inbound message so a
--     redelivery (poller retry, IMAP flag lost) is recognised and skipped.
--
-- SAFE TO RE-RUN.
-- APPLY ORDER: this migration, then the edge functions inbound-email,
-- statement-email and sender-email-verification, then the frontend.
-- ============================================================================

-- ── S3: verified sender addresses ───────────────────────────────────────────
ALTER TABLE user_sender_emails
  ADD COLUMN IF NOT EXISTS verified_at             timestamptz,
  ADD COLUMN IF NOT EXISTS verified_via            text,
  ADD COLUMN IF NOT EXISTS verification_code_hash  text,
  ADD COLUMN IF NOT EXISTS verification_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_sent_at    timestamptz,
  ADD COLUMN IF NOT EXISTS verification_attempts   integer NOT NULL DEFAULT 0;

-- Normalise what is stored so uniqueness and lookups agree.
UPDATE user_sender_emails SET email = lower(btrim(email)) WHERE email <> lower(btrim(email));

-- Grandfather unambiguous addresses (first run only: verified_via IS NULL).
UPDATE user_sender_emails u
SET verified_at = COALESCE(u.created_at, now()), verified_via = 'grandfathered'
WHERE u.verified_at IS NULL
  AND u.verified_via IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM user_sender_emails o
    WHERE o.email = u.email AND o.user_id <> u.user_id
  );
-- Mark the ambiguous ones so a re-run does not grandfather them later.
UPDATE user_sender_emails u
SET verified_via = 'needs-verification'
WHERE u.verified_at IS NULL AND u.verified_via IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS user_sender_emails_one_verified_owner
  ON user_sender_emails (email) WHERE verified_at IS NOT NULL;

-- Clients may add and remove their own addresses (existing policies) but can
-- never mark one verified, or plant a code, or claim one someone else has
-- already verified.
CREATE OR REPLACE FUNCTION user_sender_emails_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.email := lower(btrim(NEW.email));
  IF NEW.email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RAISE EXCEPTION 'invalid email address' USING ERRCODE = '22023';
  END IF;
  NEW.verified_at := NULL;
  NEW.verified_via := NULL;
  NEW.verification_code_hash := NULL;
  NEW.verification_expires_at := NULL;
  NEW.verification_sent_at := NULL;
  NEW.verification_attempts := 0;
  IF EXISTS (
    SELECT 1 FROM user_sender_emails o
    WHERE o.email = NEW.email AND o.user_id <> NEW.user_id AND o.verified_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'sender_email_taken' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_sender_emails_guard ON user_sender_emails;
CREATE TRIGGER trg_user_sender_emails_guard
  BEFORE INSERT ON user_sender_emails
  FOR EACH ROW EXECUTE FUNCTION user_sender_emails_guard();

-- Only verified addresses route mail; an ambiguous address routes nowhere.
CREATE OR REPLACE FUNCTION resolve_sender_email(p_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN count(DISTINCT user_id) = 1 THEN min(user_id::text)::uuid END
  FROM user_sender_emails
  WHERE email = lower(btrim(p_email))
    AND verified_at IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION resolve_sender_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION resolve_sender_email(text) TO service_role;

-- Called by the sender-email-verification edge function (service role) after
-- it mails the code. Stores only a hash; the code never reaches the browser.
CREATE OR REPLACE FUNCTION set_sender_email_challenge(p_id uuid, p_user_id uuid, p_code_hash text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE r user_sender_emails%ROWTYPE;
BEGIN
  SELECT * INTO r FROM user_sender_emails WHERE id = p_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF r.verified_at IS NOT NULL THEN RETURN 'already_verified'; END IF;
  IF r.verification_sent_at IS NOT NULL AND r.verification_sent_at > now() - interval '60 seconds' THEN
    RETURN 'too_soon';
  END IF;
  UPDATE user_sender_emails
  SET verification_code_hash = p_code_hash,
      verification_expires_at = now() + interval '30 minutes',
      verification_sent_at = now(),
      verification_attempts = 0
  WHERE id = p_id;
  RETURN 'sent';
END;
$$;
REVOKE ALL ON FUNCTION set_sender_email_challenge(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION set_sender_email_challenge(uuid, uuid, text) TO service_role;

-- The signed-in user types the code they received. Hash = sha256 of
-- "<row id>:<code>" in hex, identical to the edge function's.
CREATE OR REPLACE FUNCTION confirm_sender_email(p_id uuid, p_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r user_sender_emails%ROWTYPE;
  v_hash text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'not_found'; END IF;
  SELECT * INTO r FROM user_sender_emails WHERE id = p_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF r.verified_at IS NOT NULL THEN RETURN 'verified'; END IF;
  IF r.verification_code_hash IS NULL OR r.verification_expires_at < now() THEN RETURN 'expired'; END IF;
  IF r.verification_attempts >= 5 THEN RETURN 'too_many_attempts'; END IF;

  v_hash := encode(sha256(convert_to(p_id::text || ':' || btrim(COALESCE(p_code, '')), 'UTF8')), 'hex');
  IF v_hash <> r.verification_code_hash THEN
    UPDATE user_sender_emails SET verification_attempts = verification_attempts + 1 WHERE id = p_id;
    RETURN 'invalid';
  END IF;

  IF EXISTS (
    SELECT 1 FROM user_sender_emails o
    WHERE o.email = r.email AND o.id <> r.id AND o.verified_at IS NOT NULL
  ) THEN
    RETURN 'taken';
  END IF;

  UPDATE user_sender_emails
  SET verified_at = now(), verified_via = 'code',
      verification_code_hash = NULL, verification_expires_at = NULL, verification_attempts = 0
  WHERE id = p_id;
  RETURN 'verified';
END;
$$;
REVOKE ALL ON FUNCTION confirm_sender_email(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION confirm_sender_email(uuid, text) TO authenticated;

-- The code hash must not be readable even by its owner.
REVOKE SELECT ON user_sender_emails FROM anon, authenticated;
GRANT SELECT (id, user_id, email, label, created_at, verified_at, verified_via, verification_sent_at)
  ON user_sender_emails TO authenticated;

-- ── S4: atomic, idempotent statement confirmation ───────────────────────────
ALTER TABLE statement_email_drafts
  ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION statement_email_drafts_bump_revision()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.revision := OLD.revision + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_statement_email_drafts_revision ON statement_email_drafts;
CREATE TRIGGER trg_statement_email_drafts_revision
  BEFORE UPDATE ON statement_email_drafts
  FOR EACH ROW EXECUTE FUNCTION statement_email_drafts_bump_revision();

ALTER TABLE credit_card_statements
  ADD COLUMN IF NOT EXISTS source_draft_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS credit_card_statements_source_draft_uidx
  ON credit_card_statements (source_draft_id) WHERE source_draft_id IS NOT NULL;

CREATE OR REPLACE FUNCTION promote_statement_email_draft(
  p_draft_id       uuid,
  p_actor          uuid,
  p_revision       integer,
  p_card_label     text,
  p_period_start   date,
  p_period_end     date,
  p_household_ids  uuid[],
  p_line_items     jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  d            statement_email_drafts%ROWTYPE;
  v_statement  uuid;
  v_item       jsonb;
  v_n          integer;
BEGIN
  SELECT * INTO d FROM statement_email_drafts WHERE id = p_draft_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'draft_not_found' USING ERRCODE = 'P0002';
  END IF;

  -- Idempotent: a redelivered or concurrent "confirm" gets the same answer.
  IF d.status = 'confirmed' AND d.statement_id IS NOT NULL THEN
    RETURN d.statement_id;
  END IF;
  IF d.status <> 'draft' THEN
    RAISE EXCEPTION 'draft_not_open' USING ERRCODE = '55000';
  END IF;
  IF d.expires_at < now() THEN
    RAISE EXCEPTION 'draft_expired' USING ERRCODE = '55000';
  END IF;
  IF d.revision <> p_revision THEN
    RAISE EXCEPTION 'draft_stale' USING ERRCODE = '40001';
  END IF;

  -- The caller must still be the draft's owner AND a full admin right now.
  IF d.user_id <> p_actor OR NOT EXISTS (
    SELECT 1 FROM user_roles r WHERE r.user_id = p_actor AND r.is_admin
  ) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;

  IF p_card_label IS NULL OR btrim(p_card_label) = '' THEN
    RAISE EXCEPTION 'card_label_required' USING ERRCODE = '22023';
  END IF;
  IF p_period_start IS NOT NULL AND p_period_end IS NOT NULL AND p_period_end < p_period_start THEN
    RAISE EXCEPTION 'period_reversed' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_line_items) <> 'array' OR jsonb_array_length(p_line_items) = 0 THEN
    RAISE EXCEPTION 'no_line_items' USING ERRCODE = '22023';
  END IF;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_line_items) LOOP
    IF (v_item->>'date') IS NULL OR (v_item->>'date') !~ '^\d{4}-\d{2}-\d{2}$'
       OR COALESCE(btrim(v_item->>'description'), '') = ''
       OR (v_item->>'amount') IS NULL OR (v_item->>'amount')::numeric <= 0 THEN
      RAISE EXCEPTION 'invalid_line_item' USING ERRCODE = '22023';
    END IF;
    PERFORM (v_item->>'date')::date;  -- rejects 2026-02-30
  END LOOP;
  SELECT count(*) INTO v_n FROM unnest(COALESCE(p_household_ids, '{}')) h
  WHERE NOT EXISTS (SELECT 1 FROM households x WHERE x.id = h);
  IF v_n > 0 THEN
    RAISE EXCEPTION 'unknown_household' USING ERRCODE = '22023';
  END IF;

  INSERT INTO credit_card_statements
    (uploaded_by, card_label, period_start, period_end, file_path, file_mime, source_type, status, source_draft_id)
  VALUES
    (d.user_id, btrim(p_card_label), p_period_start, p_period_end,
     COALESCE(d.file_path, 'pending'), d.file_mime, d.source_type, 'ready', d.id)
  RETURNING id INTO v_statement;

  INSERT INTO statement_line_items (statement_id, line_date, description, amount, currency)
  SELECT v_statement, (i->>'date')::date, btrim(i->>'description'), round((i->>'amount')::numeric, 2), 'USD'
  FROM jsonb_array_elements(p_line_items) i;

  INSERT INTO statement_households (statement_id, household_id)
  SELECT DISTINCT v_statement, h FROM unnest(COALESCE(p_household_ids, '{}')) h;

  UPDATE statement_email_drafts
  SET status = 'confirmed', statement_id = v_statement,
      card_label = btrim(p_card_label), period_start = p_period_start, period_end = p_period_end,
      household_ids = COALESCE(p_household_ids, '{}'), line_items = p_line_items
  WHERE id = d.id;

  RETURN v_statement;
END;
$$;
REVOKE ALL ON FUNCTION promote_statement_email_draft(uuid, uuid, integer, text, date, date, uuid[], jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION promote_statement_email_draft(uuid, uuid, integer, text, date, date, uuid[], jsonb)
  TO service_role;

-- Durable record of processed inbound statement mail, keyed by Message-ID
-- (or a hash of the message when it has none). Written only after the
-- message's effect is committed, and checked before doing anything.
CREATE TABLE IF NOT EXISTS statement_email_ingest (
  message_key  text PRIMARY KEY,
  draft_id     uuid REFERENCES statement_email_drafts(id) ON DELETE SET NULL,
  outcome      text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE statement_email_ingest ENABLE ROW LEVEL SECURITY;
-- No policies: service role only.
