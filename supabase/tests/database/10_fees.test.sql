-- ClassPro tests for migration 11: fee charges (what a student owes), balances, and the stricter record_payment.
-- Run with: supabase test db (rolled back at the end)
begin;
select no_plan();

create schema tests;
create function tests.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tests.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
end $$;
-- today in India plus n days (the database uses the same clock)
create function tests.d(n int) returns date language sql security definer set search_path = '' as $$ select private.today_ist() + n $$;
create function tests.enr(id uuid, cls uuid, stu uuid, batch uuid, nm text, st text default 'active') returns void language sql as $$
  insert into public.enrollments (id, class_id, student_id, batch_id, display_name, parent_name, parent_phone, source,
                                  consent_by, consent_at, consent_text_version, created_by, status)
  values (id, cls, stu, batch, nm, 'P', '9800000000', 'class_added', 'aaaaaaaa-0000-0000-0000-000000000001', now(), 'v1',
          'aaaaaaaa-0000-0000-0000-000000000001', st) $$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

-- O owner A, T1 teaches A1, T3 teaches A2, T2 teaches nothing; X owner B; S stranger
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'owner.a@example.test',    now()),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'teacher.a1@example.test', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'teacher.a2@example.test', now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'teacher.a3@example.test', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'owner.b@example.test',    now()),
  ('cccccccc-0000-0000-0000-000000000001', 'stranger@example.test',   now());
insert into public.classes (id, name, created_by) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Class A', 'aaaaaaaa-0000-0000-0000-00000000000a'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'Class B', 'bbbbbbbb-0000-0000-0000-00000000000b');
insert into public.members (class_id, user_id, role) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'owner'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'teacher'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'teacher'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 'teacher'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-00000000000b', 'owner');
insert into public.class_settings (class_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001'), ('bbbbbbbb-1111-0000-0000-000000000001');
insert into public.batches (id, class_id, name, archived_at) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'A1', null),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'A2', null),
  ('aaaaaaaa-2222-0000-0000-000000000003', 'aaaaaaaa-1111-0000-0000-000000000001', 'A3 archived', now()),
  ('aaaaaaaa-2222-0000-0000-000000000004', 'aaaaaaaa-1111-0000-0000-000000000001', 'A4', null),
  ('bbbbbbbb-2222-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'B1', null);
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003');
insert into public.students (id, student_code, created_via)
  select ('eeeeeeee-0000-0000-0000-0000000000' || lpad(g::text, 2, '0'))::uuid, 'CP-TEST' || g || '-AAAAA', 'class' from generate_series(1, 13) g;

-- A1: e1 e2 (active) e5 revoked, e6 inactive, e7 deleted.  A2: e3.  no batch: e4.  A4: e8 active, e9 inactive, e10 revoked, e11 deleted
select tests.enr('aaaaaaaa-3333-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'S1');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000002', 'aaaaaaaa-2222-0000-0000-000000000001', 'S2');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000003', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000003', 'aaaaaaaa-2222-0000-0000-000000000002', 'S3');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000004', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000004', null, 'S4');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000005', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000005', 'aaaaaaaa-2222-0000-0000-000000000001', 'S5', 'revoked');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000006', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000006', 'aaaaaaaa-2222-0000-0000-000000000001', 'S6', 'inactive');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000007', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000007', 'aaaaaaaa-2222-0000-0000-000000000001', 'S7');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000008', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000008', 'aaaaaaaa-2222-0000-0000-000000000004', 'S8');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000009', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000009', 'aaaaaaaa-2222-0000-0000-000000000004', 'S9', 'inactive');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000010', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000010', 'aaaaaaaa-2222-0000-0000-000000000004', 'S10', 'revoked');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000011', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000011', 'aaaaaaaa-2222-0000-0000-000000000004', 'S11');
select tests.enr('aaaaaaaa-3333-0000-0000-000000000013', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000013', 'aaaaaaaa-2222-0000-0000-000000000004', 'S13');
select tests.enr('bbbbbbbb-3333-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000012', 'bbbbbbbb-2222-0000-0000-000000000001', 'B1');
update public.enrollments set deleted_at = now() where id in ('aaaaaaaa-3333-0000-0000-000000000007', 'aaaaaaaa-3333-0000-0000-000000000011');

-- shorthand
create function tests.charge(enr text, items text, kind text default 'charge') returns jsonb language sql as $$
  select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', ('aaaaaaaa-3333-0000-0000-0000000000' || enr)::uuid, kind, items::jsonb) $$;
create function tests.one(enr text, title text, paise bigint, due date, kind text default 'charge') returns jsonb language sql as $$
  select tests.charge(enr, jsonb_build_array(jsonb_build_object('title', title, 'amount_paise', paise, 'due_on', due))::text, kind) $$;
create function tests.sum(enr text) returns text language sql as $$
  select billed_paise || '/' || paid_paise || '/' || balance_paise || '/' || overdue_paise
    from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', array[('aaaaaaaa-3333-0000-0000-0000000000' || enr)::uuid]) $$;
grant execute on all functions in schema tests to anon, authenticated;

-- =============================================================================================
-- A. Who may write
-- =============================================================================================
select tests.anon();
select throws_ok($$select tests.one('01', 'Fee', 100000, tests.d(5))$$, '42501', null, 'A1: anon cannot add charges');
select throws_ok($$select public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'A2: anon cannot read the overview');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');   -- teacher T1
select throws_ok($$select tests.one('01', 'Fee', 100000, tests.d(5))$$, '42501', null, 'A3: a teacher cannot add charges');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Fee', 100, tests.d(5))$$,
  '42501', null, 'A4: a teacher cannot add batch charges');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, created_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001','aaaaaaaa-3333-0000-0000-000000000001','charge','x',1,current_date,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  '42501', null, 'A5: no direct insert for a teacher');

select tests.login('cccccccc-0000-0000-0000-000000000001');   -- stranger
select throws_ok($$select tests.one('01', 'Fee', 100000, tests.d(5))$$, '42501', null, 'A6: a stranger cannot add charges');

select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', gen_random_uuid(), ' ', 0, null)$$, '42501', null,
  'A6b: a stranger learns nothing from the validation (no "invalid input", no "batch not found")');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', gen_random_uuid(), 'charge', '[]')$$, '42501', null,
  'A6c: a teacher with bad input still just gets "not allowed"');
select throws_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', gen_random_uuid())$$, '42501', null,
  'A6d: a teacher cannot even find out whether a charge exists');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');   -- owner of ANOTHER class
select throws_ok($$select tests.one('01', 'Fee', 100000, tests.d(5))$$, '42501', null, 'A7: another class owner cannot add charges to class A');
select throws_ok($$select public.add_fee_charges('bbbbbbbb-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 'charge',
  '[{"title":"x","amount_paise":100,"due_on":"2030-01-01"}]')$$, 'P0002', null, 'A8: own class id + a student of class A = not found');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');   -- owner A
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, created_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001','aaaaaaaa-3333-0000-0000-000000000001','charge','x',1,current_date,'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  '42501', null, 'A9: even the owner cannot insert directly');
select throws_ok($$update public.fee_charges set amount_paise = 1$$, '42501', null, 'A10: the owner cannot edit a charge');
select throws_ok($$delete from public.fee_charges$$, '42501', null, 'A11: the owner cannot delete a charge');
select throws_ok($$truncate public.fee_charges$$, '42501', null, 'A12: the owner cannot truncate');

-- =============================================================================================
-- B. add_fee_charges: input rules
-- =============================================================================================
select is((tests.charge('01', format('[{"title":"Installment 1","amount_paise":100000,"due_on":"%s"},{"title":"Installment 2","amount_paise":200000,"due_on":"%s"},{"title":"Installment 3","amount_paise":300000,"due_on":"%s"}]',
   tests.d(-10), tests.d(0), tests.d(30)))) ->> 'count', '3', 'B1: three installments are saved');
select is((select count(*)::int from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001'), 3, 'B2: three rows exist');
select is(tests.sum('01'), '600000/0/600000/300000', 'B3: billed 6000, nothing paid, balance 6000, overdue 3000 (two are due)');

select throws_ok($$select tests.charge('02', '[]')$$, '22023', null, 'B4: an empty list is refused');
select throws_ok($$select tests.charge('02', '{"title":"x"}')$$, '22023', null, 'B5: an object instead of a list is refused');
select throws_ok(format($q$select tests.charge('02', %L)$q$, (select jsonb_agg(jsonb_build_object('title', 'T' || g, 'amount_paise', 100, 'due_on', tests.d(5)))::text from generate_series(1, 25) g)),
  '22023', null, 'B6: 25 items are refused');
select is((tests.charge('09', (select jsonb_agg(jsonb_build_object('title', 'M' || g, 'amount_paise', 100, 'due_on', tests.d(5)))::text from generate_series(1, 24) g))) ->> 'count', '24', 'B7: 24 items are accepted');
select throws_ok($$select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000003', 'reversal', '[{"title":"x","amount_paise":100,"due_on":"2030-01-01"}]')$$,
  '22023', null, 'B8: kind reversal is refused');
select throws_ok($$select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000003', null, '[{"title":"x","amount_paise":100,"due_on":"2030-01-01"}]')$$,
  '22023', null, 'B9: no kind is refused');
select throws_ok($$select tests.charge('03', '[{"title":"x","due_on":"2030-01-01"}]')$$, '22023', null, 'B10: missing amount');
select throws_ok($$select tests.charge('03', '[{"title":"x","amount_paise":100,"due_on":"2030-01-01","extra":1}]')$$, '22023', null, 'B11: an extra key');
select throws_ok($$select tests.charge('03', '[{"title":"  ","amount_paise":100,"due_on":"2030-01-01"}]')$$, '22023', null, 'B12: blank title');
select throws_ok(format($q$select tests.charge('03', '[{"title":"%s","amount_paise":100,"due_on":"2030-01-01"}]')$q$, repeat('a', 61)), '22023', null, 'B13: title of 61 characters');
select lives_ok(format($q$select tests.charge('09', '[{"title":"%s","amount_paise":100,"due_on":"%s"}]')$q$, repeat('a', 60), tests.d(5)), 'B14: title of 60 characters is fine');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":%s,"due_on":"%s"}]')$q$, 0, tests.d(5)), '22023', null, 'B15: amount 0');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":%s,"due_on":"%s"}]')$q$, -5, tests.d(5)), '22023', null, 'B16: negative amount');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":%s,"due_on":"%s"}]')$q$, '1.5', tests.d(5)), '22023', null, 'B17: a fraction of a paisa');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":%s,"due_on":"%s"}]')$q$, '1e-1', tests.d(5)), '22023', null, 'B18: a tenth of a paisa written with an exponent');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":"100","due_on":"%s"}]')$q$, tests.d(5)), '22023', null, 'B19: amount as text');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":%s,"due_on":"%s"}]')$q$, 100000001, tests.d(5)), '22023', null, 'B20: above Rs 10,00,000');
select lives_ok(format($q$select tests.charge('09', '[{"title":"Max","amount_paise":%s,"due_on":"%s"}]')$q$, 100000000, tests.d(5)), 'B21: exactly Rs 10,00,000 is fine');
select throws_ok($$select tests.charge('03', '[{"title":"x","amount_paise":100,"due_on":"2027-02-30"}]')$$, '22023', null, 'B22: a date that does not exist');
select throws_ok($$select tests.charge('03', '[{"title":"x","amount_paise":100,"due_on":"5 Feb"}]')$$, '22023', null, 'B23: a date in the wrong shape');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":100,"due_on":"%s"}]')$q$, tests.d(1100)), '22023', null, 'B24: more than 3 years ahead');
select throws_ok(format($q$select tests.charge('03', '[{"title":"x","amount_paise":100,"due_on":"%s"}]')$q$, tests.d(-731)), '22023', null, 'B25: more than 2 years back');
select throws_ok($$select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000003', 'charge', '[{"title":"x","amount_paise":100,"due_on":"2030-01-01"}]', repeat('n', 201))$$,
  '22023', null, 'B26: note of 201 characters');
select throws_ok($$select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', null, 'charge', '[{"title":"x","amount_paise":100,"due_on":"2030-01-01"}]')$$, '22023', null, 'B27: no student');

-- all or none, and duplicates
select is((select count(*)::int from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000004'), 0, 'B28: S4 has nothing yet');
select throws_ok(format($q$select tests.charge('04', '[{"title":"Good","amount_paise":100,"due_on":"%s"},{"title":"Bad","amount_paise":0,"due_on":"%s"}]')$q$, tests.d(5), tests.d(5)),
  '22023', null, 'B29: one bad item in the list');
select is((select count(*)::int from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000004'), 0, 'B30: ...and the good item was NOT saved either');
select throws_ok(format($q$select tests.charge('04', '[{"title":"Same","amount_paise":100,"due_on":"%s"},{"title":"same","amount_paise":900,"due_on":"%s"}]')$q$, tests.d(5), tests.d(5)),
  '23505', null, 'B31: the same title and date twice in one request (other letter case)');
select is((select count(*)::int from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000004'), 0, 'B32: ...nothing saved');
select lives_ok(format($q$select tests.one('04', 'Term', 5000, %L)$q$, tests.d(5)), 'B33: one charge');
select throws_ok(format($q$select tests.one('04', 'Term', 5000, %L)$q$, tests.d(5)), '23505', null, 'B34: the same again (a double tap) is refused');
select throws_ok(format($q$select tests.one('04', 'TERM', 7000, %L)$q$, tests.d(5)), '23505', null, 'B35: same title in capitals is also the same charge');
select lives_ok(format($q$select tests.one('04', 'Term', 5000, %L)$q$, tests.d(6)), 'B36: the same title on ANOTHER date is fine');
select lives_ok(format($q$select tests.one('04', 'Term', 5000, %L, 'discount')$q$, tests.d(5)), 'B37: a discount with the same title is a different thing');
select throws_ok(format($q$select tests.one('04', 'Term', 5000, %L, 'discount')$q$, tests.d(5)), '23505', null, 'B38: ...but not twice');

-- which students can get charges
select throws_ok(format($q$select tests.one('05', 'Fee', 100, %L)$q$, tests.d(5)), 'P0002', null, 'B39: a removed (revoked) student gets no new charge');
select lives_ok(format($q$select tests.one('06', 'Fee', 100, %L)$q$, tests.d(5)), 'B40: an inactive student can still get a charge');
select throws_ok(format($q$select tests.one('07', 'Fee', 100, %L)$q$, tests.d(5)), 'P0002', null, 'B41: a deleted student gets no charge');
select throws_ok(format($q$select public.add_fee_charges('aaaaaaaa-1111-0000-0000-000000000001', 'bbbbbbbb-3333-0000-0000-000000000001', 'charge', '[{"title":"x","amount_paise":100,"due_on":"%s"}]')$q$, tests.d(5)),
  'P0002', null, 'B42: a student of another class');

-- =============================================================================================
-- C. add_batch_charges
-- =============================================================================================
select is((public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Term fee', 80000, tests.d(10))) ->> 'count', '2',
  'C1: only the ACTIVE students of batch A4 get the charge');
select is((select array_agg(enrollment_id::text order by enrollment_id) from public.fee_charges where title = 'Term fee'), array['aaaaaaaa-3333-0000-0000-000000000008', 'aaaaaaaa-3333-0000-0000-000000000013'],
  'C2: they are S8 and S13 (not the inactive, revoked or deleted ones)');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Term fee', 80000, tests.d(10))$$,
  '23505', null, 'C3: the same batch charge twice is refused');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000003', 'X', 100, tests.d(5))$$, 'P0002', null, 'C4: an archived batch');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'bbbbbbbb-2222-0000-0000-000000000001', 'X', 100, tests.d(5))$$, 'P0002', null, 'C5: a batch of another class');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', ' ', 100, tests.d(5))$$, '22023', null, 'C6: blank title');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Y', 0, tests.d(5))$$, '22023', null, 'C7: amount 0');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Y', 100, null)$$, '22023', null, 'C8: no date');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', null, 'Y', 100, tests.d(5))$$, '22023', null, 'C9: no batch');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Y', 100, tests.d(1100))$$, '22023', null, 'C9b: more than 3 years ahead');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Y', 100, tests.d(-731))$$, '22023', null, 'C9c: more than 2 years back');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Y', 100000001, tests.d(5))$$, '22023', null, 'C9d: above Rs 10,00,000');
-- all or none: S13 (the LAST student the batch call reaches) already has "Half" on this date
select lives_ok(format($q$select tests.one('13', 'Half', 100, %L)$q$, tests.d(5)), 'C10: S13 already has a charge called Half');
select throws_ok(format($q$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000004', 'Half', 100, %L)$q$, tests.d(5)), '23505', null, 'C11: the batch call hits the duplicate');
select is((select count(*)::int from public.fee_charges where title = 'Half'), 1, 'C12: ...and S8, who was reached first, did not keep a charge either (all or none)');

-- =============================================================================================
-- D. Reversals
-- =============================================================================================
select is((public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where title = 'Half' and kind = 'charge'), 'wrong student')) ? 'reversal_id', true,
  'D1: a charge can be reversed');
select is((select count(*)::int from public.fee_charges where kind = 'reversal' and title = 'Half' and reversed_kind = 'charge'
           and amount_paise = 100 and due_on = tests.d(5) and enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000013' and note = 'wrong student'), 1,
  'D2: the reversal copies title, amount, date and student');
select throws_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where title = 'Half' and kind = 'charge'))$$,
  '23505', null, 'D3: a second reversal of the same row is refused');
select throws_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where kind = 'reversal' limit 1))$$,
  'P0002', null, 'D4: a reversal cannot be reversed');
select throws_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', gen_random_uuid())$$, 'P0002', null, 'D5: an unknown charge');
select throws_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where title = 'Installment 1'), repeat('n', 201))$$,
  '22023', null, 'D6: note of 201 characters');
select lives_ok(format($q$select tests.one('13', 'Half', 250, %L)$q$, tests.d(5)), 'D7: after a reversal the same title and date can be added again (this is how a wrong amount is fixed)');
select throws_ok(format($q$select tests.one('13', 'Half', 250, %L)$q$, tests.d(5)), '23505', null, 'D8: ...but only once');
-- a reversal of a discount
select is(tests.sum('04'), '5000/0/5000/0', 'D9: S4 billed 5000 (5000 + 5000 - a 5000 discount), nothing overdue');
select lives_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where kind = 'discount' and enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000004'))$$,
  'D10: a discount can be reversed');
select is(tests.sum('04'), '10000/0/10000/0', 'D11: reversing a discount brings the charge back (billed 10000)');
select throws_ok($$select public.reverse_fee_charge('bbbbbbbb-1111-0000-0000-000000000001', (select id from public.fee_charges limit 1))$$, '42501', null,
  'D12: the owner of class A cannot act on class B');

-- =============================================================================================
-- E. The numbers (student S1)
-- =============================================================================================
select is(tests.sum('01'), '600000/0/600000/300000', 'E1: start: billed 6000, overdue 3000');
select lives_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 150000, 'cash', tests.d(0))$$, 'E2: a payment of 1500');
select is(tests.sum('01'), '600000/150000/450000/150000', 'E3: paid 1500 counts against the oldest dues first');
select lives_ok($$select tests.one('01', 'Scholarship', 50000, tests.d(-10), 'discount')$$, 'E4: a discount of 500');
select is(tests.sum('01'), '550000/150000/400000/100000', 'E5: billed 5500, overdue 1000');
select lives_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where title = 'Installment 1' and enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001'))$$,
  'E6: the first installment is reversed');
select is(tests.sum('01'), '450000/150000/300000/0', 'E7: billed 4500, balance 3000, nothing overdue');
select lives_ok($$select public.reverse_payment('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.payments where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001' and kind = 'payment' and amount_paise = 150000))$$,
  'E8: the payment is reversed');
select is(tests.sum('01'), '450000/0/450000/150000', 'E9: paid back to 0, overdue 1500');
select lives_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where title = 'Scholarship'))$$, 'E10: the discount is reversed');
select is(tests.sum('01'), '500000/0/500000/200000', 'E11: billed 5000, overdue 2000');
select lives_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 1000000, 'upi', tests.d(0))$$, 'E12: a big payment of 10000');
select is(tests.sum('01'), '500000/1000000/-500000/0', 'E13: paid in advance: negative balance, nothing overdue');
select is((select sum(signed_paise)::text from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001'), '500000', 'E14: the signed amounts of all rows add up to billed');
select is((select array_agg(signed_paise order by created_at, id)::text from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001' and kind = 'reversal'),
  '{-100000,50000}', 'E15: reversal of a charge is negative, reversal of a discount is positive');
select lives_ok($$select tests.one('02', 'Fee', 100000, tests.d(-5))$$, 'E16: S2 owes 1000 since 5 days');
select lives_ok($$select tests.one('03', 'Fee', 50000, tests.d(5))$$, 'E17: S3 owes 500 in 5 days');
select is(tests.sum('02'), '100000/0/100000/100000', 'E18: S2 is overdue');
select is(tests.sum('03'), '50000/0/50000/0', 'E19: S3 is not yet due');
select is((select count(*)::int from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', array['aaaaaaaa-3333-0000-0000-000000000010']::uuid[])), 0, 'E20: a removed (revoked) student is not summarised');

-- =============================================================================================
-- F. Who can read
-- =============================================================================================
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');   -- T1 (A1), setting OFF
select throws_ok($$select * from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', array['aaaaaaaa-3333-0000-0000-000000000001']::uuid[])$$, '42501', null, 'F1: setting off: a teacher cannot read a summary');
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'F2: setting off: no list');
select throws_ok($$select * from public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'F3: setting off: no overview');
select is((select count(*)::int from public.fee_charges), 0, 'F4: setting off: the table shows no rows to a teacher');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
update public.class_settings set teachers_can_view_fees = true where class_id = 'aaaaaaaa-1111-0000-0000-000000000001';

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');   -- T1, setting ON
select is(tests.sum('01'), '500000/1000000/-500000/0', 'F5: setting on: T1 sees the numbers of their own student');
select is((select count(*)::int from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', array['aaaaaaaa-3333-0000-0000-000000000003', 'aaaaaaaa-3333-0000-0000-000000000008']::uuid[])), 0,
  'F6: ...and gets nothing for students of batches they do not teach');
select is((select count(*)::int from public.fee_charges where enrollment_id in ('aaaaaaaa-3333-0000-0000-000000000003', 'aaaaaaaa-3333-0000-0000-000000000008', 'aaaaaaaa-3333-0000-0000-000000000004')), 0,
  'F7: the table hides other batches');
select ok((select count(*)::int from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001') > 0, 'F8: the table shows their own batch');
select is((select string_agg(display_name, ',' order by display_name) from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')), 'S1,S2,S6', 'F9: the list has only batch A1');
select is((select students from public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001'))::int, 3, 'F10: the overview counts only their students');
select throws_ok($$select tests.one('01', 'Sneaky', 100, tests.d(5))$$, '42501', null, 'F11: still no writing');

select tests.login('aaaaaaaa-0000-0000-0000-000000000003');   -- T3 (A2)
select is(tests.sum('03'), '50000/0/50000/0', 'F12: T3 sees their own student');
select is((select count(*)::int from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', array['aaaaaaaa-3333-0000-0000-000000000001']::uuid[])), 0, 'F13: ...not S1');

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- T2 (no batch)
select is((select count(*)::int from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')), 0, 'F14: a teacher without a batch sees an empty list');
select is((select students from public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001'))::int, 0, 'F15: ...and an empty overview');

select tests.login('cccccccc-0000-0000-0000-000000000001');   -- stranger
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'F16: a stranger cannot list');
select throws_ok($$select * from public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'F17: a stranger cannot see the overview');
select is((select count(*)::int from public.fee_charges), 0, 'F18: a stranger sees no rows');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');   -- owner of B
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'F19: the owner of another class cannot list');
select throws_ok($$select * from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', array['aaaaaaaa-3333-0000-0000-000000000001']::uuid[])$$, '42501', null, 'F20: ...or read a summary');
select throws_ok($$select * from public.get_fee_overview(null)$$, '42501', null, 'F21: no class id');
select tests.anon();
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')$$, '42501', null, 'F22: anon cannot list');

-- =============================================================================================
-- G. List, overview and page rules (owner)
-- =============================================================================================
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select string_agg(display_name, ',' order by rn) from (select display_name, row_number() over () rn from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')) x),
  'S2,S9,S13,S8,S3,S4,S6,S1', 'G1: overdue first, then the biggest balance; removed students are not listed');
select is((select total_count from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001') limit 1)::int, 8, 'G2: total count');
select is((select string_agg(display_name, ',') from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, true)), 'S2', 'G3: overdue only');
select is((select string_agg(display_name, ',' order by rn) from (select display_name, row_number() over () rn from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001')) x),
  'S2,S6,S1', 'G4: one batch');
select is((select string_agg(display_name, ',' order by rn) from (select display_name, row_number() over () rn from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, 3, 3)) x),
  'S8,S3,S4', 'G5: page 2 of size 3');
select is((select total_count from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, 3, 3) limit 1)::int, 8, 'G6: ...still says 8 in total');
select is((select count(*)::int from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, 3, 100)), 0, 'G7: past the end is empty');
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, 0, 0)$$, '22023', null, 'G8: page size 0');
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, 51, 0)$$, '22023', null, 'G9: page size 51');
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, 10, -1)$$, '22023', null, 'G10: negative offset');
select throws_ok($$select * from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001', null, false, null, 0)$$, '22023', null, 'G11: no page size');
select lives_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000009', 7777, 'cash', tests.d(-40))$$, 'G11b: an old payment (40 days ago, an earlier month)');
select is((select billed_paise::text || '/' || paid_paise || '/' || balance_paise || '/' || overdue_paise || '/' || overdue_students || '/' || collected_this_month_paise || '/' || students
            from public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001')),
  '100822850/1007777/99815073/100000/1/1000000/8', 'G12: overview numbers (a payment and its reversal cancel out; collected this month leaves out the old payment)');
select is((select billed_paise from public.get_fee_overview('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001'))::int, 600100, 'G13: overview of one batch (S1 5000 + S2 1000 + S6 1)');
select throws_ok($$select * from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', '{}'::uuid[])$$, '22023', null, 'G14: no students asked');
select throws_ok($$select * from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', null)$$, '22023', null, 'G15: null list');
select throws_ok($$select * from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', (select array_agg(gen_random_uuid()) from generate_series(1, 101)))$$, '22023', null, 'G16: 101 students');
select is((select count(*)::int from public.get_fee_summary('aaaaaaaa-1111-0000-0000-000000000001', (select array_agg(gen_random_uuid()) from generate_series(1, 100)))), 0, 'G17: 100 unknown ids give no rows');

-- =============================================================================================
-- H. Removed students
-- =============================================================================================
select lives_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000006', 100, 'cash', tests.d(0))$$, 'H1: S6 (inactive) can pay');
reset role;
update public.enrollments set status = 'revoked' where id = 'aaaaaaaa-3333-0000-0000-000000000006';
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000006', 100, 'cash', tests.d(0))$$, 'P0002', null, 'H2: a removed student cannot receive a NEW payment');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000007', 100, 'cash', tests.d(0))$$, 'P0002', null, 'H3: a deleted student cannot either');
select lives_ok($$select public.reverse_payment('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.payments where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000006' and kind = 'payment'))$$,
  'H4: an OLD payment of a removed student can still be reversed');
select lives_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000006' and kind = 'charge'))$$,
  'H5: an OLD charge of a removed student can still be reversed');
select throws_ok(format($q$select tests.one('06', 'New', 100, %L)$q$, tests.d(5)), 'P0002', null, 'H6: but no NEW charge');
select is((select count(*)::int from public.list_fee_balances('aaaaaaaa-1111-0000-0000-000000000001')), 7, 'H7: the list no longer shows S6');

-- =============================================================================================
-- H2. 200 students per batch call
-- =============================================================================================
reset role;
insert into public.batches (id, class_id, name) values ('aaaaaaaa-2222-0000-0000-000000000005', 'aaaaaaaa-1111-0000-0000-000000000001', 'A5');
insert into public.students (id, student_code, created_via)
  select gen_random_uuid(), 'CP-B' || lpad(g::text, 3, '0') || '-AAAAA', 'class' from generate_series(1, 201) g;
select tests.enr(gen_random_uuid(), 'aaaaaaaa-1111-0000-0000-000000000001', s.id, 'aaaaaaaa-2222-0000-0000-000000000005', 'Bulk ' || s.student_code)
  from public.students s where s.student_code like 'CP-B%';
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000005', 'Bulk fee', 100, tests.d(5))$$, '54000', null, 'H2a: 201 active students are too many for one call');
reset role;
update public.enrollments set status = 'inactive' where id = (select id from public.enrollments where display_name like 'Bulk %' order by id limit 1);
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((public.add_batch_charges('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000005', 'Bulk fee', 100, tests.d(5))) ->> 'count', '200', 'H2b: exactly 200 is fine');

-- =============================================================================================
-- I. Audit
-- =============================================================================================
select ok((select count(*) from public.audit_log where action = 'fee.charge') >= 1, 'I1: adding charges is audited');
select ok((select count(*) from public.audit_log where action = 'fee.discount') >= 1, 'I2: discounts are audited');
select is((select changes ->> 'count' from public.audit_log where action = 'fee.batch_charge' order by id limit 1), '2', 'I3: a batch charge is audited with the count');
select ok((select count(*) from public.audit_log where action = 'fee.reverse') >= 1, 'I4: reversals are audited');
select is((select count(*)::int from public.audit_log where action like 'fee.%' and (changes::text like '%Installment%' or changes::text like '%Scholarship%' or changes::text like '%S1%')), 0,
  'I5: the audit log holds amounts and counts, no titles or names');

-- =============================================================================================
-- I2. The guard on reversals, tested by direct inserts (the functions always copy the row exactly, so only a direct
--     insert can show that the database itself refuses a reversal that does not match)
-- =============================================================================================
reset role;
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  select class_id, enrollment_id, 'reversal', title, amount_paise + 1, due_on, id, kind, created_by from public.fee_charges where title = 'Installment 2' and kind = 'charge'$$,
  '22023', null, 'L1: a reversal with another amount is refused');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  select class_id, 'aaaaaaaa-3333-0000-0000-000000000002', 'reversal', title, amount_paise, due_on, id, kind, created_by from public.fee_charges where title = 'Installment 2' and kind = 'charge'$$,
  '22023', null, 'L2: ...for another student');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  select class_id, enrollment_id, 'reversal', 'Other', amount_paise, due_on, id, kind, created_by from public.fee_charges where title = 'Installment 2' and kind = 'charge'$$,
  '22023', null, 'L3: ...with another title');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  select class_id, enrollment_id, 'reversal', title, amount_paise, due_on + 1, id, kind, created_by from public.fee_charges where title = 'Installment 2' and kind = 'charge'$$,
  '22023', null, 'L4: ...with another due date');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  select class_id, enrollment_id, 'reversal', title, amount_paise, due_on, id, 'discount', created_by from public.fee_charges where title = 'Installment 2' and kind = 'charge'$$,
  '22023', null, 'L5: ...claiming the row was a discount');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  select class_id, enrollment_id, 'reversal', title, amount_paise, due_on, id, 'charge', created_by from public.fee_charges where kind = 'reversal' and reversed_kind = 'charge' limit 1$$,
  '22023', null, 'L6: a reversal of a reversal is refused');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, created_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 'reversal', 'x', 1, current_date, gen_random_uuid(), 'charge', 'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  'P0002', null, 'L7: a reversal of nothing is refused');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, created_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000005', 'charge', 'x', 1, current_date, 'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  'P0002', null, 'L8: the guard also refuses a removed student on a direct insert');
select throws_ok($$insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, created_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 'charge', 'Installment 2', 200000, tests.d(0), 'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  '23505', null, 'L9: the guard also refuses a duplicate on a direct insert');

select throws_ok($$update public.fee_charges set note = 'x'$$, '42501', 'this table is append-only', 'L10: even the database owner cannot edit a row (the trigger stops it)');
select throws_ok($$delete from public.fee_charges$$, '42501', 'this table is append-only', 'L11: ...or delete');
select throws_ok($$truncate public.fee_charges$$, '42501', 'this table is append-only', 'L12: ...or truncate');

-- =============================================================================================
-- J. Limit
-- =============================================================================================
reset role;
alter table public.fee_charges disable trigger fee_charges_guard;
insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, created_by)
  select 'aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000002', 'charge', 'bulk' || g, 1, tests.d(5), 'aaaaaaaa-0000-0000-0000-00000000000a'
    from generate_series(1, 4999 - (select count(*)::int from public.fee_charges where class_id = 'aaaaaaaa-1111-0000-0000-000000000001')) g;
alter table public.fee_charges enable trigger fee_charges_guard;
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok(format($q$select tests.one('02', 'Row 5000', 1, %L)$q$, tests.d(7)), 'J1: the 5000th row is accepted');
select throws_ok(format($q$select tests.one('02', 'Row 5001', 1, %L)$q$, tests.d(7)), '54000', null, 'J2: the 5001st is refused');
select lives_ok($$select public.reverse_fee_charge('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.fee_charges where title = 'Row 5000'))$$, 'J3: a reversal is still allowed at the limit (corrections must always work; each row can be reversed once)');

-- =============================================================================================
-- K. Structure
-- =============================================================================================
reset role;
select ok((select relrowsecurity from pg_class where oid = 'public.fee_charges'::regclass), 'K1: row security is on');
select ok(not has_table_privilege('anon', 'public.fee_charges', 'select'), 'K2: anon has no access');
select ok(has_table_privilege('authenticated', 'public.fee_charges', 'select') and not has_table_privilege('authenticated', 'public.fee_charges', 'insert,update,delete,truncate'), 'K3: signed-in users can only read');
select ok(not has_function_privilege('anon', 'public.add_fee_charges(uuid,uuid,text,jsonb,text)', 'execute')
      and not has_function_privilege('anon', 'public.add_batch_charges(uuid,uuid,text,bigint,date)', 'execute')
      and not has_function_privilege('anon', 'public.reverse_fee_charge(uuid,uuid,text)', 'execute')
      and not has_function_privilege('anon', 'public.list_fee_balances(uuid,uuid,boolean,int,int)', 'execute'), 'K4: anon cannot run the fee functions');
select ok(has_function_privilege('authenticated', 'public.add_fee_charges(uuid,uuid,text,jsonb,text)', 'execute'), 'K5: signed-in users can run them (the functions decide)');

select * from finish();
rollback;
