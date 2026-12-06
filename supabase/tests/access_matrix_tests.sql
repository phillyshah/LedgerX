-- requires: full-replay
-- Access matrix for expenses, expense_images, invoices and the receipts bucket
-- (security review S2). Runs against the REAL policies produced by replaying
-- every migration — see scripts/test-db.sh. Each assertion impersonates a user
-- the same way PostgREST does (role authenticated + request.jwt.claim.sub).
--
-- Cast:
--   adm  full admin (member of nothing)
--   ha   household admin of H1
--   m1   ordinary member of H1        m2  ordinary member of H1
--   con  contractor in H1             out ordinary member of H2 only
--   fmr  former member of H1 (left after filing an expense)
--   lab  household admin of H2, with Labs reconciliation enabled on H1 & H2

SET client_min_messages = notice;

-- ── Test helpers ────────────────────────────────────────────────────────────
-- Count rows a user can see. -1 means the query itself was refused.
CREATE OR REPLACE FUNCTION pg_temp.seen(p_uid uuid, p_sql text) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE p_sql INTO n;
  RESET ROLE;
  RETURN n;
EXCEPTION WHEN others THEN
  RESET ROLE;
  RETURN -1;
END $$;

-- Run a write as a user and ROLL IT BACK. Returns rows affected, or -1 when
-- refused with an error (RLS WITH CHECK failures raise; USING filters just
-- affect zero rows).
CREATE OR REPLACE FUNCTION pg_temp.wrote(p_uid uuid, p_sql text) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  BEGIN
    PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
    SET LOCAL ROLE authenticated;
    EXECUTE p_sql;
    GET DIAGNOSTICS n = ROW_COUNT;
    RAISE EXCEPTION 'ROLLBACK:%', n;
  EXCEPTION WHEN others THEN
    RESET ROLE;
    IF SQLERRM LIKE 'ROLLBACK:%' THEN RETURN substr(SQLERRM, 10)::bigint; END IF;
    RETURN -1;
  END;
END $$;

CREATE OR REPLACE FUNCTION pg_temp.eq(p_label text, p_got bigint, p_want bigint) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_got IS DISTINCT FROM p_want THEN
    RAISE EXCEPTION 'FAIL: % — got %, want %', p_label, p_got, p_want;
  END IF;
  RAISE NOTICE '✓ %', p_label;
END $$;


-- ── Fixture ─────────────────────────────────────────────────────────────────
-- ids: households 1x, users 2x, expenses 3x, invoices 4x
INSERT INTO households (id, name, features_enabled) VALUES
  ('10000000-0000-0000-0000-000000000001', 'H1', '{"labs_cc_reconciliation": true}'),
  ('10000000-0000-0000-0000-000000000002', 'H2', '{"labs_cc_reconciliation": true}');

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('20000000-0000-0000-0000-000000000001', 'adm@ledgerx.local', '{"username":"admin1"}'),
  ('20000000-0000-0000-0000-000000000002', 'ha@ledgerx.local',  '{"username":"hadmin"}'),
  ('20000000-0000-0000-0000-000000000003', 'm1@ledgerx.local',  '{"username":"member1"}'),
  ('20000000-0000-0000-0000-000000000004', 'm2@ledgerx.local',  '{"username":"member2"}'),
  ('20000000-0000-0000-0000-000000000005', 'con@ledgerx.local', '{"username":"contractor1"}'),
  ('20000000-0000-0000-0000-000000000006', 'out@ledgerx.local', '{"username":"outsider1"}'),
  ('20000000-0000-0000-0000-000000000007', 'fmr@ledgerx.local', '{"username":"former1"}'),
  ('20000000-0000-0000-0000-000000000008', 'lab@ledgerx.local', '{"username":"labs1"}');

DELETE FROM user_roles WHERE user_id::text LIKE '20000000-%';
INSERT INTO user_roles (user_id, is_admin, is_household_admin, is_contractor) VALUES
  ('20000000-0000-0000-0000-000000000001', true,  false, false),
  ('20000000-0000-0000-0000-000000000002', false, true,  false),
  ('20000000-0000-0000-0000-000000000003', false, false, false),
  ('20000000-0000-0000-0000-000000000004', false, false, false),
  ('20000000-0000-0000-0000-000000000005', false, false, true),
  ('20000000-0000-0000-0000-000000000006', false, false, false),
  ('20000000-0000-0000-0000-000000000007', false, false, false),
  ('20000000-0000-0000-0000-000000000008', false, true,  false);

DELETE FROM household_members WHERE user_id::text LIKE '20000000-%';
INSERT INTO household_members (household_id, user_id, role) VALUES
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'member'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'member'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', 'member'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000005', 'member'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000007', 'member'),
  ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006', 'member'),
  ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000008', 'member');

INSERT INTO expenses (id, household_id, created_by, expense_date, vendor, total, image_path) VALUES
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', '2026-11-01', 'Acme',  10, '10000000-0000-0000-0000-000000000001/m1.jpg'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', '2026-11-02', 'Acme',  10, '10000000-0000-0000-0000-000000000001/legacy.jpg'),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006', '2026-11-03', 'Cargo', 30, '10000000-0000-0000-0000-000000000002/out.jpg'),
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000007', '2026-11-04', 'Delta', 40, '10000000-0000-0000-0000-000000000001/fmr.jpg');

INSERT INTO expense_images (expense_id, image_path, display_order) VALUES
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001/m1-page2.jpg', 1);

INSERT INTO contractor_invoices (id, invoice_number, created_by, household_id, amount, description, service_date_start, service_date_end, image_path) VALUES
  ('40000000-0000-0000-0000-000000000001', 'INV-1', '20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', 500, 'Tile', '2026-11-01', '2026-11-05', '10000000-0000-0000-0000-000000000001/inv.jpg');

INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES
  ('receipts', '10000000-0000-0000-0000-000000000001/m1.jpg',       '20000000-0000-0000-0000-000000000003'),
  ('receipts', '10000000-0000-0000-0000-000000000001/m1-page2.jpg', '20000000-0000-0000-0000-000000000003'),
  ('receipts', '10000000-0000-0000-0000-000000000001/m2-draft.jpg', '20000000-0000-0000-0000-000000000004'),
  ('receipts', '10000000-0000-0000-0000-000000000002/out.jpg',      '20000000-0000-0000-0000-000000000006'),
  ('receipts', '10000000-0000-0000-0000-000000000001/fmr.jpg',      '20000000-0000-0000-0000-000000000007'),
  ('receipts', '10000000-0000-0000-0000-000000000001/inv.jpg',      '20000000-0000-0000-0000-000000000005'),
  -- legacy object with no owner recorded; only m2's expense points at it
  ('receipts', '10000000-0000-0000-0000-000000000001/legacy.jpg',   NULL);

-- fmr leaves H1 after filing their expense
DELETE FROM household_members WHERE user_id = '20000000-0000-0000-0000-000000000007';

-- ── Assertions ──────────────────────────────────────────────────────────────
DO $$
DECLARE
  adm uuid := '20000000-0000-0000-0000-000000000001';
  ha  uuid := '20000000-0000-0000-0000-000000000002';
  m1  uuid := '20000000-0000-0000-0000-000000000003';
  m2  uuid := '20000000-0000-0000-0000-000000000004';
  con uuid := '20000000-0000-0000-0000-000000000005';
  outsider uuid := '20000000-0000-0000-0000-000000000006';
  fmr uuid := '20000000-0000-0000-0000-000000000007';
  lab uuid := '20000000-0000-0000-0000-000000000008';
  h1  text := '10000000-0000-0000-0000-000000000001';
  e_m1 text := '30000000-0000-0000-0000-000000000001';
  e_m2 text := '30000000-0000-0000-0000-000000000002';
  q_exp text := 'select count(*) from expenses where id::text like ''30000000-%''';
  q_img text := 'select count(*) from expense_images';
  q_obj text := 'select count(*) from storage.objects where bucket_id = ''receipts''';
BEGIN
  -- expenses SELECT
  PERFORM pg_temp.eq('admin sees every expense',                pg_temp.seen(adm, q_exp), 4);
  PERFORM pg_temp.eq('household admin sees H1 expenses only',   pg_temp.seen(ha, q_exp), 3);
  PERFORM pg_temp.eq('member sees only their own expense',      pg_temp.seen(m1, q_exp), 1);
  PERFORM pg_temp.eq('same-household peer sees only their own', pg_temp.seen(m2, q_exp), 1);
  PERFORM pg_temp.eq('contractor sees none (filed none)',       pg_temp.seen(con, q_exp), 0);
  PERFORM pg_temp.eq('other household sees only their own',     pg_temp.seen(outsider, q_exp), 1);
  PERFORM pg_temp.eq('former member still sees own history',    pg_temp.seen(fmr, q_exp), 1);
  PERFORM pg_temp.eq('labs HA of H2 cannot SELECT H1 expenses', pg_temp.seen(lab, 'select count(*) from expenses where household_id::text = ''' || h1 || ''''), 0);

  -- expenses UPDATE / DELETE (rolled back)
  PERFORM pg_temp.eq('member edits own',            pg_temp.wrote(m1, 'update expenses set vendor=''x'' where id::text=''' || e_m1 || ''''), 1);
  PERFORM pg_temp.eq('member cannot edit peer',     pg_temp.wrote(m1, 'update expenses set vendor=''x'' where id::text=''' || e_m2 || ''''), 0);
  PERFORM pg_temp.eq('member cannot delete peer',   pg_temp.wrote(m1, 'delete from expenses where id::text=''' || e_m2 || ''''), 0);
  PERFORM pg_temp.eq('member deletes own',          pg_temp.wrote(m1, 'delete from expenses where id::text=''' || e_m1 || ''''), 1);
  PERFORM pg_temp.eq('household admin edits peer',  pg_temp.wrote(ha, 'update expenses set vendor=''x'' where id::text=''' || e_m2 || ''''), 1);
  PERFORM pg_temp.eq('outsider cannot edit H1',     pg_temp.wrote(outsider, 'update expenses set vendor=''x'' where id::text=''' || e_m1 || ''''), 0);
  PERFORM pg_temp.eq('former member cannot edit',   pg_temp.wrote(fmr, 'update expenses set vendor=''x'' where created_by = ''' || fmr || ''''), 0);
  PERFORM pg_temp.eq('member cannot move own row to a foreign household',
    pg_temp.wrote(m1, 'update expenses set household_id=''10000000-0000-0000-0000-000000000002'' where id::text=''' || e_m1 || ''''), -1);
  PERFORM pg_temp.eq('admin edits anything',        pg_temp.wrote(adm, 'update expenses set vendor=''x'' where id::text like ''30000000-%'''), 4);

  -- expenses INSERT
  PERFORM pg_temp.eq('member files own expense',
    pg_temp.wrote(m1, 'insert into expenses (household_id, created_by, expense_date, total) values (''' || h1 || ''', ''' || m1 || ''', ''2026-11-10'', 5)'), 1);
  PERFORM pg_temp.eq('member cannot file under a peer''s name',
    pg_temp.wrote(m1, 'insert into expenses (household_id, created_by, expense_date, total) values (''' || h1 || ''', ''' || m2 || ''', ''2026-11-10'', 5)'), -1);
  PERFORM pg_temp.eq('outsider cannot file into H1',
    pg_temp.wrote(outsider, 'insert into expenses (household_id, created_by, expense_date, total) values (''' || h1 || ''', ''' || outsider || ''', ''2026-11-10'', 5)'), -1);

  -- expense_images follows parent
  PERFORM pg_temp.eq('owner sees own expense image',       pg_temp.seen(m1, q_img), 1);
  PERFORM pg_temp.eq('peer cannot see the image metadata', pg_temp.seen(m2, q_img), 0);
  PERFORM pg_temp.eq('household admin sees it',            pg_temp.seen(ha, q_img), 1);
  PERFORM pg_temp.eq('peer cannot attach to another''s expense',
    pg_temp.wrote(m2, 'insert into expense_images (expense_id, image_path) values (''' || e_m1 || ''', ''x/evil.jpg'')'), -1);
  PERFORM pg_temp.eq('owner attaches to own expense',
    pg_temp.wrote(m1, 'insert into expense_images (expense_id, image_path) values (''' || e_m1 || ''', ''x/ok.jpg'')'), 1);
  PERFORM pg_temp.eq('peer cannot delete the image row',  pg_temp.wrote(m2, 'delete from expense_images'), 0);

  -- receipts bucket: list/sign (SELECT)
  PERFORM pg_temp.eq('admin reads all 7 objects',                  pg_temp.seen(adm, q_obj), 7);
  -- 6 in H1, plus H2's out.jpg: Labs is on in both households, which makes
  -- this household admin a cross-household reconciliation reviewer (by design,
  -- 20260724000000) for expenses filed by non-admins.
  PERFORM pg_temp.eq('household admin reads all 6 H1 objects + reconcilable H2 receipt', pg_temp.seen(ha, q_obj), 7);
  PERFORM pg_temp.eq('household admin reads all 6 H1 objects', pg_temp.seen(ha, q_obj || ' and name like ''' || h1 || '/%'''), 6);
  PERFORM pg_temp.eq('member reads own receipt + own page 2',      pg_temp.seen(m1, q_obj), 2);
  PERFORM pg_temp.eq('peer reads own draft + legacy ownerless receipt', pg_temp.seen(m2, q_obj), 2);
  PERFORM pg_temp.eq('contractor reads own invoice attachment only',    pg_temp.seen(con, q_obj), 1);
  PERFORM pg_temp.eq('other household reads only their own',            pg_temp.seen(outsider, q_obj), 1);
  PERFORM pg_temp.eq('former member keeps their own receipt',           pg_temp.seen(fmr, q_obj), 1);
  PERFORM pg_temp.eq('peer cannot sign m1''s receipt',
    pg_temp.seen(m2, 'select count(*) from storage.objects where name = ''' || h1 || '/m1.jpg'''), 0);

  -- receipts bucket: overwrite / delete / upload
  PERFORM pg_temp.eq('peer cannot overwrite m1''s receipt',
    pg_temp.wrote(m2, 'update storage.objects set metadata = ''{}'' where name = ''' || h1 || '/m1.jpg'''), 0);
  PERFORM pg_temp.eq('peer cannot delete m1''s receipt',
    pg_temp.wrote(m2, 'delete from storage.objects where name = ''' || h1 || '/m1.jpg'''), 0);
  PERFORM pg_temp.eq('owner deletes own object',
    pg_temp.wrote(m1, 'delete from storage.objects where name = ''' || h1 || '/m1.jpg'''), 1);
  PERFORM pg_temp.eq('household admin deletes in own household',
    pg_temp.wrote(ha, 'delete from storage.objects where name = ''' || h1 || '/m1.jpg'''), 1);
  PERFORM pg_temp.eq('outsider cannot delete in H1',
    pg_temp.wrote(outsider, 'delete from storage.objects where name like ''' || h1 || '/%'''), 0);
  PERFORM pg_temp.eq('member uploads into own household folder',
    pg_temp.wrote(m1, 'insert into storage.objects (bucket_id, name, owner_id) values (''receipts'', ''' || h1 || '/new.jpg'', ''' || m1 || ''')'), 1);
  PERFORM pg_temp.eq('outsider cannot upload into H1',
    pg_temp.wrote(outsider, 'insert into storage.objects (bucket_id, name, owner_id) values (''receipts'', ''' || h1 || '/new.jpg'', ''' || outsider || ''')'), -1);

  -- Labs reviewer (HA of H2; Labs on in H1): can_act_on_expense lets them act
  -- on H1 expenses filed by non-admins, so they may view those receipts
  -- (m1.jpg, m1-page2.jpg, legacy.jpg, fmr.jpg) — not drafts or invoices.
  PERFORM pg_temp.eq('labs reviewer reads receipts of reconcilable expenses only',
    pg_temp.seen(lab, 'select count(*) from storage.objects where name like ''' || h1 || '/%'''), 4);

  -- duplicate check RPC
  PERFORM pg_temp.eq('dup check still finds a peer''s matching expense',
    pg_temp.seen(m2, 'select count(*) from find_expense_duplicates(''' || h1 || ''', 10, ''2026-11-02'', ''acme'', ''' || e_m2 || ''')'), 1);
  PERFORM pg_temp.eq('dup check refuses a household you are not in',
    pg_temp.seen(outsider, 'select count(*) from find_expense_duplicates(''' || h1 || ''', 10, ''2026-11-02'', null)'), 0);

  -- server-only helpers
  PERFORM pg_temp.eq('authenticated cannot call consume_ocr_quota',
    pg_temp.seen(m1, 'select count(*) from (select consume_ocr_quota(''' || m1 || ''', ''receipt'', 5)) x'), -1);
  PERFORM pg_temp.eq('authenticated cannot call get_user_last_activity',
    pg_temp.seen(m1, 'select count(*) from (select get_user_last_activity(''' || m2 || ''')) x'), -1);
  PERFORM pg_temp.eq('authenticated cannot call estimate_audience',
    pg_temp.seen(m1, 'select count(*) from estimate_audience(''' || e_m1 || ''')'), -1);
END $$;

-- OCR quota counts and cuts off (as the service role would call it)
DO $$
DECLARE ok boolean;
BEGIN
  FOR i IN 1..3 LOOP ok := consume_ocr_quota('20000000-0000-0000-0000-000000000003', 'receipt', 3); END LOOP;
  PERFORM pg_temp.eq('3rd scan of 3 allowed', ok::int, 1);
  ok := consume_ocr_quota('20000000-0000-0000-0000-000000000003', 'receipt', 3);
  PERFORM pg_temp.eq('4th scan of 3 refused', ok::int, 0);
  ok := consume_ocr_quota('20000000-0000-0000-0000-000000000003', 'statement', 3);
  PERFORM pg_temp.eq('quota is per kind', ok::int, 1);
END $$;

-- ── F3: reconciliation candidates drop expenses claimed by other statements ──
INSERT INTO credit_card_statements (id, uploaded_by, card_label, file_path, status) VALUES
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Card A', 'statements/a.csv', 'ready'),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Card B', 'statements/b.csv', 'ready');
INSERT INTO statement_line_items (statement_id, line_date, description, amount, matched_expense_id) VALUES
  ('50000000-0000-0000-0000-000000000001', '2026-11-01', 'ACME', 10, '30000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000002', '2026-11-02', 'ACME', 10, '30000000-0000-0000-0000-000000000002');

DO $$
DECLARE
  adm uuid := '20000000-0000-0000-0000-000000000001';
  q   text := 'select count(*) from list_reconciliation_candidates(''50000000-0000-0000-0000-000000000001'') ';
BEGIN
  PERFORM pg_temp.eq('candidates keep an expense matched on THIS statement',
    pg_temp.seen(adm, q || 'where id = ''30000000-0000-0000-0000-000000000001'''), 1);
  PERFORM pg_temp.eq('candidates drop an expense claimed by ANOTHER statement',
    pg_temp.seen(adm, q || 'where id = ''30000000-0000-0000-0000-000000000002'''), 0);
  PERFORM pg_temp.eq('unclaimed expenses remain candidates',
    pg_temp.seen(adm, q || 'where id = ''30000000-0000-0000-0000-000000000003'''), 1);
  PERFORM pg_temp.eq('candidates no longer ship OCR transcripts',
    pg_temp.seen(adm, q || 'where transcript is not null'), 0);
  PERFORM pg_temp.eq('anon cannot call the candidates RPC',
    (SELECT has_function_privilege('anon', 'list_reconciliation_candidates(uuid)', 'execute'))::int, 0);
END $$;

DELETE FROM credit_card_statements WHERE id::text LIKE '50000000-%';
