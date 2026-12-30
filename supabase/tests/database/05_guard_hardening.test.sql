-- ClassPro tests for migration 6: the session and group guards give strangers no information.
-- (The "two requests at once" fix cannot be tested inside one transaction; it was checked with two live
-- connections, see the note in the migration.)
begin;
select no_plan();

create schema tests;
create function tests.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tests.run_count(q text) returns int language plpgsql as $$
declare n int;
begin execute q; get diagnostics n = row_count; return n; end $$;
grant usage on schema tests to authenticated;
grant execute on all functions in schema tests to authenticated;
grant usage on schema extensions to authenticated;
grant execute on all functions in schema extensions to authenticated;

-- O = owner of A, T = teacher of A (assigned), S = stranger. Class A has a timed session and 10 groups.
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'owner.a@example.test',   now()),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'teacher.a1@example.test', now()),
  ('cccccccc-0000-0000-0000-000000000001', 'stranger@example.test',   now());
insert into public.classes (id, name, created_by) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Class A', 'aaaaaaaa-0000-0000-0000-00000000000a');
insert into public.members (class_id, user_id, role) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'owner'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'teacher');
insert into public.class_settings (class_id) values ('aaaaaaaa-1111-0000-0000-000000000001');
insert into public.batches (id, class_id, name) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'A1');
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Taken', '{1}', '10:00', '11:00'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Two',   '{2}', '10:00', '11:00'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Three', '{3}', '10:00', '11:00');  -- with Main = 4 (full)
insert into public.student_groups (class_id, name) select 'aaaaaaaa-1111-0000-0000-000000000001', 'G' || g from generate_series(1, 10) g;

-- the stranger gets the SAME answer whether the probe would overlap, would exceed the limit, or is perfectly fine
select tests.login('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Probe', '{1}', '10:30', '11:30')$$,
  '42501', null, 'H1: a stranger probing a TAKEN time gets "forbidden"');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Probe', '{5}', '10:30', '11:30')$$,
  '42501', null, 'H2: ...and a FREE time (the batch is full, too: same answer)');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Probe')$$,
  '42501', null, 'H3: a stranger gets "forbidden" for a class with 10 groups');
select is(tests.run_count($$update public.batch_sessions set archived_at = now() where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'$$), 0,
  'H4: a stranger''s update changes no rows (row security hides them)');
select is(tests.run_count($$update public.student_groups set archived_at = now() where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'$$), 0,
  'H5: ...also for groups');

-- a teacher of the class is not an owner: the same refusal
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Probe', '{1}', '10:30', '11:30')$$,
  '42501', null, 'H6: a teacher probing gets "forbidden", not an overlap error');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Probe')$$,
  '42501', null, 'H7: ...also for groups');

-- the real owner still gets the useful, specific errors
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Probe', '{5}', '10:30', '11:30')$$,
  '54000', null, 'H8: the owner still hears "too many sessions"');
select is(tests.run_count($$update public.batch_sessions set archived_at = now() where name = 'Three'$$), 1, 'H8a: the owner archives one');
select throws_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Probe', '{1}', '10:30', '11:30')$$,
  '23P01', null, 'H9: ...and "sessions overlap"');
select lives_ok($$insert into public.batch_sessions (class_id, batch_id, name, weekdays, start_time, end_time)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'Fine', '{5}', '10:30', '11:30')$$, 'H10: a valid session is accepted');
select throws_ok($$insert into public.student_groups (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'Eleventh')$$,
  '54000', null, 'H11: the owner still hears "too many groups"');
-- creating a batch (which makes its Main session through a trigger) still works for the owner
select lives_ok($$insert into public.batches (class_id, name) values ('aaaaaaaa-1111-0000-0000-000000000001', 'New batch')$$, 'H12: an owner can still create a batch (its Main session is made)');
select is((select count(*)::int from public.batch_sessions s join public.batches b on b.id = s.batch_id where b.name = 'New batch'), 1, 'H12a: ...with exactly one session');

select * from finish();
rollback;
