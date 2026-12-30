-- ClassPro tests for migration 3: staff profiles, cancelling invitations, and an owner who also teaches.
-- Run with: supabase test db      (everything is rolled back at the end)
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

-- ---------------------------------------------------------------------------------------------
-- Fixtures (as the table owner, so RLS does not apply)
-- O  = owner of class A          T1, T2 = teachers of class A      T3 = REMOVED teacher of class A
-- X  = owner of class B (and a teacher in class A)                 S = a stranger with no class
-- U  = signed in but email NOT verified
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'Owner.A@Example.test',   now()),   -- mixed case on purpose
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Teacher.A1@Example.test', now()),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'teacher.a2@example.test', now()),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'teacher.a3@example.test', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'owner.b@example.test',    now()),
  ('cccccccc-0000-0000-0000-000000000001', 'stranger@example.test',   now()),
  ('cccccccc-0000-0000-0000-000000000002', 'unverified@example.test', null),
  ('cccccccc-0000-0000-0000-000000000003', 'new.teacher@example.test', now());

insert into public.classes (id, name, created_by) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'Class A', 'aaaaaaaa-0000-0000-0000-00000000000a'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'Class B', 'bbbbbbbb-0000-0000-0000-00000000000b');
insert into public.members (class_id, user_id, role, removed_at) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'owner',   null),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'teacher', null),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'teacher', null),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 'teacher', now()),
  ('aaaaaaaa-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-00000000000b', 'teacher', null),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-00000000000b', 'owner',   null);
insert into public.class_settings (class_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001'), ('bbbbbbbb-1111-0000-0000-000000000001');
insert into public.batches (id, class_id, name) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-1111-0000-0000-000000000001', 'A1'),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-1111-0000-0000-000000000001', 'A2');
insert into public.batch_assignments (class_id, batch_id, user_id) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------------------------
-- P: profiles
-- ---------------------------------------------------------------------------------------------
select tests.anon();
select throws_ok($$select count(*) from public.profiles$$, '42501', null, 'P1: anon cannot read profiles');
select throws_ok($$select public.set_my_profile('Anon')$$, '42501', null, 'P2: anon cannot call set_my_profile');

select tests.login('cccccccc-0000-0000-0000-000000000002');
select throws_ok($$select public.set_my_profile('Unverified Person')$$, '28000', null, 'P3: an unverified email cannot create a profile');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select public.set_my_profile('  Meena Kulkarni  ', ' 98765 43210 ')$$, 'P4: a teacher saves a profile');
select is((select display_name from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Meena Kulkarni', 'P4a: the name is trimmed');
select is((select phone from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), '98765 43210', 'P4b: the phone is trimmed');
select is((select email from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'teacher.a1@example.test',
          'P4c: the email comes from the verified sign-in account, lower-cased');
select lives_ok($$select public.set_my_profile('Meena K', null)$$, 'P5: saving again updates');
select is((select count(*)::int from public.profiles), 1, 'P5a: still exactly one row for that person');
select is((select phone from public.profiles), null, 'P5b: leaving the phone empty clears it');

select throws_ok($$select public.set_my_profile('')$$,                  '22023', null, 'P6a: empty name refused');
select throws_ok($$select public.set_my_profile('   ')$$,               '22023', null, 'P6b: blank name refused');
select throws_ok($$select public.set_my_profile(null)$$,                '22023', null, 'P6c: null name refused');
select throws_ok($$select public.set_my_profile(repeat('a', 81))$$,     '22023', null, 'P6d: 81-character name refused');
select lives_ok($$select public.set_my_profile(repeat('a', 80))$$,      'P6e: 80-character name accepted');
select throws_ok($$select public.set_my_profile('Bad' || chr(7) || 'Name')$$, '22023', null, 'P6f: control character in name refused');
select throws_ok($$select public.set_my_profile('Meena', 'abc')$$,      '22023', null, 'P6g: letters in phone refused');
select throws_ok($$select public.set_my_profile('Meena', '12345')$$,    '22023', null, 'P6h: too-short phone refused');
select lives_ok($$select public.set_my_profile('Meena Kulkarni', '+91 98765-43210')$$, 'P6i: a normal phone is accepted');

select throws_ok($$insert into public.profiles (user_id, display_name, email) values (auth.uid(), 'Direct', 'x@example.test')$$, '42501', null, 'P7a: no direct insert');
select throws_ok($$update public.profiles set display_name = 'Direct'$$, '42501', null, 'P7b: no direct update');
select throws_ok($$delete from public.profiles$$,                        '42501', null, 'P7c: no direct delete');

-- profiles for the others (each person writes their own)
select tests.login('aaaaaaaa-0000-0000-0000-000000000002'); select public.set_my_profile('Second Teacher', '9000000002');
select tests.login('aaaaaaaa-0000-0000-0000-000000000003'); select public.set_my_profile('Removed Teacher', '9000000003');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a'); select public.set_my_profile('Owner Person', '9000000001');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b'); select public.set_my_profile('Other Owner', '9000000009');
select tests.login('cccccccc-0000-0000-0000-000000000001'); select public.set_my_profile('Stranger', null);

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.profiles), 1, 'P8: a teacher sees only their own profile (not the owner, not other teachers)');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.profiles where user_id in
  ('aaaaaaaa-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002')), 2, 'P9: the owner sees the active teachers');
select is((select count(*)::int from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-000000000003'), 0, 'P9a: not a removed teacher');
select is((select count(*)::int from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1, 'P9b: the owner sees their own');
select is((select phone from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'), '9000000002', 'P9c: the owner can read a teacher phone');
select is((select count(*)::int from public.profiles where user_id = 'cccccccc-0000-0000-0000-000000000001'), 0, 'P9d: not a stranger');
select is((select count(*)::int from public.profiles where user_id = 'bbbbbbbb-0000-0000-0000-00000000000b'), 1,
          'P9e: the owner of A sees X, because X is an ACTIVE MEMBER (teacher) of class A');

select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.profiles where user_id::text like 'aaaaaaaa-%'), 0,
          'P10: X owns class B only. X is just a teacher in A, so sees none of A''s staff');

select tests.login('cccccccc-0000-0000-0000-000000000001');
select is((select count(*)::int from public.profiles), 1, 'P11: a stranger sees only themselves');

-- the email follows the account, never the caller
reset role;
update auth.users set email = 'Renamed.Teacher@Example.test' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select public.set_my_profile('Meena Kulkarni', null);
select is((select email from public.profiles), 'renamed.teacher@example.test', 'P12: the email is re-read from the sign-in account');

-- ---------------------------------------------------------------------------------------------
-- I: cancelling invitations
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select set_config('tests.tok_new', (select public.create_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', 'new.teacher@example.test') ->> 'token'), true);
select set_config('tests.inv_new', (select id::text from public.teacher_invites where email = 'new.teacher@example.test'), true);

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.inv_new')::uuid)$$,
  '42501', null, 'I1: a teacher cannot cancel an invitation');

select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.inv_new')::uuid)$$,
  '42501', null, 'I2a: another class''s owner cannot cancel it by naming class A');
select throws_ok($$select public.revoke_teacher_invite('bbbbbbbb-1111-0000-0000-000000000001', current_setting('tests.inv_new')::uuid)$$,
  'P0002', null, 'I2b: ...nor by naming their own class with A''s invitation id');

select tests.anon();
select throws_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', gen_random_uuid())$$, '42501', null, 'I3: anon cannot call it');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', gen_random_uuid())$$, 'P0002', null, 'I4: an unknown invitation id gives "not found"');
select lives_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.inv_new')::uuid)$$, 'I5: the owner cancels an open invitation');
select ok((select revoked_at is not null from public.teacher_invites where id = current_setting('tests.inv_new')::uuid), 'I5a: it is marked cancelled');
select throws_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.inv_new')::uuid)$$, 'P0002', null, 'I6: cancelling twice gives "not found"');

select tests.login('cccccccc-0000-0000-0000-000000000003');
select throws_ok($$select public.claim_teacher_invite(current_setting('tests.tok_new'))$$, 'P0001', null, 'I7: a cancelled invitation can no longer be claimed');

reset role;
select is((select count(*)::int from public.audit_log where action = 'invite.revoke' and class_id = 'aaaaaaaa-1111-0000-0000-000000000001'), 1, 'I8: the cancel is in the audit log');

-- a used invitation cannot be cancelled
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select set_config('tests.tok_used', (select public.create_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', 'new.teacher@example.test') ->> 'token'), true);
select set_config('tests.inv_used', (select id::text from public.teacher_invites where email = 'new.teacher@example.test' and revoked_at is null), true);
select tests.login('cccccccc-0000-0000-0000-000000000003');
select lives_ok($$select public.claim_teacher_invite(current_setting('tests.tok_used'))$$, 'I9: the invited person claims a fresh invitation');
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select throws_ok($$select public.revoke_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', current_setting('tests.inv_used')::uuid)$$, 'P0002', null, 'I10: a used invitation cannot be cancelled');
select is((select count(*)::int from public.profiles where user_id = 'cccccccc-0000-0000-0000-000000000003'), 0, 'I11: joining does not invent a profile (the person must fill the form)');

-- ---------------------------------------------------------------------------------------------
-- W: an owner who also teaches
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select lives_ok($$insert into public.batch_assignments (class_id, batch_id, user_id)
  values ('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a')$$,
  'W1: an owner can be assigned to a batch they teach');
select is((select role from public.members where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'
           and user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'owner', 'W2: assigning does not change the role');

select set_config('tests.tok_self', (select public.create_teacher_invite('aaaaaaaa-1111-0000-0000-000000000001', 'owner.a@example.test') ->> 'token'), true);
select lives_ok($$select public.claim_teacher_invite(current_setting('tests.tok_self'))$$, 'W3: an owner claiming an invitation to their own class does no harm');
select is((select role from public.members where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'
           and user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'owner', 'W3a: ...and is NOT demoted to teacher');
select is((select count(*)::int from public.batch_assignments where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1, 'W3b: ...and keeps the batch');

-- students to mark
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu One', 'Parent One', '9100000001', 'aaaaaaaa-2222-0000-0000-000000000001', 'v1', false);
select public.create_class_student('aaaaaaaa-1111-0000-0000-000000000001', 'Stu Two', 'Parent Two', '9100000002', 'aaaaaaaa-2222-0000-0000-000000000002', 'v1', false);
select set_config('tests.e1', (select id::text from public.enrollments where display_name = 'Stu One'), true);
select set_config('tests.e2', (select id::text from public.enrollments where display_name = 'Stu Two'), true);

select lives_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000002'), (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e2'), 'status', 'present')))$$, 'W4: the owner marks the batch they teach');
select lives_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'absent')))$$, 'W4a: the owner also marks a batch they are NOT assigned to');

-- hand the class over: the old owner becomes a teacher and keeps ONLY what is assigned
select public.transfer_ownership('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
select is((select role from public.members where class_id = 'aaaaaaaa-1111-0000-0000-000000000001'
           and user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'teacher', 'W5: after the hand-over the old owner is a teacher');
select lives_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000002'), (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e2'), 'status', 'late')))$$, 'W5a: ...still marks the batch assigned to them');
select throws_ok($$select public.mark_session_attendance((select id from public.batch_sessions where batch_id = 'aaaaaaaa-2222-0000-0000-000000000001'), (now() at time zone 'Asia/Kolkata')::date,
  jsonb_build_array(jsonb_build_object('enrollment_id', current_setting('tests.e1'), 'status', 'present')))$$,
  '42501', null, 'W5b: ...but no longer the batch that was never assigned to them');
select is((select count(*)::int from public.profiles where user_id <> 'aaaaaaaa-0000-0000-0000-00000000000a'), 0,
          'W5c: ...and can no longer read other staff profiles');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select ok((select count(*)::int from public.profiles where user_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 1, 'W6: the new owner reads staff profiles');

-- ---------------------------------------------------------------------------------------------
-- Meta: the new objects obey the same rules as the old ones
-- ---------------------------------------------------------------------------------------------
reset role;
select ok(not has_table_privilege('anon', 'public.profiles', 'select'), 'M1: anon has no privilege on profiles');
select ok(not has_function_privilege('anon', 'public.set_my_profile(text, text)', 'execute'), 'M2: anon cannot execute set_my_profile');
select ok(not has_function_privilege('anon', 'public.revoke_teacher_invite(uuid, uuid)', 'execute'), 'M3: anon cannot execute revoke_teacher_invite');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'insert,update,delete'), 'M4: signed-in users have no write privilege on profiles');

select * from finish();
rollback;
