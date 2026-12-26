-- ClassPro v0.1, migration 1 of 2: foundation (classes, members, batches, students, enrollments, audit).
-- Rules: default deny, RLS on every table, authorization only from public.members,
-- clients never write sensitive tables directly, every function has a fixed search_path.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Postgres gives EXECUTE on new functions to PUBLIC by default, and Supabase adds grants for
-- API roles. Remove both, so nothing is callable unless a migration grants it on purpose.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public  revoke all on tables    from anon, authenticated;
alter default privileges for role postgres in schema public  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema private revoke execute on functions from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------
create table public.classes (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 120),
  academic_year text check (char_length(academic_year) <= 20),
  created_by    uuid not null,
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

-- user_id is deliberately not a foreign key to auth.users: removing an account must not
-- cascade into a class's records.
create table public.members (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id),
  user_id    uuid not null,
  role       text not null check (role in ('owner', 'teacher')),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (class_id, user_id)
);
create index members_user_idx on public.members (user_id);

create table public.class_settings (
  class_id                     uuid primary key references public.classes (id),
  teachers_can_view_fees       boolean not null default false,
  teacher_attendance_edit_days int not null default 7 check (teacher_attendance_edit_days between 0 and 60),
  default_language             text not null default 'mr' check (default_language in ('en', 'mr', 'hi'))
);

create table public.batches (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id),
  name        text not null check (char_length(name) between 1 and 120),
  subject     text check (char_length(subject) <= 120),
  standard    text check (char_length(standard) <= 60),
  timing      text check (char_length(timing) <= 120),
  created_at  timestamptz not null default now(),
  archived_at timestamptz,
  unique (class_id, id)
);

create table public.batch_assignments (
  class_id uuid not null,
  batch_id uuid not null,
  user_id  uuid not null,
  primary key (class_id, batch_id, user_id),
  foreign key (class_id, batch_id) references public.batches (class_id, id),
  foreign key (class_id, user_id)  references public.members (class_id, user_id)
);
create index batch_assignments_member_idx on public.batch_assignments (class_id, user_id);

-- Global student profile. Holds NO personal data: name and phone live only in enrollments.
create table public.students (
  id             uuid primary key default gen_random_uuid(),
  student_code   text not null unique,
  created_via    text not null check (created_via in ('class', 'parent')),
  parent_user_id uuid,
  created_at     timestamptz not null default now()
);

create table public.enrollments (
  id                   uuid primary key default gen_random_uuid(),
  class_id             uuid not null references public.classes (id),
  student_id           uuid not null references public.students (id),
  batch_id             uuid,
  display_name         text not null check (char_length(display_name) between 1 and 120),
  parent_name          text check (char_length(parent_name) <= 120),
  parent_phone         text check (parent_phone ~ '^[0-9+() -]{7,20}$'),
  name_norm            text,
  parent_phone_norm    text,
  status               text not null default 'active' check (status in ('active', 'inactive', 'revoked')),
  source               text not null check (source in ('class_added', 'parent_approved')),
  consent_by           uuid,
  consent_at           timestamptz,
  consent_text_version text check (char_length(consent_text_version) between 1 and 50),
  created_by           uuid not null,
  created_at           timestamptz not null default now(),
  deleted_at           timestamptz,
  unique (class_id, id),
  foreign key (class_id, batch_id) references public.batches (class_id, id),
  check (source <> 'class_added'
         or (consent_by is not null and consent_at is not null and consent_text_version is not null))
);
create unique index enrollments_one_per_class_idx on public.enrollments (class_id, student_id) where deleted_at is null;
create index enrollments_student_idx   on public.enrollments (student_id);
create index enrollments_batch_idx     on public.enrollments (class_id, batch_id) where deleted_at is null;
create index enrollments_status_idx    on public.enrollments (class_id, status);
create index enrollments_duplicate_idx on public.enrollments (class_id, parent_phone_norm, name_norm);

-- Reserved for the parent portal (Flow B). No columns beyond the basics, no grants, no policies,
-- no functions in v0.1. The request, HMAC and abuse-limit machinery is built with the parent portal.
create table public.enrollment_requests (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes (id),
  student_id   uuid references public.students (id),
  requested_by uuid not null,
  status       text not null default 'pending'
               check (status in ('pending', 'accepted', 'rejected', 'expired', 'cancelled', 'revoked')),
  expires_at   timestamptz not null,
  created_at   timestamptz not null default now()
);
create index enrollment_requests_class_idx   on public.enrollment_requests (class_id, created_at desc);
create index enrollment_requests_student_idx on public.enrollment_requests (student_id);

create table public.teacher_invites (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id),
  email      text not null check (email = lower(email) and char_length(email) between 5 and 254),
  token_hash bytea not null unique,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz,
  used_by    uuid,
  revoked_at timestamptz
);
create index teacher_invites_class_idx on public.teacher_invites (class_id, created_at desc);

-- Append-only audit log. class_id has no foreign key on purpose: rows outlive a deleted class.
-- It never stores child or parent personal data, only ids, statuses, amounts and field names.
create table public.audit_log (
  id         bigint generated always as identity primary key,
  class_id   uuid not null,
  actor_id   uuid,
  action     text not null,
  table_name text not null,
  row_id     uuid,
  changes    jsonb not null default '{}'::jsonb,
  at         timestamptz not null default now()
);
create index audit_log_class_idx on public.audit_log (class_id, at desc);
create index audit_log_row_idx   on public.audit_log (table_name, row_id);

-- ---------------------------------------------------------------------------------------------
-- Private helper functions (policies call these as the invoking user)
-- ---------------------------------------------------------------------------------------------
create function private.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m
                 where m.class_id = cid and m.user_id = (select auth.uid()) and m.removed_at is null);
$$;

create function private.is_owner(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m
                 where m.class_id = cid and m.user_id = (select auth.uid())
                   and m.role = 'owner' and m.removed_at is null);
$$;

-- NULL batch gives false, so students without a batch are visible to owners only.
create function private.teacher_has_batch(cid uuid, bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select bid is not null and exists (
    select 1 from public.members m
    join public.batch_assignments ba on ba.class_id = m.class_id and ba.user_id = m.user_id
    where m.class_id = cid and m.user_id = (select auth.uid())
      and m.role = 'teacher' and m.removed_at is null and ba.batch_id = bid);
$$;

create function private.fees_visible_to_teachers(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.teachers_can_view_fees from public.class_settings s where s.class_id = cid), false);
$$;

grant execute on function private.is_member(uuid)               to authenticated;
grant execute on function private.is_owner(uuid)                to authenticated;
grant execute on function private.teacher_has_batch(uuid, uuid) to authenticated;
grant execute on function private.fees_visible_to_teachers(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Private internals (no grants: only other definer functions and triggers use them)
-- ---------------------------------------------------------------------------------------------
create function private.reject_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'this table is append-only' using errcode = '42501';
end $$;

create function private.write_audit(p_class uuid, p_action text, p_table text, p_row uuid, p_changes jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (class_id, actor_id, action, table_name, row_id, changes)
  values (p_class, (select auth.uid()), p_action, p_table, p_row, coalesce(p_changes, '{}'::jsonb));
$$;

create function private.norm_name(t text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(normalize(btrim(coalesce(t, '')), NFKC), '\s+', ' ', 'g'));
$$;

create function private.norm_phone(t text) returns text
language sql immutable set search_path = '' as $$
  select right(regexp_replace(coalesce(t, ''), '\D', '', 'g'), 10);
$$;

-- 10 characters from a 31-character alphabet (no 0, 1, I, L, O), about 49 bits, never sequential.
-- Rejection sampling (accept bytes below 248 = 31 x 8) avoids modulo bias.
create function private.new_student_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  code text := '';
  b int;
begin
  while length(code) < 10 loop
    b := get_byte(extensions.gen_random_bytes(1), 0);
    if b < 248 then
      code := code || substr(alphabet, (b % 31) + 1, 1);
    end if;
  end loop;
  return 'CP-' || substr(code, 1, 5) || '-' || substr(code, 6, 5);
end $$;

-- Audit trail is append-only, even for the table owner.
create trigger audit_log_no_change before update or delete on public.audit_log
  for each row execute function private.reject_change();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function private.reject_change();

-- A class can never lose its last owner.
create function private.guard_last_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.removed_at is null
     and (new.role <> 'owner' or new.removed_at is not null) then
    if not exists (select 1 from public.members m
                   where m.class_id = old.class_id and m.role = 'owner'
                     and m.removed_at is null and m.id <> old.id) then
      raise exception 'a class must keep at least one owner' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger members_guard_last_owner before update on public.members
  for each row execute function private.guard_last_owner();

-- Keep normalised name and phone in step, and log which fields changed (names only, no values).
create function private.enrollments_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare changed text[] := '{}';
begin
  new.name_norm := private.norm_name(new.display_name);
  new.parent_phone_norm := nullif(private.norm_phone(new.parent_phone), '');
  if tg_op = 'UPDATE' then
    if new.display_name  is distinct from old.display_name  then changed := array_append(changed, 'display_name'::text);  end if;
    if new.parent_name   is distinct from old.parent_name   then changed := array_append(changed, 'parent_name'::text);   end if;
    if new.parent_phone  is distinct from old.parent_phone  then changed := array_append(changed, 'parent_phone'::text);  end if;
    if new.batch_id      is distinct from old.batch_id      then changed := array_append(changed, 'batch_id'::text);      end if;
    -- status changes are logged by the function that makes them
    if new.status = old.status and array_length(changed, 1) > 0 then
      perform private.write_audit(old.class_id, 'enrollment.edit', 'enrollments', old.id,
                                  jsonb_build_object('fields', to_jsonb(changed)));
    end if;
  end if;
  return new;
end $$;
create trigger enrollments_before_write before insert or update on public.enrollments
  for each row execute function private.enrollments_before_write();

-- ---------------------------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------------------------
alter table public.classes             enable row level security;
alter table public.members             enable row level security;
alter table public.class_settings      enable row level security;
alter table public.batches             enable row level security;
alter table public.batch_assignments   enable row level security;
alter table public.students            enable row level security;
alter table public.enrollments         enable row level security;
alter table public.enrollment_requests enable row level security;
alter table public.teacher_invites     enable row level security;
alter table public.audit_log           enable row level security;

revoke all on public.classes, public.members, public.class_settings, public.batches,
              public.batch_assignments, public.students, public.enrollments,
              public.enrollment_requests, public.teacher_invites, public.audit_log
  from anon, authenticated, service_role;

-- classes: members read; owner edits name and year. Creation is only through create_class().
grant select on public.classes to authenticated;
grant update (name, academic_year) on public.classes to authenticated;
create policy classes_select on public.classes for select to authenticated
  using (deleted_at is null and private.is_member(id));
create policy classes_update on public.classes for update to authenticated
  using (deleted_at is null and private.is_owner(id)) with check (private.is_owner(id));

-- members: a user sees their own row, owners see the whole team. No client writes at all.
grant select on public.members to authenticated;
create policy members_select on public.members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_owner(class_id));

-- class_settings
grant select on public.class_settings to authenticated;
grant update (teachers_can_view_fees, teacher_attendance_edit_days, default_language)
  on public.class_settings to authenticated;
create policy class_settings_select on public.class_settings for select to authenticated
  using (private.is_member(class_id));
create policy class_settings_update on public.class_settings for update to authenticated
  using (private.is_owner(class_id)) with check (private.is_owner(class_id));

-- batches: owners see all, teachers only their assigned batches
grant select on public.batches to authenticated;
grant insert (class_id, name, subject, standard, timing) on public.batches to authenticated;
grant update (name, subject, standard, timing, archived_at) on public.batches to authenticated;
create policy batches_select on public.batches for select to authenticated
  using (private.is_owner(class_id) or private.teacher_has_batch(class_id, id));
create policy batches_insert on public.batches for insert to authenticated
  with check (private.is_owner(class_id));
create policy batches_update on public.batches for update to authenticated
  using (private.is_owner(class_id)) with check (private.is_owner(class_id));

-- batch_assignments: owner manages, a teacher sees only their own rows
grant select on public.batch_assignments to authenticated;
grant insert (class_id, batch_id, user_id) on public.batch_assignments to authenticated;
grant delete on public.batch_assignments to authenticated;
create policy batch_assignments_select on public.batch_assignments for select to authenticated
  using (private.is_owner(class_id) or user_id = (select auth.uid()));
create policy batch_assignments_insert on public.batch_assignments for insert to authenticated
  with check (private.is_owner(class_id));
create policy batch_assignments_delete on public.batch_assignments for delete to authenticated
  using (private.is_owner(class_id));

-- students (global): a user can read only the id and code of students enrolled where they can already
-- see the enrollment. parent_user_id and created_via are never readable. No writes.
grant select (id, student_code) on public.students to authenticated;
create policy students_select on public.students for select to authenticated
  using (exists (select 1 from public.enrollments e where e.student_id = students.id));

-- enrollments: the only place a class reads student details. Teachers are read-only.
grant select on public.enrollments to authenticated;
grant update (batch_id, display_name, parent_name, parent_phone) on public.enrollments to authenticated;
create policy enrollments_select on public.enrollments for select to authenticated
  using (deleted_at is null and (private.is_owner(class_id) or private.teacher_has_batch(class_id, batch_id)));
create policy enrollments_update on public.enrollments for update to authenticated
  using (deleted_at is null and status <> 'revoked' and private.is_owner(class_id))
  with check (private.is_owner(class_id));

-- enrollment_requests: reserved. RLS on, no grants, no policies: nobody can touch it yet.

-- teacher_invites: owners see invites for their class, never the token hash. Writes via functions only.
grant select (id, class_id, email, created_at, expires_at, used_at, revoked_at) on public.teacher_invites to authenticated;
create policy teacher_invites_select on public.teacher_invites for select to authenticated
  using (private.is_owner(class_id));

-- audit_log: owners read their own class. Rows are inserted only by private.write_audit().
grant select on public.audit_log to authenticated;
create policy audit_log_select on public.audit_log for select to authenticated
  using (private.is_owner(class_id));

-- ---------------------------------------------------------------------------------------------
-- RPC functions (public, callable by signed-in users only; each checks auth.uid() itself)
-- ---------------------------------------------------------------------------------------------
create function public.create_class(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); cid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'invalid class name' using errcode = '22023';
  end if;
  if (select count(*) from public.members m
      join public.classes c on c.id = m.class_id and c.deleted_at is null
      where m.user_id = uid and m.role = 'owner' and m.removed_at is null) >= 3 then
    raise exception 'class limit reached' using errcode = '54000';
  end if;
  insert into public.classes (name, created_by) values (btrim(p_name), uid) returning id into cid;
  insert into public.members (class_id, user_id, role) values (cid, uid, 'owner');
  insert into public.class_settings (class_id) values (cid);
  perform private.write_audit(cid, 'class.create', 'classes', cid, '{}'::jsonb);
  return cid;
end $$;

create function public.create_class_student(
  p_class uuid, p_name text, p_parent_name text, p_parent_phone text, p_batch uuid,
  p_consent_version text, p_confirm_duplicate boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  sid uuid; eid uuid; code text; tries int := 0; matches jsonb;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'invalid name' using errcode = '22023';
  end if;
  if p_parent_phone is not null and p_parent_phone !~ '^[0-9+() -]{7,20}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;
  if p_consent_version is null or char_length(btrim(p_consent_version)) not between 1 and 50 then
    raise exception 'consent confirmation is required' using errcode = '22023';
  end if;
  if p_batch is not null and not exists (select 1 from public.batches b where b.id = p_batch and b.class_id = p_class) then
    raise exception 'invalid batch' using errcode = '22023';
  end if;

  if not coalesce(p_confirm_duplicate, false) then
    select coalesce(jsonb_agg(jsonb_build_object('enrollment_id', x.id, 'name', x.display_name)), '[]'::jsonb)
      into matches
      from (select e.id, e.display_name from public.enrollments e
            where e.class_id = p_class and e.deleted_at is null and e.status <> 'revoked'
              and e.name_norm = private.norm_name(p_name)
              and e.parent_phone_norm is not distinct from nullif(private.norm_phone(p_parent_phone), '')
              and e.parent_phone_norm is not null
            limit 5) x;
    if jsonb_array_length(matches) > 0 then
      return jsonb_build_object('status', 'duplicate_warning', 'matches', matches);
    end if;
  end if;

  loop
    code := private.new_student_code();
    begin
      insert into public.students (student_code, created_via) values (code, 'class') returning id into sid;
      exit;
    exception when unique_violation then
      tries := tries + 1;
      if tries >= 5 then raise exception 'could not allocate a student code' using errcode = '54000'; end if;
    end;
  end loop;

  insert into public.enrollments (class_id, student_id, batch_id, display_name, parent_name, parent_phone,
                                  source, consent_by, consent_at, consent_text_version, created_by)
  values (p_class, sid, p_batch, btrim(p_name), nullif(btrim(p_parent_name), ''), nullif(btrim(p_parent_phone), ''),
          'class_added', uid, now(), btrim(p_consent_version), uid)
  returning id into eid;

  perform private.write_audit(p_class, 'enrollment.create', 'enrollments', eid,
                              jsonb_build_object('source', 'class_added', 'consent_version', btrim(p_consent_version)));
  return jsonb_build_object('status', 'created', 'enrollment_id', eid, 'student_code', code);
end $$;

-- Keeps attendance, payments and marks; removes the child's name and the parent's contact.
create function public.revoke_enrollment(p_class uuid, p_enrollment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.enrollments
     set status = 'revoked', display_name = 'Former student', parent_name = null, parent_phone = null
   where id = p_enrollment and class_id = p_class and deleted_at is null and status <> 'revoked';
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.write_audit(p_class, 'enrollment.revoke', 'enrollments', p_enrollment, '{}'::jsonb);
end $$;

create function public.remove_teacher(p_class uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.members set removed_at = now()
   where class_id = p_class and user_id = p_user and role = 'teacher' and removed_at is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.write_audit(p_class, 'member.remove', 'members', null, jsonb_build_object('user_id', p_user));
end $$;

-- Promote first, then demote, in one transaction: there is never a moment with zero owners.
create function public.transfer_ownership(p_class uuid, p_new_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_new_owner = uid then raise exception 'already the owner' using errcode = '22023'; end if;
  update public.members set role = 'owner'
   where class_id = p_class and user_id = p_new_owner and removed_at is null;
  if not found then raise exception 'new owner must be an active member' using errcode = 'P0002'; end if;
  update public.members set role = 'teacher' where class_id = p_class and user_id = uid;
  perform private.write_audit(p_class, 'role.transfer_ownership', 'members', null,
                              jsonb_build_object('from', uid, 'to', p_new_owner));
end $$;

-- Teacher invitations: the token is shown once and only its hash is stored. A token is useful
-- only to a signed-in account whose verified email matches the invited address.
create function public.create_teacher_invite(p_class uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare em text := lower(btrim(coalesce(p_email, ''))); tok text; exp timestamptz := now() + interval '7 days';
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(em) > 254 then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if (select count(*) from public.teacher_invites i
      where i.class_id = p_class and i.used_at is null and i.revoked_at is null and i.expires_at > now()) >= 20 then
    raise exception 'too many open invitations' using errcode = '54000';
  end if;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.teacher_invites (class_id, email, token_hash, created_by, expires_at)
  values (p_class, em, extensions.digest(convert_to(tok, 'UTF8'), 'sha256'), (select auth.uid()), exp);
  perform private.write_audit(p_class, 'invite.create', 'teacher_invites', null, '{}'::jsonb);
  return jsonb_build_object('token', tok, 'expires_at', exp);
end $$;

create function public.claim_teacher_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); u_email text; u_confirmed timestamptz; inv public.teacher_invites%rowtype;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select lower(u.email), u.email_confirmed_at into u_email, u_confirmed from auth.users u where u.id = uid;
  select * into inv from public.teacher_invites i
   where i.token_hash = extensions.digest(convert_to(coalesce(p_token, ''), 'UTF8'), 'sha256')
     and i.used_at is null and i.revoked_at is null and i.expires_at > now()
   for update;
  -- one generic error for every failure, so nothing is revealed about tokens or emails
  if not found or u_confirmed is null or u_email is distinct from inv.email then
    raise exception 'invalid or expired invitation' using errcode = 'P0001';
  end if;
  insert into public.members (class_id, user_id, role) values (inv.class_id, uid, 'teacher')
  on conflict (class_id, user_id) do update
    set removed_at = null,
        role = case when public.members.removed_at is null then public.members.role else 'teacher' end;
  update public.teacher_invites set used_at = now(), used_by = uid where id = inv.id;
  perform private.write_audit(inv.class_id, 'invite.claim', 'teacher_invites', inv.id, '{}'::jsonb);
  return inv.class_id;
end $$;

revoke all on function public.create_class(text)                                           from public, anon;
revoke all on function public.create_class_student(uuid, text, text, text, uuid, text, boolean) from public, anon;
revoke all on function public.revoke_enrollment(uuid, uuid)                                from public, anon;
revoke all on function public.remove_teacher(uuid, uuid)                                   from public, anon;
revoke all on function public.transfer_ownership(uuid, uuid)                               from public, anon;
revoke all on function public.create_teacher_invite(uuid, text)                            from public, anon;
revoke all on function public.claim_teacher_invite(text)                                   from public, anon;
grant execute on function public.create_class(text)                                           to authenticated;
grant execute on function public.create_class_student(uuid, text, text, text, uuid, text, boolean) to authenticated;
grant execute on function public.revoke_enrollment(uuid, uuid)                                to authenticated;
grant execute on function public.remove_teacher(uuid, uuid)                                   to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid)                               to authenticated;
grant execute on function public.create_teacher_invite(uuid, text)                            to authenticated;
grant execute on function public.claim_teacher_invite(text)                                   to authenticated;
