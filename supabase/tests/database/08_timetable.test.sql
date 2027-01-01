-- ClassPro tests for migration 9: subjects and the weekly timetable.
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
-- ids of things created during the test
create function tests.sess(b uuid, n text default 'Main') returns uuid language sql stable as
  $$ select id from public.batch_sessions where batch_id = b and name = n and archived_at is null $$;
create function tests.subj(n text) returns uuid language sql stable as
  $$ select id from public.subjects where name = n and archived_at is null and class_id = 'aaaaaaaa-1111-0000-0000-000000000001' $$;
create function tests.grp(n text) returns uuid language sql stable as
  $$ select id from public.student_groups where name = n and archived_at is null $$;
-- add one slot in class A as whoever is logged in
create function tests.slot(b uuid, wd int, s text, e text, subj text, t uuid default null, g text default null, sess_name text default 'Main')
returns void language sql as $$
  insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id, teacher_id, group_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', b, tests.sess(b, sess_name), wd, s::time, e::time, tests.subj(subj), t,
          case when g is null then null else tests.grp(g) end) $$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

-- O owner A, T1 T2 T3 teachers of A, X owner B, S stranger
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
insert into public.batches (id, class_id, name) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'A1'),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'A2'),
  ('aaaaaaaa-2222-0000-0000-000000000003', 'aaaaaaaa-1111-0000-0000-000000000001', 'A3'),
  ('bbbbbbbb-2222-0000-0000-000000000001', 'bbbbbbbb-1111-0000-0000-000000000001', 'B1');
-- T1 and T2 teach A1; T1 also teaches A2; T3 is assigned nowhere
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.subjects (class_id, name) values ('bbbbbbbb-1111-0000-0000-000000000001', 'B Maths');

-- the owner sets up subjects, groups and a weekend session
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
insert into public.subjects (class_id, name) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Maths'), ('aaaaaaaa-1111-0000-0000-000000000001', 'Science'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Marathi'), ('aaaaaaaa-1111-0000-0000-000000000001', 'Spare');
insert into public.student_groups (class_id, name) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Semi'), ('aaaaaaaa-1111-0000-0000-000000000001', 'NonSemi'), ('aaaaaaaa-1111-0000-0000-000000000001', 'SpareGroup');
insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Morning', '{6,7}', '08:00', '12:00');
select set_config('tests.a1', 'aaaaaaaa-2222-0000-0000-000000000001', true);
select set_config('tests.a2', 'aaaaaaaa-2222-0000-0000-000000000002', true);

-- ---------------------------------------------------------------------------------------------
-- B: basics and who sees what
-- ---------------------------------------------------------------------------------------------
select lives_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '17:00', '18:00', 'Maths', 'aaaaaaaa-0000-0000-0000-000000000001')$$, 'B1: the owner adds a slot (Monday 17-18 Maths, teacher T1)');
select is((select count(*)::int from public.timetable_slots), 1, 'B2: the owner sees it');
select is((select count(*)::int from public.subjects), 4, 'B2a: the owner sees all subjects of their class (and not the other class''s)');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.timetable_slots), 1, 'B3: the teacher of the slot sees it');
select is((select count(*)::int from public.subjects), 4, 'B3a: a teacher can read subjects');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.timetable_slots), 0, 'B4: another teacher of the same batch does NOT see it');
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select is((select count(*)::int from public.timetable_slots), 0, 'B4a: a teacher without the batch sees nothing');
select tests.login('cccccccc-0000-0000-0000-000000000001');
select is((select count(*)::int from public.timetable_slots), 0, 'B5: a stranger sees nothing');
select is((select count(*)::int from public.subjects), 0, 'B5a: ...nor subjects');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.timetable_slots), 0, 'B6: the owner of another class sees nothing');
select tests.anon();
select throws_ok($$select * from public.timetable_slots$$, '42501', null, 'B7: anon cannot read the timetable');
select throws_ok($$select * from public.subjects$$, '42501', null, 'B7a: ...nor subjects');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 2, '17:00', '18:00', 'Maths')$$, '42501', null, 'B8: a teacher cannot add a slot');
select is(tests.run_count($$update public.timetable_slots set start_time = '16:00'$$), 0, 'B9: a teacher cannot change a slot, even their own');
select is(tests.run_count($$delete from public.timetable_slots$$), 0, 'B10: a teacher cannot delete a slot');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Hack')$$, '42501', null, 'B11: a teacher cannot add a subject');
select is(tests.run_count($$update public.subjects set name = 'Hacked'$$), 0, 'B12: ...nor rename one');

-- ---------------------------------------------------------------------------------------------
-- R: the rules
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
-- teacher cannot be in two places (T1 also teaches A2)
select throws_ok($$select tests.slot(current_setting('tests.a2')::uuid, 1, '17:30', '18:30', 'Science', 'aaaaaaaa-0000-0000-0000-000000000001')$$, '23P01', null, 'R1: a teacher cannot have two overlapping slots, even in different batches');
select lives_ok($$select tests.slot(current_setting('tests.a2')::uuid, 1, '18:00', '19:00', 'Science', 'aaaaaaaa-0000-0000-0000-000000000001')$$, 'R1a: touching edges are fine (18:00 after 18:00)');
select lives_ok($$select tests.slot(current_setting('tests.a2')::uuid, 2, '17:00', '18:00', 'Science', 'aaaaaaaa-0000-0000-0000-000000000001')$$, 'R1b: the same hours on another weekday are fine');

-- groups: "everyone" overlaps with all groups; Semi and NonSemi may run together
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '17:30', '18:30', 'Science', 'aaaaaaaa-0000-0000-0000-000000000002', 'Semi')$$, '23P01', null, 'R2: a group slot cannot overlap an "everyone" slot of the batch');
select lives_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '18:00', '19:00', 'Science', 'aaaaaaaa-0000-0000-0000-000000000002', 'Semi')$$, 'R2a: Semi 18-19 with teacher T2');
select lives_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '18:00', '19:00', 'Marathi', null, 'NonSemi')$$, 'R2b: NonSemi at the SAME time (no teacher yet) is allowed');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '18:30', '19:30', 'Marathi', null, 'Semi')$$, '23P01', null, 'R2c: two Semi slots cannot overlap, whatever the teacher');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '18:30', '19:00', 'Maths')$$, '23P01', null, 'R2d: an "everyone" slot cannot overlap groups');

-- updating
select is(tests.run_count($$update public.timetable_slots set subject_id = tests.subj('Marathi') where group_id = tests.grp('Semi')$$), 1, 'R3: a slot can be edited without clashing with itself');
select throws_ok($$update public.timetable_slots set start_time = '17:30', end_time = '18:30' where group_id = tests.grp('Semi')$$, '23P01', null, 'R3a: moving a slot onto another one is refused');

-- sessions
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '09:00', '10:00', 'Maths', null, null, 'Morning')$$, '22023', null, 'R4: a slot on a weekday the session does not run is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 6, '07:00', '08:30', 'Maths', null, null, 'Morning')$$, '22023', null, 'R4a: a slot starting before the session is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 6, '11:00', '12:30', 'Maths', null, null, 'Morning')$$, '22023', null, 'R4b: a slot ending after the session is refused');
select lives_ok($$select tests.slot(current_setting('tests.a1')::uuid, 6, '09:00', '10:00', 'Maths', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'Morning')$$, 'R4c: a slot inside the session is fine');
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a2')::uuid, tests.sess(current_setting('tests.a1')::uuid), 2, '10:00', '11:00', tests.subj('Maths'))$$, '22023', null, 'R4d: the session must belong to the same batch');
insert into public.batch_sessions (class_id, batch_id, name, weekdays) values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a2')::uuid, 'Temp', '{1,2}');
update public.batch_sessions set archived_at = now() where name = 'Temp';
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a2')::uuid, (select id from public.batch_sessions where name = 'Temp'), 1, '05:00', '06:00', tests.subj('Maths'))$$, '22023', null, 'R4e: an archived session is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 9, '10:00', '11:00', 'Maths')$$, '22023', null, 'R5: weekday 9 is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 2, '11:00', '10:00', 'Maths')$$, '23514', null, 'R5a: an end before the start is refused');

-- subjects, groups, teachers
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a1')::uuid, tests.sess(current_setting('tests.a1')::uuid), 3, '10:00', '11:00', null)$$, '22023', null, 'R6: a slot without a subject is refused');
reset role;
select set_config('tests.bsubj', (select id::text from public.subjects where name = 'B Maths'), true);
select set_config('tests.archived_subj', (select id::text from public.subjects where name = 'Spare'), true);
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a1')::uuid, tests.sess(current_setting('tests.a1')::uuid), 3, '10:00', '11:00', current_setting('tests.bsubj')::uuid)$$, '22023', null, 'R6a: another class''s subject is refused');
select lives_ok($$update public.subjects set archived_at = now() where name = 'Spare'$$, 'R6b: an unused subject can be archived');
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a1')::uuid, tests.sess(current_setting('tests.a1')::uuid), 3, '10:00', '11:00', current_setting('tests.archived_subj')::uuid)$$, '22023', null, 'R6c: an archived subject is refused');
select lives_ok($$update public.student_groups set archived_at = now() where name = 'SpareGroup'$$, 'R7: an unused group can be archived');
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id, group_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a1')::uuid, tests.sess(current_setting('tests.a1')::uuid), 3, '10:00', '11:00', tests.subj('Maths'),
          (select id from public.student_groups where name = 'SpareGroup'))$$, '22023', null, 'R7a: an archived group is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 3, '10:00', '11:00', 'Maths', 'aaaaaaaa-0000-0000-0000-000000000003')$$, '22023', null, 'R8: a teacher who is not assigned to the batch is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 3, '10:00', '11:00', 'Maths', 'cccccccc-0000-0000-0000-000000000001')$$, '22023', null, 'R8a: a stranger as teacher is refused');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 3, '10:00', '11:00', 'Maths', 'bbbbbbbb-0000-0000-0000-00000000000b')$$, '22023', null, 'R8b: the owner of another class as teacher is refused');
select lives_ok($$select tests.slot(current_setting('tests.a1')::uuid, 3, '10:00', '11:00', 'Maths', 'aaaaaaaa-0000-0000-0000-00000000000a')$$, 'R8c: the owner can teach a batch without being assigned');

-- ---------------------------------------------------------------------------------------------
-- D: things slots depend on cannot be pulled away
-- ---------------------------------------------------------------------------------------------
select throws_ok($$update public.batch_sessions set archived_at = now() where name = 'Morning'$$, '55006', null, 'D1: a session with slots cannot be archived');
select throws_ok($$update public.batch_sessions set weekdays = '{7}' where name = 'Morning'$$, '55006', null, 'D2: removing a weekday that has a slot is refused');
select throws_ok($$update public.batch_sessions set start_time = '10:00', end_time = '12:00' where name = 'Morning'$$, '55006', null, 'D2a: a window that no longer contains a slot is refused');
select lives_ok($$update public.batch_sessions set start_time = '06:00', end_time = '13:00', weekdays = '{5,6,7}' where name = 'Morning'$$, 'D2b: widening the session is fine');
select throws_ok($$update public.student_groups set archived_at = now() where name = 'Semi'$$, '55006', null, 'D3: a group used by a slot cannot be archived');
select throws_ok($$update public.subjects set archived_at = now() where name = 'Maths'$$, '55006', null, 'D4: a subject used by a slot cannot be archived');

-- removing a batch assignment clears that teacher's slots in that batch only
select lives_ok($$delete from public.batch_assignments where batch_id = current_setting('tests.a2')::uuid and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'D5: the owner removes T1 from batch A2');
select is((select count(*)::int from public.timetable_slots where batch_id = current_setting('tests.a2')::uuid and teacher_id is null), 2, 'D5a: T1''s two A2 slots lost the teacher but kept time and subject');
select is((select count(*)::int from public.timetable_slots where batch_id = current_setting('tests.a1')::uuid and teacher_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 2, 'D5b: T1''s slots in A1 are untouched');
select is((select count(*)::int from public.timetable_slots where teacher_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1, 'D5c: the owner''s own slot is untouched');
-- an owner's assignment row being deleted must not drop the owner's slots
insert into public.batch_assignments (class_id, batch_id, user_id) values ('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.a1')::uuid, 'aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$delete from public.batch_assignments where batch_id = current_setting('tests.a1')::uuid and user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$, 'D5d: removing an owner''s batch assignment');
select is((select count(*)::int from public.timetable_slots where teacher_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1, 'D5e: ...keeps the owner''s slot (owners teach without assignment)');

-- removing a teacher from the class
select lives_ok($$select public.remove_teacher('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002')$$, 'D6: the owner removes teacher T2');
select is((select count(*)::int from public.timetable_slots where teacher_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 0, 'D6a: T2 is gone from the timetable');
select ok(exists (select 1 from public.timetable_slots where group_id = tests.grp('Semi') and teacher_id is null), 'D6b: the Semi slot is still there, without a teacher');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.timetable_slots), 0, 'D6c: the removed teacher sees nothing');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 5, '10:00', '11:00', 'Maths', 'aaaaaaaa-0000-0000-0000-000000000002')$$, '22023', null, 'D6d: a removed teacher cannot be given a slot');

-- the cleanup must work even if the session was changed behind the guard's back
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
reset role;
alter table public.batch_sessions disable trigger batch_sessions_slots_guard;
update public.batch_sessions set weekdays = '{7}' where name = 'Morning';
alter table public.batch_sessions enable trigger batch_sessions_slots_guard;
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$delete from public.batch_assignments where batch_id = current_setting('tests.a1')::uuid and user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'D7: removing a teacher still works when a slot no longer fits its session');
select is((select count(*)::int from public.timetable_slots where teacher_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 0, 'D7a: ...and the teacher is cleared from every slot of that batch');

-- ---------------------------------------------------------------------------------------------
-- L: strangers learn nothing
-- ---------------------------------------------------------------------------------------------
select tests.login('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '17:00', '18:00', 'Maths')$$, '42501', null, 'L1: a stranger is refused (a time that is taken)');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 4, '05:00', '05:30', 'Maths')$$, '42501', null, 'L1a: ...with the same answer for a free time');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Maths')$$, '42501', null, 'L2: a stranger gets the same answer for a taken subject name');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$select tests.slot(current_setting('tests.a1')::uuid, 1, '17:00', '18:00', 'Maths')$$, '42501', null, 'L3: the owner of another class cannot add a slot to class A');
select throws_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  values ('bbbbbbbb-1111-0000-0000-000000000001', current_setting('tests.a1')::uuid, tests.sess(current_setting('tests.a1')::uuid), 1, '10:00', '11:00',
          (select id from public.subjects where name = 'B Maths'))$$, '22023', null, 'L4: naming their own class with A''s batch and session gives "invalid session" and nothing else');
select is(tests.run_count($$update public.timetable_slots set start_time = '01:00'$$), 0, 'L5: they cannot change A''s slots');
select is(tests.run_count($$delete from public.timetable_slots$$), 0, 'L5a: ...nor delete them');
select is(tests.run_count($$update public.subjects set archived_at = now() where name = 'Maths'$$), 0, 'L5b: ...nor archive A''s subjects');

-- ---------------------------------------------------------------------------------------------
-- S: subjects
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'maths')$$, '23505', null, 'S1: a subject name is unique ignoring upper/lower case');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', ' padded ')$$, '23514', null, 'S2: a name with spaces at the ends is refused');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', '')$$, '23514', null, 'S2a: an empty name is refused');
select lives_ok($$insert into public.subjects (class_id, name) select 'aaaaaaaa-1111-0000-0000-000000000001', 'Extra ' || g from generate_series(1, 27) g$$, 'S3: the owner adds subjects up to 30 active');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'One too many')$$, '54000', null, 'S3a: the 31st active subject is refused');
select lives_ok($$update public.subjects set archived_at = now() where name = 'Extra 1'$$, 'S3b: archiving one makes room');
select lives_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'One too many')$$, 'S3c: ...and the new subject fits');
select tests.login('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Probe')$$, '42501', null, 'S3d: a stranger gets "forbidden", not "too many subjects", when the class is at its limit');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$update public.subjects set archived_at = now() where name = 'Extra 2'$$, 'S4 setup: make room again');
select lives_ok($$insert into public.subjects (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Spare')$$, 'S4: an archived subject name can be used again');

-- ---------------------------------------------------------------------------------------------
-- A: the audit log
-- ---------------------------------------------------------------------------------------------
reset role;
select ok(exists (select 1 from public.audit_log where action = 'timetable.add' and class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 'A1: adding a slot is logged');
select ok(exists (select 1 from public.audit_log where action = 'timetable.edit' and changes -> 'fields' ? 'subject_id'), 'A2: editing a slot is logged with the field names');
select ok(exists (select 1 from public.audit_log where action = 'timetable.edit' and changes -> 'fields' ? 'teacher_id'), 'A3: a teacher being cleared is logged');
select ok(not exists (select 1 from public.audit_log where action like 'timetable.%' and changes::text ~* 'maths|semi'), 'A4: the log has ids and field names, not names');

-- ---------------------------------------------------------------------------------------------
-- M: privileges
-- ---------------------------------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.timetable_slots', 'select'), 'M1: anon has no access to slots');
select ok(not has_table_privilege('anon', 'public.subjects', 'select'), 'M2: ...nor subjects');
select ok(not has_column_privilege('authenticated', 'public.timetable_slots', 'class_id', 'update'), 'M3: class_id of a slot cannot be changed');
select ok(not has_column_privilege('authenticated', 'public.timetable_slots', 'batch_id', 'update'), 'M4: batch_id cannot be changed');
select ok(not has_column_privilege('authenticated', 'public.timetable_slots', 'session_id', 'update'), 'M5: session_id cannot be changed');
select ok(has_column_privilege('authenticated', 'public.timetable_slots', 'start_time', 'update'), 'M6: times can be changed (by the owner, through the policy)');
select ok(not has_column_privilege('authenticated', 'public.subjects', 'class_id', 'update'), 'M7: class_id of a subject cannot be changed');

-- ---------------------------------------------------------------------------------------------
-- C: the cap of 500 slots (last, it deletes everything first)
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$delete from public.timetable_slots$$, 'C0: the owner clears the timetable');
select lives_ok($$insert into public.timetable_slots (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id)
  select 'aaaaaaaa-1111-0000-0000-000000000001'::uuid, b.id, tests.sess(b.id), d, (h || ':00')::time, (h || ':59')::time, tests.subj('Maths')
    from (values ('aaaaaaaa-2222-0000-0000-000000000001'::uuid), ('aaaaaaaa-2222-0000-0000-000000000002'::uuid), ('aaaaaaaa-2222-0000-0000-000000000003'::uuid)) b(id)
   cross join generate_series(1, 7) d cross join generate_series(0, 23) h
   order by 1, 2, 3 limit 500$$, 'C1: 500 slots fit');
select throws_ok($$select tests.slot('aaaaaaaa-2222-0000-0000-000000000003', 7, '23:00', '23:30', 'Maths')$$, '54000', null, 'C2: the 501st slot is refused');

select * from finish();
rollback;
