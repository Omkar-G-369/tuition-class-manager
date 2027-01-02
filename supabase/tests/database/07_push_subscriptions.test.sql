-- ClassPro tests for migration 8: push notification devices.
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
-- a valid-looking device: endpoint + keys (87 and 22 base64url characters, like real browsers send)
create function tests.ep(n int) returns text language sql as $$ select 'https://push.example.test/send/device-' || n || '-abcdefghij' $$;
create function tests.k() returns text language sql as $$ select repeat('A', 87) $$;
create function tests.a() returns text language sql as $$ select repeat('B', 22) $$;
grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant execute on all functions in schema extensions to anon, authenticated;

-- O = owner of A. T = teacher of A. T2 = a second teacher of A. X = owner of B. S = stranger.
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

-- ---------------------------------------------------------------------------------------------
-- S: saving a device
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select public.save_push_subscription(tests.ep(1), tests.k(), tests.a())$$, 'S1: a teacher saves a device');
select is((select count(*)::int from public.push_subscriptions), 1, 'S1a: and sees one device');
select throws_ok($$select public.save_push_subscription('http://push.example.test/send/device-xyz-abcdefghij', tests.k(), tests.a())$$, '23514', null, 'S2: a plain http endpoint is refused');
select throws_ok($$select public.save_push_subscription('https://x', tests.k(), tests.a())$$, '23514', null, 'S2a: a too-short endpoint is refused');
select throws_ok($$select public.save_push_subscription('https://push.example.test/a b/device-abcdefghij', tests.k(), tests.a())$$, '23514', null, 'S2b: an endpoint with a space is refused');
select throws_ok($$select public.save_push_subscription(tests.ep(2), 'short', tests.a())$$, '23514', null, 'S3: a bad p256dh key is refused');
select throws_ok($$select public.save_push_subscription(tests.ep(2), repeat('!', 87), tests.a())$$, '23514', null, 'S3a: a key with bad characters is refused');
select throws_ok($$select public.save_push_subscription(tests.ep(2), tests.k(), 'x')$$, '23514', null, 'S4: a bad auth secret is refused');
select throws_ok($$select public.save_push_subscription(null, tests.k(), tests.a())$$, '23502', null, 'S5: a null endpoint is refused');
select lives_ok($$select public.save_push_subscription(tests.ep(1), repeat('C', 87), tests.a())$$, 'S6: saving the same device again works');
select is((select count(*)::int from public.push_subscriptions), 1, 'S6a: ...and it is still one device (no duplicate)');
reset role;
select is((select p256dh from public.push_subscriptions where endpoint = tests.ep(1)), repeat('C', 87), 'S6b: ...with the newest key');

-- shared phone: another person signs in and turns notifications on for the SAME device
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select lives_ok($$select public.save_push_subscription(tests.ep(1), tests.k(), tests.a())$$, 'S7: another account saves the same device');
select is((select count(*)::int from public.push_subscriptions), 1, 'S7a: the device now belongs to the new account');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_subscriptions), 0, 'S7b: the previous account no longer has it (it stops getting notifications)');

-- at most 10 devices per person
select tests.login('cccccccc-0000-0000-0000-000000000001');
select public.save_push_subscription(tests.ep(100 + g), tests.k(), tests.a()) from generate_series(1, 12) g;
select is((select count(*)::int from public.push_subscriptions), 10, 'S8: at most 10 devices are kept per person');
reset role;
select ok(exists (select 1 from public.push_subscriptions where endpoint = tests.ep(112)), 'S8a: the newest device is kept');
select ok(not exists (select 1 from public.push_subscriptions where endpoint = tests.ep(101)), 'S8b: the oldest is dropped');

select tests.anon();
select throws_ok($$select public.save_push_subscription(tests.ep(7), tests.k(), tests.a())$$, '42501', null, 'S9: anon cannot save');

-- ---------------------------------------------------------------------------------------------
-- R: removing a device
-- ---------------------------------------------------------------------------------------------
select tests.login('cccccccc-0000-0000-0000-000000000001');
select is(public.remove_push_subscription(tests.ep(112)), 1, 'R1: a person removes their own device');
select is(public.remove_push_subscription(tests.ep(1)), 0, 'R2: removing a device that belongs to someone else removes nothing');
reset role;
select ok(exists (select 1 from public.push_subscriptions where endpoint = tests.ep(1)), 'R2a: ...and it is still there');
select tests.anon();
select throws_ok($$select public.remove_push_subscription(tests.ep(1))$$, '42501', null, 'R3: anon cannot remove');

-- ---------------------------------------------------------------------------------------------
-- V: direct table access
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.push_subscriptions), 1, 'V1: a person sees only their own devices (others exist)');
select throws_ok($$select endpoint from public.push_subscriptions$$, '42501', null, 'V2: the endpoint column cannot be read');
select throws_ok($$select p256dh from public.push_subscriptions$$, '42501', null, 'V2a: ...nor the key');
select throws_ok($$select auth_secret from public.push_subscriptions$$, '42501', null, 'V2b: ...nor the auth secret');
select throws_ok($$select * from public.push_subscriptions$$, '42501', null, 'V2c: select * is refused');
select throws_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_secret) values (auth.uid(), 'https://push.example.test/send/direct-insert', 'x', 'y')$$, '42501', null, 'V3: no direct insert');
select throws_ok($$update public.push_subscriptions set user_id = user_id$$, '42501', null, 'V3a: no direct update');
select throws_ok($$delete from public.push_subscriptions$$, '42501', null, 'V3b: no direct delete');
select tests.anon();
select throws_ok($$select id from public.push_subscriptions$$, '42501', null, 'V4: anon cannot read the table');

-- ---------------------------------------------------------------------------------------------
-- T: finding recipients. Devices: O has 2, T has 1, X has 1.
-- ---------------------------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select public.save_push_subscription(tests.ep(201), tests.k(), tests.a());
select public.save_push_subscription(tests.ep(202), tests.k(), tests.a());
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select public.save_push_subscription(tests.ep(203), tests.k(), tests.a());
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select public.save_push_subscription(tests.ep(204), tests.k(), tests.a());

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 2, 'T1: a teacher gets the 2 devices of their class owner');
select ok((select bool_and(endpoint in (tests.ep(201), tests.ep(202))) from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 'T1a: and only the owner''s devices');
select throws_ok($$select * from public.push_targets_owners('bbbbbbbb-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'T2: a teacher cannot ask for another class''s owners');

select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')), 0, 'T3: the owner does not get their own devices');
select tests.login('cccccccc-0000-0000-0000-000000000001');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'T4: a stranger is refused');
select tests.anon();
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'T5: anon is refused');

-- push_targets_user
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 1, 'U1: the owner gets one teacher''s device');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'assigned_to_you')), 0, 'U2: a person who is not a member gives nothing (even if they have devices)');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-00000000000b', 'assigned_to_you')), 0, 'U3: the owner of another class gives nothing');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'assigned_to_you')$$, '42501', null, 'U4: a teacher cannot list another teacher''s devices');
select tests.login('bbbbbbbb-0000-0000-0000-00000000000b');
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')$$, '42501', null, 'U5: the owner of another class is refused');
select is((select count(*)::int from public.push_targets_user('bbbbbbbb-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 0, 'U6: naming their own class with A''s teacher gives nothing');
select tests.anon();
select throws_ok($$select * from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')$$, '42501', null, 'U7: anon is refused');

-- a removed teacher: no longer reachable, and no longer able to read owner devices
select tests.login('aaaaaaaa-0000-0000-0000-00000000000a');
select public.remove_teacher('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.push_targets_user('aaaaaaaa-1111-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'assigned_to_you')), 0, 'U8: a removed teacher can no longer be notified');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select * from public.push_targets_owners('aaaaaaaa-1111-0000-0000-000000000001', 'attendance_saved')$$, '42501', null, 'U9: a removed teacher can no longer find the owner''s devices');

-- ---------------------------------------------------------------------------------------------
-- M: privileges
-- ---------------------------------------------------------------------------------------------
reset role;
select ok(not has_table_privilege('anon', 'public.push_subscriptions', 'select'), 'M1: anon has no table access');
select ok(not has_column_privilege('authenticated', 'public.push_subscriptions', 'endpoint', 'select'), 'M2: signed-in users cannot select endpoint');
select ok(not has_column_privilege('authenticated', 'public.push_subscriptions', 'auth_secret', 'select'), 'M3: ...nor auth_secret');
select ok(has_column_privilege('authenticated', 'public.push_subscriptions', 'created_at', 'select'), 'M4: ...but can select created_at');
select ok(not has_table_privilege('authenticated', 'public.push_subscriptions', 'insert'), 'M5: no direct insert');
select ok(not has_function_privilege('anon', 'public.push_targets_owners(uuid,text)', 'execute'), 'M6: anon cannot run push_targets_owners');
select ok(not has_function_privilege('anon', 'public.push_targets_user(uuid,uuid,text)', 'execute'), 'M7: anon cannot run push_targets_user');
select ok(not has_function_privilege('anon', 'public.save_push_subscription(text,text,text)', 'execute'), 'M8: anon cannot run save');

select * from finish();
rollback;
