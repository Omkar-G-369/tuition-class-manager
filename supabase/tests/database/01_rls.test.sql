-- ClassPro RLS and permission tests (pgTAP). Run with: supabase test db
-- Everything runs in one transaction and is rolled back at the end.
begin;
select no_plan();

-- ---------------------------------------------------------------------------------------------
-- Test helpers (rolled back with the transaction)
-- ---------------------------------------------------------------------------------------------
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
-- number of rows a statement touches, under the caller's role (RLS applies)
create function tests.run_count(q text) returns int language plpgsql as $$
declare n int;
begin execute q; get diagnostics n = row_count; return n; end $$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;
-- pgTAP's own functions must be callable after switching role
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Fixtures (created as the table owner, so RLS does not apply here)
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner.a@example.test',   now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'teacher.a1@example.test', now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'teacher.a2@example.test', now()),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner.b@example.test',   now()),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'teacher.b1@example.test', now()),
  ('cccccccc-0000-0000-0000-000000000001', 'outsider@example.test',  now()),
  ('cccccccc-0000-0000-0000-000000000002', 'unverified@example.test', null);

insert into public.classes (id, name, created_by) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Class A', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'Class B', 'bbbbbbbb-0000-0000-0000-000000000001');
insert into public.members (class_id, user_id, role) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'owner'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'teacher'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 'teacher'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'owner'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'teacher');
insert into public.class_settings (class_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001'), ('bbbbbbbb-1111-0000-0000-000000000001');
insert into public.batches (id, class_id, name) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'A1'),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'A2'),
  ('bbbbbbbb-2222-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'B1');
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-2222-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002');
insert into public.students (id, student_code, created_via, parent_user_id) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'CP-TEST1-AAAAA', 'class', 'dddddddd-0000-0000-0000-000000000001'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'CP-TEST2-AAAAA', 'class', null),
  ('eeeeeeee-0000-0000-0000-000000000003', 'CP-TEST3-AAAAA', 'class', null),
  ('eeeeeeee-0000-0000-0000-000000000004', 'CP-TEST4-AAAAA', 'class', null),
  ('eeeeeeee-0000-0000-0000-000000000005', 'CP-TEST5-AAAAA', 'class', null);
-- the same child (student 1) is enrolled in both classes under different names
insert into public.enrollments (id, class_id, student_id, batch_id, display_name, parent_name, parent_phone,
                                source, consent_by, consent_at, consent_text_version, created_by) values
  ('aaaaaaaa-3333-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001',
   'aaaaaaaa-2222-0000-0000-000000000001', 'Aarav Joshi', 'Rajesh Joshi', '9800000001', 'class_added',
   'aaaaaaaa-0000-0000-0000-000000000001', now(), 'v1', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('aaaaaaaa-3333-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000002',
   'aaaaaaaa-2222-0000-0000-000000000001', 'Sakshi Pawar', 'Meena Pawar', '9800000002', 'class_added',
   'aaaaaaaa-0000-0000-0000-000000000001', now(), 'v1', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('aaaaaaaa-3333-0000-0000-000000000003', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000003',
   'aaaaaaaa-2222-0000-0000-000000000002', 'Rohan Jadhav', 'Sunil Jadhav', '9800000003', 'class_added',
   'aaaaaaaa-0000-0000-0000-000000000001', now(), 'v1', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('aaaaaaaa-3333-0000-0000-000000000004', 'aaaaaaaa-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000004',
   null, 'Isha Kulkarni (no batch)', 'Asha Kulkarni', '9800000004', 'class_added',
   'aaaaaaaa-0000-0000-0000-000000000001', now(), 'v1', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('bbbbbbbb-3333-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001',
   'bbbbbbbb-2222-0000-0000-000000000001', 'Aarav J.', 'R. Joshi', '9800000001', 'class_added',
   'bbbbbbbb-0000-0000-0000-000000000001', now(), 'v1', 'bbbbbbbb-0000-0000-0000-000000000001'),
  ('bbbbbbbb-3333-0000-0000-000000000002', 'bbbbbbbb-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000005',
   'bbbbbbbb-2222-0000-0000-000000000001', 'Kabir Shaikh', 'Imran Shaikh', '9800000005', 'class_added',
   'bbbbbbbb-0000-0000-0000-000000000001', now(), 'v1', 'bbbbbbbb-0000-0000-0000-000000000001');
insert into public.homework (id, class_id, batch_id, title, created_by) values
  ('aaaaaaaa-4444-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'HW A1', 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('aaaaaaaa-4444-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'HW A2', 'aaaaaaaa-0000-0000-0000-000000000003'),
  ('aaaaaaaa-4444-0000-0000-000000000003', 'aaaaaaaa-1111-0000-0000-000000000001', null, 'HW whole class', 'aaaaaaaa-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------------------------
-- G: meta-tests (these fail if anyone forgets a policy, a grant or a search_path later)
-- ---------------------------------------------------------------------------------------------
select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity$$,
  'G1: every public table has RLS enabled');

select is_empty($$select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','private') and p.prokind = 'f'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and (p.proacl is null
         or exists (select 1 from aclexplode(p.proacl) a
                    where a.privilege_type = 'EXECUTE'
                      and (a.grantee = 0 or a.grantee = (select oid from pg_roles where rolname = 'anon'))))$$,
  'G2: no function is executable by PUBLIC or anon');

select is_empty($$select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','private') and p.prosecdef
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and not coalesce(p.proconfig::text ilike '%search_path=%', false)$$,
  'G2a: every security definer function has a fixed search_path');

select is_empty($$select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and p.prosrc not ilike '%auth.uid()%'$$,
  'G2b: every public security definer function checks auth.uid()');

select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public','private') and c.relkind in ('v','m')$$,
  'G3/G4: no views or materialized views exist (any future view needs security_invoker)');

select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','S')
    and (has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger')
         or has_any_column_privilege('anon', c.oid, 'select,insert,update'))$$,
  'G9: anon holds no privilege on any table or sequence');

select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relname not in ('students', 'classes', 'profiles', 'push_subscriptions', 'push_preferences')
    and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'class_id' and not a.attisdropped)$$,
  'G10: every public table has class_id (reviewed exceptions: students, classes, profiles, push_subscriptions, push_preferences)');

select is_empty($$select 1 where exists (
    select 1 from pg_policies where schemaname in ('public','private')
      and (coalesce(qual,'') || coalesce(with_check,'')) ~* ('user_' || 'metadata|raw_user_' || 'meta_data|raw_app_' || 'meta_data'))
  or exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public','private') and p.prosrc ~* ('user_' || 'metadata|raw_user_' || 'meta_data|raw_app_' || 'meta_data'))$$,
  'G6: no policy or function uses editable user metadata for authorization');

select is_empty($$select c.conrelid::regclass::text, c.conname from pg_constraint c
  where c.contype = 'f' and c.connamespace = 'public'::regnamespace
    and not exists (select 1 from pg_index i where i.indrelid = c.conrelid
      and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey
      and c.conkey @> (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)])$$,
  'G7: every foreign key has a supporting index');

select is_empty($$select 1 where has_table_privilege('authenticated', 'public.audit_log', 'insert,update,delete,truncate')
  or has_table_privilege('authenticated', 'public.payments', 'insert,update,delete,truncate')
  or has_table_privilege('authenticated', 'public.enrollments', 'insert,delete,truncate')
  or has_table_privilege('authenticated', 'public.members', 'insert,update,delete,truncate')
  or has_table_privilege('authenticated', 'public.students', 'insert,update,delete,truncate')$$,
  'G8: clients hold no write privilege on audit_log, payments, members, students; no insert or delete on enrollments');

select is((select count(*)::int from information_schema.table_privileges
           where grantee = 'authenticated' and table_schema = 'public' and table_name = 'enrollment_requests'),
          0, 'R0: enrollment_requests is reserved, with no privileges granted');

-- ---------------------------------------------------------------------------------------------
-- E: enrollments (class isolation, teacher scope)
-- ---------------------------------------------------------------------------------------------
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');   -- owner of class B
select is((select count(*)::int from public.enrollments), 2, 'E1: ownerB sees exactly class B enrollments');
select is((select count(*)::int from public.enrollments where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 0, 'E1: ownerB filtering for class A gets nothing');
select is((select count(*)::int from public.enrollments where id = 'aaaaaaaa-3333-0000-0000-000000000001'), 0, 'E1: ownerB cannot fetch a known class A enrollment id');
select is((select display_name from public.enrollments where student_id = 'eeeeeeee-0000-0000-0000-000000000001'),
          'Aarav J.', 'E3: ownerB sees only its own name for the shared child');
select is(tests.run_count($$update public.enrollments set display_name = 'Hacked' where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'$$),
          0, 'E4: ownerB cannot update class A enrollments');
select throws_ok($$update public.enrollments set class_id = 'aaaaaaaa-1111-0000-0000-000000000001' where id = 'bbbbbbbb-3333-0000-0000-000000000001'$$,
          '42501', null, 'E5: class_id cannot be changed (column grant)');
select throws_ok($$update public.enrollments set batch_id = 'aaaaaaaa-2222-0000-0000-000000000001' where id = 'bbbbbbbb-3333-0000-0000-000000000001'$$,
          '23503', null, 'E6: moving to a batch of another class is a foreign key violation');
select throws_ok($$insert into public.enrollments (class_id, student_id, display_name, source, created_by)
          values ('bbbbbbbb-1111-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000002', 'X', 'parent_approved', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
          '42501', null, 'E7: direct insert is denied');
select throws_ok($$delete from public.enrollments where id = 'bbbbbbbb-3333-0000-0000-000000000001'$$,
          '42501', null, 'E7: direct delete is denied');
select throws_ok($$update public.enrollments set status = 'revoked' where id = 'bbbbbbbb-3333-0000-0000-000000000001'$$,
          '42501', null, 'E7: status cannot be changed directly');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');   -- owner of class A
select is((select count(*)::int from public.enrollments), 4, 'E2: ownerA sees exactly class A enrollments (including students without a batch)');
select is((select display_name from public.enrollments where student_id = 'eeeeeeee-0000-0000-0000-000000000001'),
          'Aarav Joshi', 'E3: ownerA sees only its own name for the shared child');

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- teacher of A1
select is((select count(*)::int from public.enrollments), 2, 'E8: teacherA1 sees only batch A1 students');
select is((select count(*)::int from public.enrollments where batch_id is null), 0, 'E8: teacherA1 cannot see students without a batch');
select is(tests.run_count($$update public.enrollments set display_name = 'Nope'$$), 0, 'E9: teachers cannot edit student details');

select tests.anon();
select throws_ok($$select * from public.enrollments$$, '42501', null, 'E12: anon is denied on enrollments');
select throws_ok($$select * from public.students$$,    '42501', null, 'E12: anon is denied on students');
select tests.login('cccccccc-0000-0000-0000-000000000001');   -- signed in, in no class
select is((select count(*)::int from public.enrollments), 0, 'E12: an outsider sees no enrollments');
select is((select count(*)::int from public.classes), 0, 'E12: an outsider sees no classes');

-- E10: removing a teacher closes access on the very next query
reset role;
select public.remove_teacher('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003') where false;
update public.members set removed_at = now() where user_id = 'aaaaaaaa-0000-0000-0000-000000000003';
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select is((select count(*)::int from public.enrollments), 0, 'E10: a removed teacher sees nothing');
reset role;
update public.members set removed_at = null where user_id = 'aaaaaaaa-0000-0000-0000-000000000003';

-- ---------------------------------------------------------------------------------------------
-- S: students (global table, no personal data)
-- ---------------------------------------------------------------------------------------------
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.students), 2, 'S1: ownerB sees only students enrolled in class B');
select is((select count(*)::int from public.students where id = 'eeeeeeee-0000-0000-0000-000000000003'), 0, 'S2: ownerB cannot see a class A only student');
select throws_ok($$select parent_user_id from public.students$$, '42501', null, 'S3: parent_user_id is not readable');
select throws_ok($$select created_via from public.students$$,    '42501', null, 'S3: created_via is not readable');
select throws_ok($$insert into public.students (student_code, created_via) values ('X', 'class')$$, '42501', null, 'S4: no client insert on students');
select throws_ok($$update public.students set student_code = 'X'$$, '42501', null, 'S4: no client update on students');
select throws_ok($$delete from public.students$$, '42501', null, 'S4: no client delete on students');
select throws_ok($$select * from public.enrollment_requests$$, '42501', null, 'R3: enrollment_requests cannot be read by clients');

-- ---------------------------------------------------------------------------------------------
-- C: create_class, create_class_student, duplicates, revocation
-- ---------------------------------------------------------------------------------------------
select tests.login('cccccccc-0000-0000-0000-000000000001');
create temp table _new_class as select public.create_class('Outsider Academy') as id;
grant select on _new_class to authenticated;
select ok((select count(*) = 1 from public.classes), 'C1: create_class makes the caller the owner');
select throws_ok($$select public.create_class('')$$, '22023', null, 'C2: empty class name is rejected');
select public.create_class('Second');
select public.create_class('Third');
select throws_ok($$select public.create_class('Fourth')$$, '54000', null, 'C3: classes per account are capped at 3');

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- a teacher
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'P', '9811111111', null, 'v1')$$,
         '42501', null, 'S5: a teacher cannot create students');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'P', '9811111111', null, 'v1')$$,
         '42501', null, 'S5: ownerB cannot create students in class A');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'P', '9811111111', null, '')$$,
         '22023', null, 'C4: the consent confirmation is required');
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'P', 'abc', null, 'v1')$$,
         '22023', null, 'C5: invalid phone is rejected');
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'P', '9811111111', 'bbbbbbbb-2222-0000-0000-000000000001', 'v1')$$,
         '22023', null, 'C6: a batch from another class is rejected');
select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'Pa', '98111 11111', 'aaaaaaaa-2222-0000-0000-000000000001', 'v1')) ->> 'status',
          'created', 'C7: a student is created with consent recorded');
select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', '  new   KID ', 'Pa', '+91 9811111111', null, 'v1')) ->> 'status',
          'duplicate_warning', 'D1: same name and phone gives a warning and creates nothing');
select is((select count(*)::int from public.enrollments where display_name ilike 'new%kid%'), 1, 'D1: nothing was inserted by the warning');
select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'Pa', '9811111111', null, 'v1', true)) ->> 'status',
          'created', 'D2: confirming the duplicate creates the second record');
select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'New Kid', 'Pa', '9822222222', null, 'v1')) ->> 'status',
          'created', 'D5: same name with a different phone is not a duplicate');
select matches((select student_code from public.students where student_code not like 'CP-TEST%' limit 1),
               '^CP-[2-9A-HJKMN-NP-Z]{5}-[2-9A-HJKMN-NP-Z]{5}$', 'S6: Student IDs use the 31-character alphabet');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((public.create_class_student('bbbbbbbb-1111-0000-0000-000000000001', 'New Kid', 'Pa', '9811111111', null, 'v1')) ->> 'status',
          'created', 'D3: the same name and phone in class B does not warn (and leaks nothing about class A)');

-- ---------------------------------------------------------------------------------------------
-- A: attendance
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- teacherA1
select is((public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"absent"},{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000002","status":"present"}]'::jsonb)) ->> 'changed',
     '2', 'A: a teacher marks attendance for their own batch');
select is((select count(*)::int from public.attendance), 2, 'A2: teacherA1 reads their batch attendance');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000002'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000003","status":"present"}]'::jsonb)$$,
     '42501', null, 'A3: a teacher cannot mark a batch they are not assigned to');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000003","status":"present"}]'::jsonb)$$,
     '22023', null, 'A4: a student from another batch is rejected');
select throws_ok($$insert into public.attendance (class_id, batch_id, enrollment_id, on_date, status, marked_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001','aaaaaaaa-2222-0000-0000-000000000001','aaaaaaaa-3333-0000-0000-000000000001', current_date, 'present', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
     '42501', null, 'A5: direct insert is denied');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date + 1,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"present"}]'::jsonb)$$,
     '22023', null, 'A8: a future date is rejected');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date - 30,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"present"}]'::jsonb)$$,
     '42501', null, 'A7: a teacher cannot edit a date older than the window');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"maybe"}]'::jsonb)$$,
     '22023', null, 'A: an unknown status is rejected');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');   -- ownerA
select is((public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date - 30,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"present"}]'::jsonb)) ->> 'changed',
     '1', 'A7: the owner may edit older dates');
select is((public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"present"}]'::jsonb)) ->> 'changed',
     '1', 'A9: changing absent to present counts as one change');
select is((select count(*)::int from public.audit_log where action = 'attendance.set'
           and changes ->> 'from' = 'absent' and changes ->> 'to' = 'present'), 1, 'A9: the change is audited with old and new status');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');   -- ownerB
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","status":"absent"}]'::jsonb)$$,
     '42501', null, 'A11: ownerB cannot mark class A batches');
select is((select count(*)::int from public.attendance), 0, 'A1: ownerB reads no class A attendance');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     '[{"enrollment_id":"bbbbbbbb-3333-0000-0000-000000000001","status":"absent"}]'::jsonb)$$,
     '22023', null, 'A12: an enrollment from another class is rejected');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
     (select jsonb_agg(jsonb_build_object('enrollment_id', 'aaaaaaaa-3333-0000-0000-000000000001', 'status', 'present')) from generate_series(1, 201)))$$,
     '22023', null, 'A13: more than 200 entries are rejected');
select throws_ok($$select public.mark_session_attendance(null, (now() at time zone 'Asia/Kolkata')::date, '[]'::jsonb)$$, '42501', null, 'A: a missing batch is refused');

-- ---------------------------------------------------------------------------------------------
-- F: fees
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 150000, 'upi', date '2026-03-31')) ->> 'receipt_no',
          '2025-26/0001', 'F13: a payment on 31 March belongs to the 2025-26 year');
select is((public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 200000, 'cash', date '2026-04-01')) ->> 'receipt_no',
          '2026-27/0001', 'F13: a payment on 1 April starts the 2026-27 year');
select is((public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000002', 50000, 'cash', date '2026-04-02')) ->> 'receipt_no',
          '2026-27/0002', 'F8: receipt numbers increase one by one per class and year');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 0, 'cash', date '2026-04-01')$$,
          '22023', null, 'F9: zero amount is rejected');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', -500, 'cash', date '2026-04-01')$$,
          '22023', null, 'F9: negative amount is rejected');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 100, 'cash', (now() at time zone 'Asia/Kolkata')::date + 1)$$,
          '22023', null, 'F: a future payment date is rejected');
select throws_ok($$update public.payments set amount_paise = 1$$, '42501', null, 'F6: the owner cannot edit a payment');
select throws_ok($$delete from public.payments$$, '42501', null, 'F6: the owner cannot delete a payment');
select throws_ok($$insert into public.payments (class_id, enrollment_id, kind, amount_paise, mode, paid_on, receipt_no, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001','aaaaaaaa-3333-0000-0000-000000000001','payment',1,'cash',current_date,'X','aaaaaaaa-0000-0000-0000-000000000001')$$,
     '42501', null, 'F6: no direct insert either');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'bbbbbbbb-3333-0000-0000-000000000001', 100, 'cash', date '2026-04-01')$$,
          'P0002', null, 'F11: a payment for another class enrollment is refused');
select ok((public.reverse_payment('aaaaaaaa-1111-0000-0000-000000000001',
          (select id from public.payments where receipt_no = '2026-27/0002'))) ? 'reversal_id', 'F: a payment can be reversed');
select throws_ok($$select public.reverse_payment('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.payments where receipt_no = '2026-27/0002'))$$,
          '23505', null, 'F: the same payment cannot be reversed twice');
select is((select sum(case kind when 'payment' then amount_paise else -amount_paise end)::int
           from public.payments where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000002'), 0, 'F10: payment plus reversal nets to zero');

select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000003', 70000, 'cash', date '2026-04-03');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- teacherA1, fee flag off
select is((select count(*)::int from public.payments), 0, 'F1: teachers see no payments while the flag is off');
select throws_ok($$select public.record_payment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001', 100, 'cash', date '2026-04-01')$$,
          '42501', null, 'F3: a teacher cannot record payments');
reset role;
update public.class_settings set teachers_can_view_fees = true where class_id = 'aaaaaaaa-1111-0000-0000-000000000001';
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.payments), 4, 'F2: with the flag on, teacherA1 sees only payments of batch A1 students (not the batch A2 payment)');
select throws_ok($$select public.reverse_payment('aaaaaaaa-1111-0000-0000-000000000001', (select id from public.payments limit 1))$$,
          '42501', null, 'F3: a teacher cannot reverse payments');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
update public.class_settings set teachers_can_view_fees = false where class_id = 'aaaaaaaa-1111-0000-0000-000000000001';
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.payments), 0, 'F5: turning the flag off takes effect on the next query');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.payments), 0, 'F4: ownerB sees no class A payments');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select * from public.receipt_counters$$, '42501', null, 'F: receipt counters are not readable by clients');

-- ---------------------------------------------------------------------------------------------
-- M: tests and marks
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- teacherA1
create temp table _exam as select public.create_exam('aaaaaaaa-2222-0000-0000-000000000001', 'Unit test 1', 50, date '2026-11-01') as id;
grant select on _exam to authenticated;
select is((public.save_marks((select id from _exam),
     '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","marks":42.5},{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000002","marks":null}]'::jsonb)) ->> 'changed',
     '2', 'M: a teacher saves marks for their batch (null means absent)');
select throws_ok($$select public.save_marks((select id from _exam), '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","marks":51}]'::jsonb)$$,
     '22023', null, 'M4: marks above the maximum are rejected');
select throws_ok($$select public.save_marks((select id from _exam), '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","marks":-1}]'::jsonb)$$,
     '22023', null, 'M4: negative marks are rejected');
select throws_ok($$select public.save_marks((select id from _exam), '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000003","marks":10}]'::jsonb)$$,
     '22023', null, 'M5: a student from another batch is rejected');
select throws_ok($$insert into public.marks (class_id, batch_id, test_id, enrollment_id, marks_obtained, entered_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001','aaaaaaaa-2222-0000-0000-000000000001',(select id from _exam),'aaaaaaaa-3333-0000-0000-000000000001',1,'aaaaaaaa-0000-0000-0000-000000000002')$$,
     '42501', null, 'M6: direct insert on marks is denied');
select throws_ok($$select public.create_exam('aaaaaaaa-2222-0000-0000-000000000002', 'Sneaky', 10, date '2026-11-02')$$,
     '42501', null, 'M3: a teacher cannot create tests for another batch');
select is((public.save_marks((select id from _exam), '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","marks":44}]'::jsonb)) ->> 'changed',
     '1', 'M8: editing a mark is a change');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.audit_log where action = 'marks.set' and (changes ->> 'from') = '42.50' and (changes ->> 'to') = '44'),
     1, 'M8: the edit is audited with old and new values');
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');   -- teacherA2
select is((select count(*)::int from public.marks), 0, 'M2: teacherA2 cannot read batch A1 marks');
select is((select count(*)::int from public.exams), 0, 'M2: teacherA2 cannot read batch A1 tests');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.marks), 0, 'M1: ownerB reads no class A marks');
select throws_ok($$select public.save_marks((select id from _exam), '[{"enrollment_id":"aaaaaaaa-3333-0000-0000-000000000001","marks":1}]'::jsonb)$$,
     '42501', null, 'M1: ownerB cannot write class A marks');

-- ---------------------------------------------------------------------------------------------
-- H: homework (announcements use identical policies)
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');   -- teacherA1
select is((select count(*)::int from public.homework), 2, 'H1/H2: teacherA1 sees own batch homework and whole-class items, not batch A2');
select throws_ok($$insert into public.homework (class_id, batch_id, title, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001', null, 'whole class', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
     '42501', null, 'H3: a teacher cannot post to the whole class');
select throws_ok($$insert into public.homework (class_id, batch_id, title, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'x', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
     '42501', null, 'H4: a teacher cannot post to an unassigned batch');
select throws_ok($$insert into public.homework (class_id, batch_id, title, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'x', 'aaaaaaaa-0000-0000-0000-000000000001')$$,
     '42501', null, 'H8: created_by must be the caller');
select lives_ok($$insert into public.homework (class_id, batch_id, title, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Mine', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
     'H: a teacher can post to their own batch');
select is(tests.run_count($$update public.homework set title = 'edited' where id = 'aaaaaaaa-4444-0000-0000-000000000002'$$), 0, 'H5: a teacher cannot edit another batch''s homework');
select is(tests.run_count($$update public.homework set title = 'edited' where id = 'aaaaaaaa-4444-0000-0000-000000000003'$$), 0, 'H5: a teacher cannot edit a whole-class item');
select throws_ok($$update public.homework set created_by = 'aaaaaaaa-0000-0000-0000-000000000001' where title = 'Mine'$$, '42501', null, 'H9: created_by cannot be changed');
select throws_ok($$update public.homework set class_id = 'bbbbbbbb-1111-0000-0000-000000000001' where title = 'Mine'$$, '42501', null, 'H9: class_id cannot be changed');
select throws_ok($$update public.homework set batch_id = 'aaaaaaaa-2222-0000-0000-000000000002' where title = 'Mine'$$, '42501', null, 'H7: a teacher cannot move an item to an unassigned batch');
select throws_ok($$insert into public.homework (class_id, batch_id, title, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', repeat('x', 201), 'aaaaaaaa-0000-0000-0000-000000000002')$$,
     '23514', null, 'H13: an oversized title is rejected');
select throws_ok($$update public.homework set deleted_at = now() where title = 'Mine'$$, '42501', null, 'H10: soft delete is not possible by direct update');
select lives_ok($$select public.delete_homework((select id from public.homework where title = 'Mine'))$$, 'H10: a teacher can soft delete their own item through the function');
select throws_ok($$select public.delete_homework('aaaaaaaa-4444-0000-0000-000000000002')$$, '42501', null, 'H10: but not another batch''s item');
select is((select count(*)::int from public.homework where title = 'Mine'), 0, 'H10: a soft-deleted item is hidden');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.homework), 0, 'H11: ownerB sees no class A homework');
select throws_ok($$insert into public.homework (class_id, batch_id, title, created_by)
     values ('aaaaaaaa-1111-0000-0000-000000000001', null, 'x', 'bbbbbbbb-0000-0000-0000-000000000001')$$,
     '42501', null, 'H11: ownerB cannot write into class A');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.homework), 3, 'H6: ownerA sees all class A homework');

-- ---------------------------------------------------------------------------------------------
-- V: revoking an enrollment keeps the class's own records
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select public.revoke_enrollment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000001')$$, 'V1: the owner can revoke an enrollment');
select is((select display_name from public.enrollments where id = 'aaaaaaaa-3333-0000-0000-000000000001'), 'Former student', 'V1: the name is replaced');
select ok((select c.parent_phone is null and c.parent_name is null from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array['aaaaaaaa-3333-0000-0000-000000000001']::uuid[]) c), 'V1: the parent contact is removed');
select ok((select count(*) >= 1 from public.attendance where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001'), 'V1: attendance remains');
select ok((select count(*) >= 1 from public.payments where enrollment_id = 'aaaaaaaa-3333-0000-0000-000000000001'), 'V1: payments remain');
select is(tests.run_count($$update public.enrollments set display_name = 'Back again' where id = 'aaaaaaaa-3333-0000-0000-000000000001'$$), 0, 'V: a revoked enrollment cannot be edited');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select throws_ok($$select public.revoke_enrollment('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-3333-0000-0000-000000000002')$$, '42501', null, 'V: ownerB cannot revoke class A enrollments');

-- ---------------------------------------------------------------------------------------------
-- M: members, ownership and teacher invitations
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.members), 1, 'MB: a teacher sees only their own membership row');
select throws_ok($$update public.members set role = 'owner' where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$, '42501', null, 'MB: a teacher cannot promote themselves');
reset role;
select throws_ok($$update public.members set role = 'teacher' where user_id = 'bbbbbbbb-0000-0000-0000-000000000001'$$,
                 '23514', null, 'M1: the last owner cannot be demoted');
select throws_ok($$update public.members set removed_at = now() where user_id = 'bbbbbbbb-0000-0000-0000-000000000001'$$,
                 '23514', null, 'M1: the last owner cannot be removed');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select public.transfer_ownership('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002')$$, 'M2: ownership can be transferred');
reset role;
select is((select count(*)::int from public.members where class_id = 'aaaaaaaa-1111-0000-0000-000000000001' and role = 'owner' and removed_at is null),
          1, 'M2: exactly one owner after the transfer');
select is((select role from public.members where user_id = 'aaaaaaaa-0000-0000-0000-000000000002' and class_id = 'aaaaaaaa-1111-0000-0000-000000000001'),
          'owner', 'M2: the new owner holds the owner role');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select lives_ok($$select public.transfer_ownership('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001')$$, 'M2: and it can be handed back');

-- teacher invitations
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
create temp table _invite as select public.create_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', 'Outsider@Example.test') ->> 'token' as token;
grant select on _invite to authenticated;
select throws_ok($$select token_hash from public.teacher_invites$$, '42501', null, 'I: the token hash is never readable');
select is((select count(*)::int from public.teacher_invites), 1, 'I: the owner sees the invitation (without the secret)');
select tests.login('cccccccc-0000-0000-0000-000000000002');   -- unverified email
select throws_ok($$select public.claim_teacher_invite((select token from _invite))$$, 'P0001', null, 'I: an account without a verified email cannot claim');
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');    -- wrong email
select throws_ok($$select public.claim_teacher_invite((select token from _invite))$$, 'P0001', null, 'I: a different email cannot claim');
select throws_ok($$select public.claim_teacher_invite('not-a-real-token')$$, 'P0001', null, 'I: a wrong token fails with the same error');
select tests.login('cccccccc-0000-0000-0000-000000000001');    -- the invited email
select is((public.claim_teacher_invite((select token from _invite))), 'aaaaaaaa-1111-0000-0000-000000000001'::uuid, 'I: the invited, verified account can claim');
select throws_ok($$select public.claim_teacher_invite((select token from _invite))$$, 'P0001', null, 'I: an invitation works only once');
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select throws_ok($$select public.create_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', 'x@example.test')$$, '42501', null, 'I: a teacher cannot invite others');

-- ---------------------------------------------------------------------------------------------
-- AU: audit log
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select ok((select count(*) > 0 from public.audit_log), 'AU1: the owner reads their audit log');
select is((select count(*)::int from public.audit_log where class_id = 'bbbbbbbb-1111-0000-0000-000000000001'), 0, 'AU1: and never another class''s');
select throws_ok($$insert into public.audit_log (class_id, action, table_name) values ('aaaaaaaa-1111-0000-0000-000000000001','x','x')$$, '42501', null, 'AU3: no client insert');
select throws_ok($$update public.audit_log set action = 'x'$$, '42501', null, 'AU3: no client update');
select throws_ok($$delete from public.audit_log$$, '42501', null, 'AU3: no client delete');
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');   -- a teacher
select is((select count(*)::int from public.audit_log), 0, 'AU2: teachers read no audit rows');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.audit_log where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 0, 'AU6: ownerB cannot read class A audit rows');
reset role;
select throws_ok($$update public.audit_log set action = 'tampered'$$, '42501', null, 'AU4: even the table owner cannot update the audit log');
select throws_ok($$delete from public.audit_log$$, '42501', null, 'AU4: or delete from it');
select throws_ok($$truncate public.audit_log$$, '42501', null, 'AU5: or truncate it');
select is((select count(*)::int from public.audit_log where changes::text ~* '(Aarav|Sakshi|Rohan|9800000)'), 0, 'AU: the audit log holds no child or parent personal data');

select * from finish();
rollback;