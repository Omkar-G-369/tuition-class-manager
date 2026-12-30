-- ClassPro tests for migration 5: batch sessions and attendance per session.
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

-- O = owner of class A. T = teacher of A (assigned to A1). N = teacher of A with no batch.
-- X = owner of class B. S = stranger.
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

-- ---------------------------------------------------------------------------------------------
-- D: the automatic "Main" session
-- ---------------------------------------------------------------------------------------------
select is((select count(*)::int from public.batch_sessions), 3, 'D1: every new batch got exactly one session');
select is((select count(*)::int from public.batch_sessions where name = 'Main' and weekdays = '{1,2,3,4,5,6,7}' and start_time is null and end_time is null), 3,
          'D2: ...called Main, every day, no times');

-- ---------------------------------------------------------------------------------------------
-- R: who can read and write sessions
-- ---------------------------------------------------------------------------------------------
select tests.anon();
select throws_ok($$select count(*) from public.batch_sessions$$, '42501', null, 'R1: anon cannot read sessions');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.batch_sessions), 2, 'R2: the owner of A reads A''s sessions only');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.batch_sessions), 1, 'R3: a teacher reads only the sessions of their batch');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.batch_sessions), 0, 'R4: a teacher with no batch reads none');
select tests.login('cccccccc-0000-0000-0000-000000000001');
select is((select count(*)::int from public.batch_sessions), 0, 'R5: a stranger reads none');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.batch_sessions where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 0, 'R6: the owner of B reads none of A''s');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'TeacherMade', '{1}')$$, '42501', null, 'R7: a teacher cannot create a session');
select is(tests.run_count($$update public.batch_sessions set name = 'Hacked'$$), 0, 'R7a: a teacher cannot change a session');
select throws_ok($$delete from public.batch_sessions$$, '42501', null, 'R7b: nobody can delete a session');

select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Sneaky', '{1}')$$, '42501', null, 'R8: the owner of B cannot create a session in class A');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('bbbbbbbb-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Mixed', '{1}')$$, '23503', null, 'R8a: ...nor with their class id on A''s batch');

-- ---------------------------------------------------------------------------------------------
-- V: validation
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Evening', '{1,2,3,4,5,6}', '17:00', '20:00')$$, 'V1: the owner adds an evening session');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Bad', '{1}', '20:00', '17:00')$$, '23514', null, 'V2: end before start refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Bad', '{1}', '20:00', '20:00')$$, '23514', null, 'V2a: zero length refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Bad', '{1}', '20:00')$$, '23514', null, 'V3: a start without an end refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Bad', '{}')$$, '23514', null, 'V4: no weekdays refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Bad', '{0}')$$, '23514', null, 'V4a: weekday 0 refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Bad', '{8}')$$, '23514', null, 'V4b: weekday 8 refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', '', '{1}')$$, '23514', null, 'V5: empty name refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', repeat('a', 41), '{1}')$$, '23514', null, 'V5a: 41 characters refused');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'main', '{1}')$$, '23505', null, 'V6: a name already used in the batch is refused, ignoring case');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Weekend', '{7,6,6,7}')$$, 'V7: weekdays given unsorted with duplicates are accepted');
select is((select weekdays from public.batch_sessions where name = 'Weekend'), '{6,7}'::smallint[], 'V7a: ...and stored sorted without duplicates');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'Evening', '{1}')$$, 'V8: the same name is fine in ANOTHER batch');
select throws_ok($$update public.batch_sessions set name = 'Main' where name = 'Evening' and batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'$$, '23505', null, 'V9: renaming onto a name used in the same batch is refused');
select is(tests.run_count($$update public.batch_sessions set archived_at = now() where name = 'Evening' and batch_id = 'aaaaaaaa-2222-0000-0000-000000000002'$$), 1, 'V10: (housekeeping) the A2 Evening session is archived to keep room for the overlap tests');

-- ---------------------------------------------------------------------------------------------
-- O: overlaps, at most 4 active, keep one
-- ---------------------------------------------------------------------------------------------
-- batch A1 now: Main, Evening (17-20, Mon-Sat)
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'SunEve', '{7}', '17:00', '20:00')$$,
  'O1: the same hours on a DIFFERENT weekday do not overlap');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Morning', '{1,2,3,4,5,6}', '07:00', '09:00')$$,
  'O2: a morning session does not overlap the evening');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Fifth', '{1}')$$, '54000', null, 'O3: a 5th active session in one batch is refused');
select is(tests.run_count($$update public.batch_sessions set archived_at = now() where name = 'SunEve'$$), 1, 'O3a: archiving frees a place');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Fifth', '{1}')$$, 'O3b: ...so a new one fits');
select throws_ok($$update public.batch_sessions set archived_at = null where name = 'SunEve'$$, '54000', null, 'O3c: un-archiving into a full batch is refused');

-- batch A2 now: Main, Evening(no times), Weekend
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'E1', '{1,2}', '17:00', '20:00')$$, 'O4: a timed session is added to A2');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'E3', '{2,3}', '19:59', '21:00')$$, '23P01', null, 'O5: one minute of overlap on a shared weekday is refused');
select lives_ok($$update public.batch_sessions set start_time = '20:00', end_time = '21:00', weekdays = '{1}' where name = 'E1'$$, 'O5a: moving a session to start exactly when another ends is fine');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'E2', '{1,2}', '17:00', '19:00')$$, 'O5b: a second timed session fits before it');
select lives_ok($$update public.batch_sessions set end_time = '20:00' where name = 'E2'$$, 'O5b2: two sessions that only TOUCH (one ends at 20:00, the next starts at 20:00) are allowed');
select throws_ok($$update public.batch_sessions set start_time = '18:00' where name = 'E1'$$, '23P01', null, 'O5c: editing a session so it overlaps another is refused too');

select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$update public.batch_sessions set archived_at = now() where batch_id = 'bbbbbbbb-2222-0000-0000-000000000001'$$, '55006', null, 'O6: the last active session of a batch cannot be archived');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-2222-0000-0000-000000000001', 'Second', '{1}')$$, 'O6a: after adding another');
select is(tests.run_count($$update public.batch_sessions set archived_at = now() where name = 'Main' and batch_id = 'bbbbbbbb-2222-0000-0000-000000000001'$$), 1, 'O6b: Main can be archived');

-- ---------------------------------------------------------------------------------------------
-- M: marking attendance per session
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu One',   'P1', '9100000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'v1');
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Two',   'P2', '9100000002', 'aaaaaaaa-2222-0000-0000-000000000001', 'v1');
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Three', 'P3', '9100000003', 'aaaaaaaa-2222-0000-0000-000000000002', 'v1');
select set_config('tests.e1', (select id::text from public.enrollments where display_name = 'Stu One'),   true);
select set_config('tests.e2', (select id::text from public.enrollments where display_name = 'Stu Two'),   true);
select set_config('tests.e3', (select id::text from public.enrollments where display_name = 'Stu Three'), true);
select set_config('tests.main', (select id::text from public.batch_sessions where name = 'Main'    and batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), true);
select set_config('tests.eve',  (select id::text from public.batch_sessions where name = 'Evening' and batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), true);
select set_config('tests.a2',   (select id::text from public.batch_sessions where name = 'Main'    and batch_id = 'aaaaaaaa-2222-0000-0000-000000000002'), true);
select set_config('tests.sun',  (select id::text from public.batch_sessions where name = 'SunEve'), true);

select is((public.mark_session_attendance(current_setting('tests.main')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'present'))) ->> 'changed'), '1', 'M1: present in the main session');
select is((public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'absent'))) ->> 'changed'), '1', 'M2: absent in the evening session, the same day');
select is((select count(*)::int from public.attendance where enrollment_id = current_setting('tests.e1')::uuid), 2, 'M3: two separate records for the same student and day');
select is((select count(distinct status)::int from public.attendance where enrollment_id = current_setting('tests.e1')::uuid), 2, 'M3a: with different statuses');
select is((public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'absent'))) ->> 'changed'), '0', 'M4: saving the same thing again changes nothing');
select is((public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'late'))) ->> 'changed'), '1', 'M4a: changing it updates the one record');
select is((select count(*)::int from public.attendance where enrollment_id = current_setting('tests.e1')::uuid), 2, 'M4b: still two records');

select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e3'), 'status', 'present')))$$, '22023', null, 'M5: a student of ANOTHER batch is refused');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date + 1,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'present')))$$, '22023', null, 'M6: a future date is refused');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'sick')))$$, '22023', null, 'M7: an unknown status is refused');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date, '[]'::jsonb)$$, '22023', null, 'M7a: an empty list is refused');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.sun')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'present')))$$, '22023', null, 'M8: an ARCHIVED session cannot be marked');
select lives_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date - 30,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'present')))$$, 'M9: the owner can edit an old date');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e2'), 'status', 'present'))) ->> 'changed'), '1', 'M10: a teacher marks a session of their own batch');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date - 30,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e2'), 'status', 'present')))$$, '42501', null, 'M11: ...but not a date older than the edit window');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.a2')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e3'), 'status', 'present')))$$, '42501', null, 'M12: ...and not a session of a batch they do not teach');
select is((select count(*)::int from public.attendance), 4, 'M13: a teacher reads the attendance of their own batch (all sessions, all dates)');

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e2'), 'status', 'present')))$$, '42501', null, 'M14: a teacher with no batch cannot mark');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$select public.mark_session_attendance(current_setting('tests.eve')::uuid, (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e2'), 'status', 'present')))$$, '42501', null, 'M15: another class''s owner cannot mark');
select is((select count(*)::int from public.attendance), 0, 'M15a: ...and reads no attendance of class A');
select throws_ok($$select public.mark_session_attendance(null, (now() at time zone 'Asia/Kolkata')::date, '[]'::jsonb)$$, '42501', null, 'M16: a missing session is refused');
select tests.anon();
select throws_ok($$select public.mark_session_attendance(gen_random_uuid(), current_date, '[]'::jsonb)$$, '42501', null, 'M17: anon cannot call it');

reset role;
select ok((select count(*) from public.audit_log where action = 'attendance.set' and changes ->> 'session' = current_setting('tests.eve')) >= 2, 'M18: the audit log records WHICH session');
select throws_ok($$insert into public.attendance (class_id, batch_id, session_id, enrollment_id, on_date, status, marked_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', current_setting('tests.eve')::uuid,
          current_setting('tests.e1')::uuid, (now() at time zone 'Asia/Kolkata')::date, 'present', 'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  '23505', null, 'M19: the database allows one record per student, session and day');
select throws_ok($$insert into public.attendance (class_id, batch_id, session_id, enrollment_id, on_date, status, marked_by)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', current_setting('tests.eve')::uuid,
          current_setting('tests.e3')::uuid, (now() at time zone 'Asia/Kolkata')::date, 'present', 'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  '23503', null, 'M20: an attendance row cannot point at a session of a different batch');

-- ---------------------------------------------------------------------------------------------
-- Meta
-- ---------------------------------------------------------------------------------------------
select is(to_regprocedure('public.mark_attendance(uuid,date,jsonb)'), null, 'Z1: the old mark_attendance is gone');
select ok(not has_function_privilege('anon', 'public.mark_session_attendance(uuid,date,jsonb)', 'execute'), 'Z2: anon cannot execute the new function');
select ok(has_function_privilege('authenticated', 'public.mark_session_attendance(uuid,date,jsonb)', 'execute'), 'Z3: signed-in users can');
select ok(not has_table_privilege('anon', 'public.batch_sessions', 'select'), 'Z4: anon has no privilege on sessions');
select ok(not has_table_privilege('authenticated', 'public.batch_sessions', 'delete'), 'Z5: nobody can delete sessions');
select is((select is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'attendance' and column_name = 'session_id'), 'NO', 'Z6: every attendance row has a session');

select * from finish();
rollback;
