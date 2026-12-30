-- ClassPro tests for migration 4: student groups. Run with: supabase test db (rolled back at the end)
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

-- O = owner of class A, T = teacher of class A (assigned to batch A1), N = teacher of A with NO batch,
-- X = owner of class B, S = stranger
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
  ('bbbbbbbb-2222-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'B1');
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
-- a group in class B, to try to use from class A
insert into public.student_groups (id, class_id, name) values
  ('bbbbbbbb-5555-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'B-Semi');

-- ---------------------------------------------------------------------------------------------
-- Reading and writing groups
-- ---------------------------------------------------------------------------------------------
select tests.anon();
select throws_ok($$select count(*) from public.student_groups$$, '42501', null, 'S1: anon cannot read groups');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Semi')$$, 'S2: the owner creates a group');
select lives_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Non-semi')$$, 'S2a: and a second');
select throws_ok($$insert into public.student_groups (class_id, name) values ('bbbbbbbb-1111-0000-0000-000000000001', 'Sneaky')$$,
  '42501', null, 'S3: the owner of A cannot create a group in class B');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.student_groups), 2, 'S4: a teacher of A reads A''s groups (and not B''s)');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'TeacherMade')$$,
  '42501', null, 'S5: a teacher cannot create a group');
select is(tests.run_count($$update public.student_groups set name = 'Hacked'$$), 0, 'S5a: a teacher cannot rename a group (no row is changed)');
select throws_ok($$delete from public.student_groups$$, '42501', null, 'S5b: nobody can delete a group');

select tests.login('cccccccc-0000-0000-0000-000000000001');
select is((select count(*)::int from public.student_groups), 0, 'S6: a stranger reads no groups');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.student_groups where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 0, 'S6a: the owner of B reads none of A''s groups');
select is(tests.run_count($$update public.student_groups set name = 'Hacked' where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'$$), 0, 'S6b: ...and cannot change them');

-- ---------------------------------------------------------------------------------------------
-- Name rules
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', '')$$, '23514', null, 'N1: empty name refused');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', repeat('a', 41))$$, '23514', null, 'N2: 41 characters refused');
select lives_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', repeat('b', 40))$$, 'N2a: 40 characters accepted');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', ' padded')$$, '23514', null, 'N3: leading space refused');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Bad' || chr(7))$$, '23514', null, 'N4: control character refused');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'SEMI')$$, '23505', null, 'N5: a duplicate name is refused, ignoring case');
select throws_ok($$update public.student_groups set name = 'semi' where name = 'Non-semi'$$, '23505', null, 'N5a: renaming onto an existing name is refused');

-- ---------------------------------------------------------------------------------------------
-- Giving a student a group
-- ---------------------------------------------------------------------------------------------
select set_config('tests.semi', (select id::text from public.student_groups where name = 'Semi'), true);
select set_config('tests.nonsemi', (select id::text from public.student_groups where name = 'Non-semi'), true);

select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu One', 'Parent One', '9100000001',
  'aaaaaaaa-2222-0000-0000-000000000001', 'v1', false, current_setting('tests.semi')::uuid) ->> 'status'), 'created', 'E1: a student is created with a group');
select is((select group_id::text from public.enrollments where display_name = 'Stu One'), current_setting('tests.semi'), 'E1a: the group is stored');

select is((public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Two', 'Parent Two', '9100000002',
  'aaaaaaaa-2222-0000-0000-000000000001', 'v1') ->> 'status'), 'created', 'E2: the old 6-argument call still works');
select is((select group_id from public.enrollments where display_name = 'Stu Two'), null, 'E2a: ...and the student has no group');

select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Three', 'P', '9100000003',
  'aaaaaaaa-2222-0000-0000-000000000001', 'v1', false, 'bbbbbbbb-5555-0000-0000-000000000001')$$, '22023', null, 'E3: another class''s group is refused');
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Four', 'P', '9100000004',
  'aaaaaaaa-2222-0000-0000-000000000001', 'v1', false, gen_random_uuid())$$, '22023', null, 'E3a: a made-up group id is refused');

select set_config('tests.e1', (select id::text from public.enrollments where display_name = 'Stu One'), true);
select set_config('tests.e2', (select id::text from public.enrollments where display_name = 'Stu Two'), true);

select is(tests.run_count($$update public.enrollments set group_id = current_setting('tests.nonsemi')::uuid where id = current_setting('tests.e2')::uuid$$), 1, 'E4: the owner moves a student to a group');
select throws_ok($$update public.enrollments set group_id = 'bbbbbbbb-5555-0000-0000-000000000001' where id = current_setting('tests.e2')::uuid$$,
  '22023', null, 'E5: ...but not to a group of another class');
select is(tests.run_count($$update public.enrollments set group_id = null where id = current_setting('tests.e2')::uuid$$), 1, 'E6: the owner clears a group');

reset role;
select ok(exists (select 1 from public.audit_log where action = 'enrollment.edit' and row_id = current_setting('tests.e2')::uuid
                  and changes -> 'fields' ? 'group_id'), 'E7: a group change is in the audit log (field name only)');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.enrollments where group_id is not null), 1, 'E8: a teacher sees the group on the students of their batch');
select is(tests.run_count($$update public.enrollments set group_id = null$$), 0, 'E9: a teacher cannot change a student''s group');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.enrollments), 0, 'E10: a teacher with no batch sees no students');

-- ---------------------------------------------------------------------------------------------
-- Archiving
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$update public.student_groups set archived_at = now() where id = current_setting('tests.semi')::uuid$$, '55006', null,
  'A1: a group that students use cannot be archived');
select is(tests.run_count($$update public.enrollments set group_id = null where id = current_setting('tests.e1')::uuid$$), 1, 'A2: the owner moves the student out');
select is(tests.run_count($$update public.student_groups set archived_at = now() where id = current_setting('tests.semi')::uuid$$), 1, 'A3: now it can be archived');
select throws_ok($$update public.enrollments set group_id = current_setting('tests.semi')::uuid where id = current_setting('tests.e1')::uuid$$,
  '22023', null, 'A4: an archived group cannot be given to a student');
select throws_ok($$select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Five', 'P', '9100000005',
  'aaaaaaaa-2222-0000-0000-000000000001', 'v1', false, current_setting('tests.semi')::uuid)$$, '22023', null, 'A4a: ...nor when creating a student');
select lives_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Semi')$$, 'A5: an archived name can be used again');

-- ---------------------------------------------------------------------------------------------
-- At most 10 active groups per class
-- ---------------------------------------------------------------------------------------------
-- active now: Non-semi, 40x'b', Semi(new) = 3. Add 7 more to reach 10.
select lives_ok($$insert into public.student_groups (class_id, name) select 'aaaaaaaa-1111-0000-0000-000000000001', 'G' || g from generate_series(1, 7) g$$, 'L1: up to 10 active groups are allowed');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Eleventh')$$, '54000', null, 'L2: the 11th is refused');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select lives_ok($$insert into public.student_groups (class_id, name) values ('bbbbbbbb-1111-0000-0000-000000000001', 'B-Other')$$, 'L3: the limit is per class, class B is not affected');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is(tests.run_count($$update public.student_groups set archived_at = now() where name = 'G1'$$), 1, 'L4: archiving frees a place');
select lives_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Eleventh')$$, 'L4a: ...so a new group fits');
select throws_ok($$update public.student_groups set archived_at = null where name = 'G1'$$, '54000', null, 'L5: un-archiving into a full class is refused too');

-- ---------------------------------------------------------------------------------------------
-- Meta
-- ---------------------------------------------------------------------------------------------
reset role;
select ok(not has_table_privilege('anon', 'public.student_groups', 'select'), 'M1: anon has no privilege on groups');
select ok(not has_table_privilege('authenticated', 'public.student_groups', 'delete'), 'M2: nobody can delete groups');
select is(to_regprocedure('public.create_class_student(uuid,text,text,text,uuid,text,boolean)'), null, 'M3: the old 7-argument function is gone');
select ok(not has_function_privilege('anon', 'public.create_class_student(uuid,text,text,text,uuid,text,boolean,uuid)', 'execute'), 'M4: anon cannot execute the new one');
select ok(has_function_privilege('authenticated', 'public.create_class_student(uuid,text,text,text,uuid,text,boolean,uuid)', 'execute'), 'M5: signed-in users can');

select * from finish();
rollback;
