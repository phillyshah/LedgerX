-- requires: full-replay
-- Security review S3 (verified sender addresses) and S4 (atomic, idempotent
-- statement confirmation). Runs on the real migrations via scripts/test-db.sh.
SET client_min_messages = notice;

CREATE OR REPLACE FUNCTION pg_temp.eq(p_label text, p_got text, p_want text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_got IS DISTINCT FROM p_want THEN
    RAISE EXCEPTION 'FAIL: % — got %, want %', p_label, p_got, p_want;
  END IF;
  RAISE NOTICE '✓ %', p_label;
END $$;

-- Run SQL as a signed-in user; return its single value, or 'ERR:<message>'.
CREATE OR REPLACE FUNCTION pg_temp.as_user(p_uid uuid, p_sql text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql INTO v;
  RESET ROLE;
  RETURN v;
EXCEPTION WHEN others THEN
  RESET ROLE;
  RETURN 'ERR:' || SQLERRM;
END $$;

-- Run SQL as the service role (owner context here); 'ERR:<message>' on error.
CREATE OR REPLACE FUNCTION pg_temp.svc(p_sql text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  EXECUTE p_sql INTO v;
  RETURN v;
EXCEPTION WHEN others THEN
  RETURN 'ERR:' || SQLERRM;
END $$;

INSERT INTO households (id, name) VALUES ('10000000-0000-0000-0000-0000000000a1', 'Casa');
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('20000000-0000-0000-0000-0000000000a1', 'boss@ledgerx.local', '{"username":"bossuser"}'),
  ('20000000-0000-0000-0000-0000000000a2', 'mal@ledgerx.local',  '{"username":"maluser"}'),
  ('20000000-0000-0000-0000-0000000000a3', 'ex@ledgerx.local',   '{"username":"exadmin"}');
DELETE FROM user_roles WHERE user_id::text LIKE '20000000-0000-0000-0000-0000000000a%';
INSERT INTO user_roles (user_id, is_admin) VALUES
  ('20000000-0000-0000-0000-0000000000a1', true),
  ('20000000-0000-0000-0000-0000000000a2', false),
  ('20000000-0000-0000-0000-0000000000a3', false);

-- ── S3 ─────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  boss uuid := '20000000-0000-0000-0000-0000000000a1';
  mal  uuid := '20000000-0000-0000-0000-0000000000a2';
  row_boss uuid; row_mal uuid; v text;
BEGIN
  -- Both claim the same address; neither may self-verify on insert.
  PERFORM pg_temp.as_user(boss, $q$insert into user_sender_emails (user_id, email, verified_at) values (auth.uid(), ' Boss@Example.com ', now()) returning id$q$);
  PERFORM pg_temp.as_user(mal,  $q$insert into user_sender_emails (user_id, email) values (auth.uid(), 'boss@example.com') returning id$q$);
  SELECT id INTO row_boss FROM user_sender_emails WHERE user_id = boss;
  SELECT id INTO row_mal  FROM user_sender_emails WHERE user_id = mal;
  PERFORM pg_temp.eq('insert normalises the address', (SELECT email FROM user_sender_emails WHERE id = row_boss), 'boss@example.com');
  PERFORM pg_temp.eq('client cannot insert a pre-verified row', (SELECT (verified_at IS NULL)::text FROM user_sender_emails WHERE id = row_boss), 'true');
  PERFORM pg_temp.eq('unverified address routes nowhere', pg_temp.svc($q$select resolve_sender_email('boss@example.com')$q$), NULL);
  PERFORM pg_temp.eq('authenticated cannot call the resolver',
    left(pg_temp.as_user(mal, $q$select resolve_sender_email('boss@example.com')$q$), 4), 'ERR:');
  PERFORM pg_temp.eq('code hash column is not readable by the owner',
    left(pg_temp.as_user(boss, $q$select verification_code_hash from user_sender_emails limit 1$q$), 4), 'ERR:');
  PERFORM pg_temp.eq('owner can read their own safe columns',
    pg_temp.as_user(boss, $q$select count(*) from (select id, email, verified_at from user_sender_emails) x$q$), '1');

  -- Challenge (what the edge function does after mailing the code).
  PERFORM pg_temp.eq('challenge is set',
    pg_temp.svc(format($q$select set_sender_email_challenge(%L, %L, encode(sha256(convert_to(%L || ':123456', 'UTF8')), 'hex'))$q$, row_boss, boss, row_boss)), 'sent');
  PERFORM pg_temp.eq('resend is throttled',
    pg_temp.svc(format($q$select set_sender_email_challenge(%L, %L, 'x')$q$, row_boss, boss)), 'too_soon');
  PERFORM pg_temp.eq('cannot challenge someone else''s row',
    pg_temp.svc(format($q$select set_sender_email_challenge(%L, %L, 'x')$q$, row_boss, mal)), 'not_found');
  PERFORM pg_temp.eq('another user cannot confirm my row',
    pg_temp.as_user(mal, format($q$select confirm_sender_email(%L, '123456')$q$, row_boss)), 'not_found');
  PERFORM pg_temp.eq('wrong code is rejected',
    pg_temp.as_user(boss, format($q$select confirm_sender_email(%L, '000000')$q$, row_boss)), 'invalid');
  PERFORM pg_temp.eq('right code verifies',
    pg_temp.as_user(boss, format($q$select confirm_sender_email(%L, ' 123456 ')$q$, row_boss)), 'verified');
  PERFORM pg_temp.eq('verified address now resolves to its owner',
    pg_temp.svc($q$select resolve_sender_email(' BOSS@example.com')$q$), boss::text);

  -- The squatter's pending row can never be verified now.
  UPDATE user_sender_emails
    SET verification_code_hash = encode(sha256(convert_to(row_mal::text || ':999999', 'UTF8')), 'hex'),
        verification_expires_at = now() + interval '5 minutes'
    WHERE id = row_mal;
  PERFORM pg_temp.eq('second account cannot verify an owned address',
    pg_temp.as_user(mal, format($q$select confirm_sender_email(%L, '999999')$q$, row_mal)), 'taken');
  PERFORM pg_temp.eq('nor add it again once owned',
    left(pg_temp.as_user(mal, $q$insert into user_sender_emails (user_id, email) values (auth.uid(), 'boss@example.com') returning id$q$), 22), 'ERR:sender_email_taken');

  -- Brute force cap.
  INSERT INTO user_sender_emails (user_id, email) VALUES (mal, 'mal@example.com');
  SELECT id INTO row_mal FROM user_sender_emails WHERE user_id = mal AND email = 'mal@example.com';
  UPDATE user_sender_emails
    SET verification_code_hash = 'nope', verification_expires_at = now() + interval '5 minutes'
    WHERE id = row_mal;
  FOR i IN 1..5 LOOP
    PERFORM pg_temp.as_user(mal, format($q$select confirm_sender_email(%L, '111111')$q$, row_mal));
  END LOOP;
  PERFORM pg_temp.eq('sixth guess is refused outright',
    pg_temp.as_user(mal, format($q$select confirm_sender_email(%L, '111111')$q$, row_mal)), 'too_many_attempts');

  -- Revoked sender (row deleted) loses routing immediately.
  PERFORM pg_temp.as_user(boss, $q$delete from user_sender_emails where email = 'boss@example.com' returning id$q$);
  PERFORM pg_temp.eq('removed address stops routing', pg_temp.svc($q$select resolve_sender_email('boss@example.com')$q$), NULL);
END $$;

-- Grandfathering of pre-existing rows is exercised by re-running the
-- migration's own UPDATEs on a fresh copy of the rules.
DO $$
BEGIN
  CREATE TEMP TABLE gf (user_id uuid, email text, created_at timestamptz, verified_at timestamptz, verified_via text);
  INSERT INTO gf VALUES
    ('20000000-0000-0000-0000-0000000000a1', 'solo@x.com', now(), NULL, NULL),
    ('20000000-0000-0000-0000-0000000000a1', 'dup@x.com',  now(), NULL, NULL),
    ('20000000-0000-0000-0000-0000000000a2', 'dup@x.com',  now(), NULL, NULL);
  UPDATE gf u SET verified_at = u.created_at, verified_via = 'grandfathered'
   WHERE u.verified_at IS NULL AND u.verified_via IS NULL
     AND NOT EXISTS (SELECT 1 FROM gf o WHERE o.email = u.email AND o.user_id <> u.user_id);
  PERFORM pg_temp.eq('unambiguous legacy address is grandfathered',
    (SELECT verified_via FROM gf WHERE email = 'solo@x.com'), 'grandfathered');
  PERFORM pg_temp.eq('address claimed by two accounts is not',
    (SELECT count(*)::text FROM gf WHERE email = 'dup@x.com' AND verified_at IS NULL), '2');
END $$;

-- ── S4 ─────────────────────────────────────────────────────────────────────
INSERT INTO statement_email_drafts (id, token, user_id, card_label, household_ids, source_type, line_items)
VALUES
  ('50000000-0000-0000-0000-000000000001', 'AAAAAA', '20000000-0000-0000-0000-0000000000a1', 'Chase Ink',
   ARRAY['10000000-0000-0000-0000-0000000000a1']::uuid[], 'pdf',
   '[{"date":"2026-11-01","description":"Home Depot","amount":42.5}]'),
  ('50000000-0000-0000-0000-000000000002', 'BBBBBB', '20000000-0000-0000-0000-0000000000a1', 'Amex', '{}', 'csv', '[]'),
  ('50000000-0000-0000-0000-000000000003', 'CCCCCC', '20000000-0000-0000-0000-0000000000a3', 'Visa', '{}', 'csv', '[]');

DO $$
DECLARE
  boss text := '20000000-0000-0000-0000-0000000000a1';
  d1 text := '50000000-0000-0000-0000-000000000001';
  d2 text := '50000000-0000-0000-0000-000000000002';
  d3 text := '50000000-0000-0000-0000-000000000003';
  hh text := '{10000000-0000-0000-0000-0000000000a1}';
  good text := '[{"date":"2026-11-01","description":"Home Depot","amount":42.5},{"date":"2026-11-03","description":"Lowes","amount":19.99}]';
  s1 text; s2 text; rev int;
BEGIN
  PERFORM pg_temp.eq('authenticated cannot promote a draft',
    left(pg_temp.as_user(boss::uuid, format($q$select promote_statement_email_draft(%L, %L, 0, 'x', null, null, '{}', '[]')$q$, d1, boss)), 4), 'ERR:');

  -- An edit bumps the revision; confirming against the old one is refused.
  UPDATE statement_email_drafts SET card_label = 'Chase Ink 1234' WHERE id = d1::uuid;
  SELECT revision INTO rev FROM statement_email_drafts WHERE id = d1::uuid;
  PERFORM pg_temp.eq('edit bumps revision', rev::text, '1');
  PERFORM pg_temp.eq('stale revision is refused',
    pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 0, 'Chase', null, null, %L, %L)$q$, d1, boss, hh, good)), 'ERR:draft_stale');

  -- A bad row anywhere means nothing is written at all.
  PERFORM pg_temp.eq('invalid line item aborts the whole promotion',
    pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 1, 'Chase', null, null, %L, %L)$q$, d1, boss, hh,
      '[{"date":"2026-11-01","description":"ok","amount":1},{"date":"2026-11-02","description":"","amount":5}]')), 'ERR:invalid_line_item');
  PERFORM pg_temp.eq('impossible date aborts too',
    left(pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 1, 'Chase', null, null, %L, %L)$q$, d1, boss, hh,
      '[{"date":"2026-02-30","description":"x","amount":5}]')), 4), 'ERR:');
  PERFORM pg_temp.eq('unknown household aborts too',
    pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 1, 'Chase', null, null, %L, %L)$q$, d1, boss,
      '{99999999-0000-0000-0000-000000000000}', good)), 'ERR:unknown_household');
  PERFORM pg_temp.eq('no partial statement after failures',
    (SELECT count(*)::text FROM credit_card_statements WHERE source_draft_id = d1::uuid), '0');
  PERFORM pg_temp.eq('draft still open after failures',
    (SELECT status FROM statement_email_drafts WHERE id = d1::uuid), 'draft');

  -- Happy path, then a duplicate delivery.
  s1 := pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 1, ' Chase Ink 1234 ', '2026-10-15', '2026-11-14', %L, %L)$q$, d1, boss, hh, good));
  PERFORM pg_temp.eq('promotion returns a statement id', (s1 ~ '^[0-9a-f-]{36}$')::text, 'true');
  PERFORM pg_temp.eq('all line items written', (SELECT count(*)::text FROM statement_line_items WHERE statement_id = s1::uuid), '2');
  PERFORM pg_temp.eq('household tag written', (SELECT count(*)::text FROM statement_households WHERE statement_id = s1::uuid), '1');
  PERFORM pg_temp.eq('statement is ready and owned by the admin',
    (SELECT status || '/' || uploaded_by::text || '/' || card_label FROM credit_card_statements WHERE id = s1::uuid), 'ready/' || boss || '/Chase Ink 1234');
  PERFORM pg_temp.eq('draft is confirmed and linked',
    (SELECT status || '/' || statement_id::text FROM statement_email_drafts WHERE id = d1::uuid), 'confirmed/' || s1);
  s2 := pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 1, 'whatever', null, null, '{}', '[]')$q$, d1, boss));
  PERFORM pg_temp.eq('duplicate confirm returns the SAME statement', s2, s1);
  PERFORM pg_temp.eq('and creates nothing new', (SELECT count(*)::text FROM credit_card_statements WHERE source_draft_id = d1::uuid), '1');

  -- Cancel vs confirm: once cancelled, confirm cannot resurrect it.
  UPDATE statement_email_drafts SET status = 'cancelled' WHERE id = d2::uuid;
  PERFORM pg_temp.eq('cancelled draft cannot be confirmed',
    pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 1, 'Amex', null, null, '{}', %L)$q$, d2, boss, good)), 'ERR:draft_not_open');

  -- Owner who is no longer an admin cannot confirm their old draft.
  PERFORM pg_temp.eq('non-admin owner is refused',
    pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 0, 'Visa', null, null, '{}', %L)$q$, d3, '20000000-0000-0000-0000-0000000000a3', good)), 'ERR:not_authorized');
  PERFORM pg_temp.eq('an admin who does not own the draft is refused',
    pg_temp.svc(format($q$select promote_statement_email_draft(%L, %L, 0, 'Visa', null, null, '{}', %L)$q$, d3, boss, good)), 'ERR:not_authorized');

  -- The unique link is a backstop even outside the function.
  PERFORM pg_temp.eq('second statement for one draft is impossible',
    left(pg_temp.svc(format($q$insert into credit_card_statements (uploaded_by, card_label, file_path, source_draft_id) values (%L, 'x', 'x', %L) returning id$q$, boss, d1)), 4), 'ERR:');
END $$;
