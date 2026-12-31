-- ClassPro tests for migration 7: what teachers can see of a student's parent.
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
create function tests.run_count(q text) returns int language plpgsql as $$
declare n int;
begin execute q; get diagnostics n = row_count; return n; end $$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

-- O = owner of A. T = teacher of A assigned to A1. N = teacher of A with no batch.
-- X = owner of B. S = stranger.
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'owner.a@example.test',   now()),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'teacher.a1@example.test', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'teacher.a2@example.test', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'owner.b@example.test',    now()),
  ('cccccccc-0000-0000-0000-000000000001', 'stranger@example.test',   now());
insert into public.classes (id, name, created_by) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Class A', 'aaaaaaaa-0000-0000-0000-00000000000a'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'Class B', 'bbbbbbbb-0000-0000-0000-00000000000b');
insert into public.members (class_id, user_id, role) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'owner'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'teacher'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'teacher'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-00000000000b', 'owner');
insert into public.class_settings (class_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001'), ('bbbbbbbb-1111-0000-0000-000000000001');
insert into public.batches (id, class_id, name) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'A1'),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'A2'),
  ('bbbbbbbb-2222-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'B1');
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu One',   'Parent One',   '9100000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'v1');
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Two',   'Parent Two',   '9100000002', 'aaaaaaaa-2222-0000-0000-000000000002', 'v1');
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Three', 'Parent Three', '9100000003', null, 'v1');
select set_config('tests.e1', (select id::text from public.enrollments where display_name = 'Stu One'),   true);
select set_config('tests.e2', (select id::text from public.enrollments where display_name = 'Stu Two'),   true);
select set_config('tests.e3', (select id::text from public.enrollments where display_name = 'Stu Three'), true);
select set_config('tests.all', (select array_to_string(array_agg(id), ',') from public.enrollments), true);

-- ---------------------------------------------------------------------------------------------
-- C: the contract. Nobody reads the parent columns directly.
-- ---------------------------------------------------------------------------------------------
select is((select teacher_parent_details from public.class_settings where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 'hidden', 'C1: the default is "hidden"');
select throws_ok($$select parent_phone from public.enrollments$$, '42501', null, 'C2: even the owner cannot read parent_phone directly');
select throws_ok($$select parent_name from public.enrollments$$,  '42501', null, 'C2a: ...nor parent_name');
select throws_ok($$select parent_phone_norm from public.enrollments$$, '42501', null, 'C2b: ...nor the normalised phone');
select throws_ok($$select name_norm from public.enrollments$$,    '42501', null, 'C2c: ...nor the normalised name');
select throws_ok($$select * from public.enrollments$$,            '42501', null, 'C2d: "select *" is refused, it would include the parent columns');
select lives_ok($$select id, display_name, batch_id, group_id, status from public.enrollments$$, 'C3: the safe columns are readable');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select parent_phone from public.enrollments$$, '42501', null, 'C4: a teacher cannot read parent_phone directly either');
select throws_ok($$select parent_name from public.enrollments$$,  '42501', null, 'C4a: ...nor parent_name');
select is((select count(*)::int from public.enrollments), 1, 'C5: a teacher still reads the students of their batch (safe columns)');

-- ---------------------------------------------------------------------------------------------
-- O: the owner always sees everything
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', string_to_array(current_setting('tests.all'), ',')::uuid[])), 3, 'O1: the owner gets all three students');
select is((select parent_phone from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid])), '9100000001', 'O2: with the phone');
select is((select parent_name from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e3')::uuid])), 'Parent Three', 'O3: ...including a student without a batch');

-- ---------------------------------------------------------------------------------------------
-- T: a teacher, at each level
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', string_to_array(current_setting('tests.all'), ',')::uuid[])), 1,
          'T1: a teacher gets only the students of their own batch');
select ok((select c.parent_name is null and c.parent_phone is null from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid]) c),
          'T2: at "hidden" the teacher gets no name and no phone');
select is((select teacher_parent_details from public.class_settings where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 'hidden', 'T3: a teacher can READ the setting (to explain why it is empty)');
select is(tests.run_count($$update public.class_settings set teacher_parent_details = 'name_and_phone'$$), 0, 'T4: a teacher cannot change the setting');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$update public.class_settings set teacher_parent_details = 'everything' where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'$$, '23514', null, 'T5: an unknown level is refused');
select is(tests.run_count($$update public.class_settings set teacher_parent_details = 'name_only' where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'$$), 1, 'T6: the owner switches to "name_only"');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select c.parent_name from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid]) c), 'Parent One', 'T7: now the teacher sees the parent name');
select ok((select c.parent_phone is null from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid]) c), 'T7a: ...but NOT the phone');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is(tests.run_count($$update public.class_settings set teacher_parent_details = 'name_and_phone' where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'$$), 1, 'T8: the owner switches to "name_and_phone"');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select c.parent_phone from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid]) c), '9100000001', 'T9: now the teacher sees the phone too');
select is((select count(*)::int from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e2')::uuid, current_setting('tests.e3')::uuid])), 0,
          'T10: ...but still only for their own batch (A2 and "no batch" students are not returned)');
select is(tests.run_count($$update public.enrollments set parent_phone = '9000000000'$$), 0, 'T11: a teacher can never change parent details');

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', string_to_array(current_setting('tests.all'), ',')::uuid[])), 0, 'T12: a teacher with no batch gets nothing');

-- ---------------------------------------------------------------------------------------------
-- W: the owner still edits, and the other functions still work
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is(tests.run_count($$update public.enrollments set parent_phone = '9199999999', parent_name = 'Changed' where id = current_setting('tests.e1')::uuid$$), 1, 'W1: the owner can still edit parent details');
select is((select parent_phone from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid])), '9199999999', 'W1a: and reads the new value through the function');
select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Two', 'Parent Two', '9100000002', null, 'v1') ->> 'status'), 'duplicate_warning', 'W2: the duplicate check still works (it runs with definer rights)');
select lives_ok($$select public.revoke_enrollment('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.e2')::uuid)$$, 'W3: revoking still works');
select ok((select c.parent_name is null and c.parent_phone is null from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e2')::uuid]) c), 'W3a: ...and the contact is cleared');

-- ---------------------------------------------------------------------------------------------
-- A: access to the function itself
-- ---------------------------------------------------------------------------------------------
select tests.login('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$select * from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid])$$, '42501', null, 'A1: a stranger is refused');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$select * from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid])$$, '42501', null, 'A2: the owner of another class is refused');
select is((select count(*)::int from public.get_parent_contacts('bbbbbbbb-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid])), 0, 'A3: naming their OWN class with A''s student ids returns nothing');
select tests.anon();
select throws_ok($$select * from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[gen_random_uuid()])$$, '42501', null, 'A4: anon cannot call it');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', '{}'::uuid[])), 0, 'A5: an empty list returns nothing');
select throws_ok($$select * from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', null)$$, '22023', null, 'A6: null is refused');
select throws_ok($$select * from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', (select array_agg(gen_random_uuid()) from generate_series(1, 101)))$$, '22023', null, 'A7: more than 100 at a time is refused');

-- a removed teacher loses it at once
select public.remove_teacher('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select * from public.get_parent_contacts('aaaaaaaa-1111-0000-0000-000000000001', array[current_setting('tests.e1')::uuid])$$, '42501', null, 'A8: a removed teacher is refused');

-- ---------------------------------------------------------------------------------------------
-- L: the setting change is logged; meta checks
-- ---------------------------------------------------------------------------------------------
reset role;
select is((select count(*)::int from public.audit_log where action = 'settings.parent_details' and class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 2, 'L1: each change of the setting is in the audit log');
select ok(exists (select 1 from public.audit_log where action = 'settings.parent_details' and changes ->> 'from' = 'name_only' and changes ->> 'to' = 'name_and_phone'), 'L1a: with the old and the new value');
select ok(not has_column_privilege('authenticated', 'public.enrollments', 'parent_phone', 'select'), 'M1: signed-in users cannot select parent_phone');
select ok(not has_column_privilege('authenticated', 'public.enrollments', 'parent_name', 'select'),  'M2: ...nor parent_name');
select ok(has_column_privilege('authenticated', 'public.enrollments', 'display_name', 'select'),   'M3: ...but can select display_name');
select ok(has_column_privilege('authenticated', 'public.enrollments', 'parent_phone', 'update'),   'M4: the owner update grant on parent_phone is kept');
select ok(not has_function_privilege('anon', 'public.get_parent_contacts(uuid,uuid[])', 'execute'), 'M5: anon cannot execute the function');
select ok(has_function_privilege('authenticated', 'public.get_parent_contacts(uuid,uuid[])', 'execute'), 'M6: signed-in users can');

select * from finish();
rollback;
