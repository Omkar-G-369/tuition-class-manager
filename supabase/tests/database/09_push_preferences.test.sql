-- ClassPro tests for migration 10: push preferences and per-event recipients.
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
create function tests.ep(n int) returns text language sql as $$ select 'https://push.example.test/send/device-' || n || '-abcdefghij' $$;
create function tests.k() returns text language sql as $$ select repeat('A', 87) $$;
create function tests.a() returns text language sql as $$ select repeat('B', 22) $$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

-- O1 and O2 owners of A, T teacher of A, X owner of B, S stranger
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'owner1.a@example.test',  now()),
  ('aaaaaaaa-0000-0000-0000-00000000000b', 'owner2.a@example.test',  now()),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'teacher.a1@example.test', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'owner.b@example.test',   now()),
  ('cccccccc-0000-0000-0000-000000000001', 'stranger@example.test',  now());
insert into public.classes (id, name, created_by) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Class A', 'aaaaaaaa-0000-0000-0000-00000000000a'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'Class B', 'bbbbbbbb-0000-0000-0000-00000000000b');
insert into public.members (class_id, user_id, role) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'owner'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000b', 'owner'),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'teacher'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-00000000000b', 'owner');
insert into public.class_settings (class_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001'), ('bbbbbbbb-1111-0000-0000-000000000001');

-- every person has one device
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a'); select public.save_push_subscription(tests.ep(1), tests.k(), tests.a());
select tests.login('aaaaaaaa-0000-0000-0000-00000000000b'); select public.save_push_subscription(tests.ep(2), tests.k(), tests.a());
select tests.login('aaaaaaaa-0000-0000-0000-000000000001'); select public.save_push_subscription(tests.ep(3), tests.k(), tests.a());

-- ---------------------------------------------------------------------------------------------
-- D: defaults (nobody chose anything)
-- ---------------------------------------------------------------------------------------------
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 2, 'D1: no choice made = both owners get "attendance_saved"');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'teacher_joined')), 2, 'D2: ...and "teacher_joined"');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 1, 'D3: the teacher gets "assigned_to_you" by default');
select is((select count(*)::int from public.push_preferences), 0, 'D4: no preference row exists yet');

-- ---------------------------------------------------------------------------------------------
-- P: choosing
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000b');
select lives_ok($$select public.set_push_preferences(false, true, true)$$, 'P1: owner 2 switches off "attendance_saved"');
select is((select count(*)::int from public.push_preferences), 1, 'P1a: one row, their own');
select is((select attendance_saved from public.push_preferences), false, 'P1b: with the chosen value');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 1, 'P2: the teacher now reaches only owner 1 for "attendance_saved"');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'teacher_joined')), 2, 'P2a: "teacher_joined" still reaches both (a different choice)');
select ok((select endpoint from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')) = tests.ep(1), 'P2b: and it is owner 1''s device');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000b');
select lives_ok($$select public.set_push_preferences(true, false, true)$$, 'P3: owner 2 changes the choice again (the row is updated, not duplicated)');
select is((select count(*)::int from public.push_preferences), 1, 'P3a: still one row');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 2, 'P3b: "attendance_saved" is back on for owner 2');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'teacher_joined')), 1, 'P3c: "teacher_joined" is now off for owner 2');

-- the teacher switches off assignments
select lives_ok($$select public.set_push_preferences(true, true, false)$$, 'P4: the teacher switches off "assigned_to_you"');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 0, 'P4a: the owner no longer reaches the teacher for it');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 1, 'P4b: a choice belongs to one person (owner 1 still sees owner 2''s device, not their own)');

-- a removed OWNER is no longer a recipient
reset role;
update public.members set removed_at = now() where user_id = 'aaaaaaaa-0000-0000-0000-00000000000b';
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 1, 'E1: a removed owner is not reached (only owner 1 is left)');
reset role;
update public.members set removed_at = null where user_id = 'aaaaaaaa-0000-0000-0000-00000000000b';
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');

-- ---------------------------------------------------------------------------------------------
-- V: validation
-- ---------------------------------------------------------------------------------------------
select throws_ok($$select public.set_push_preferences(null, true, true)$$, '22023', null, 'V1: a null choice is refused');
select throws_ok($$select public.set_push_preferences(true, null, true)$$, '22023', null, 'V1a: ...in any position');
select throws_ok($$select public.set_push_preferences(true, true, null)$$, '22023', null, 'V1b: ...also the third');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'assigned_to_you')$$, '22023', null, 'V2: an owners-event name that belongs to another function is refused');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'anything')$$, '22023', null, 'V2a: an unknown event is refused');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', null)$$, '22023', null, 'V2b: a null event is refused');
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'attendance_saved')$$, '22023', null, 'V3: the user function takes only "assigned_to_you"');
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', null)$$, '22023', null, 'V3a: null event refused');

-- ---------------------------------------------------------------------------------------------
-- A: who may call what (unchanged rules from migration 8)
-- ---------------------------------------------------------------------------------------------
select tests.login('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'A1: a stranger is refused');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'nonsense')$$, '42501', null, 'A1a: ...even with a bad event (no information about events)');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')$$, '42501', null, 'A2: the owner of another class is refused');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'assigned_to_you')$$, '42501', null, 'A3: a teacher cannot look up anyone with it');
select tests.anon();
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'A4: anon is refused');
select throws_ok($$select public.set_push_preferences(true, true, true)$$, '42501', null, 'A5: anon cannot set preferences');
select throws_ok($$select * from public.push_preferences$$, '42501', null, 'A6: anon cannot read them');

-- ---------------------------------------------------------------------------------------------
-- R: reading and writing the table directly
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.push_preferences), 0, 'R1: owner 1 sees no row (others have rows, they are invisible)');
select throws_ok($$insert into public.push_preferences (user_id) values (auth.uid())$$, '42501', null, 'R2: no direct insert');
select throws_ok($$update public.push_preferences set attendance_saved = true$$, '42501', null, 'R2a: no direct update');
select throws_ok($$delete from public.push_preferences$$, '42501', null, 'R2b: no direct delete');
select lives_ok($$select public.set_push_preferences(false, false, false)$$, 'R3: a person can switch everything off');
select is((select (attendance_saved or teacher_joined or assigned_to_you) from public.push_preferences), false, 'R3a: and it is stored');

-- a removed teacher can no longer be reached (first make sure their own choice is ON, so only the removal can explain it)
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select public.set_push_preferences(true, true, true);
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 1, 'R4 setup: with the choice ON the teacher is reachable');
select public.remove_teacher('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 0, 'R4: a removed teacher is not reachable');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'R4a: ...and cannot look up owners');

-- ---------------------------------------------------------------------------------------------
-- M: privileges and the old functions are gone
-- ---------------------------------------------------------------------------------------------
reset role;
select ok(to_regprocedure('public.push_targets_owners(uuid)') is null, 'M1: the old one-argument owner function is gone (it would ignore choices)');
select ok(to_regprocedure('public.push_targets_user(uuid,uuid)') is null, 'M2: the old two-argument user function is gone');
select ok(not has_function_privilege('anon', 'public.push_targets_owners(uuid,text)', 'execute'), 'M3: anon cannot run the owners function');
select ok(not has_function_privilege('anon', 'public.push_targets_user(uuid,uuid,text)', 'execute'), 'M4: ...nor the user function');
select ok(not has_function_privilege('anon', 'public.set_push_preferences(boolean,boolean,boolean)', 'execute'), 'M5: ...nor set preferences');
select ok(has_function_privilege('authenticated', 'public.set_push_preferences(boolean,boolean,boolean)', 'execute'), 'M6: signed-in users can set preferences');
select ok(not has_table_privilege('authenticated', 'public.push_preferences', 'insert'), 'M7: no direct insert privilege');
select ok(not has_table_privilege('anon', 'public.push_preferences', 'select'), 'M8: anon has no access to the table');

select * from finish();
rollback;
