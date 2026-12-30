-- ClassPro v0.1, migration 4: student groups (for example Semi, Non-semi, English).
-- A group is defined once per class by the owner. A student has at most one group. Groups are used for
-- filtering now, and later for fee plans, tests and homework. Teachers can READ groups but never change them,
-- and a teacher can never change which group a student is in.
-- Migrations 1 to 3 are not edited. This file ADDS a table and a column, REPLACES the enrollments trigger
-- function (same body, plus group checks and one more logged field name), and REPLACES create_class_student
-- (same body, plus an optional group argument).

create table public.student_groups (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id),
  name        text not null check (char_length(name) between 1 and 40 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  created_at  timestamptz not null default now(),
  archived_at timestamptz,
  unique (class_id, id)
);
-- one ACTIVE group per name in a class, ignoring upper/lower case; an archived name can be used again
create unique index student_groups_name_idx on public.student_groups (class_id, lower(name)) where archived_at is null;

alter table public.student_groups enable row level security;
revoke all on public.student_groups from anon, authenticated, service_role;

grant select on public.student_groups to authenticated;
grant insert (class_id, name) on public.student_groups to authenticated;
grant update (name, archived_at) on public.student_groups to authenticated;
create policy student_groups_select on public.student_groups for select to authenticated
  using (private.is_member(class_id));
create policy student_groups_insert on public.student_groups for insert to authenticated
  with check (private.is_owner(class_id));
create policy student_groups_update on public.student_groups for update to authenticated
  using (private.is_owner(class_id)) with check (private.is_owner(class_id));

-- Rules the table checks cannot express: at most 10 active groups per class, and a group still used by
-- students cannot be archived (the owner moves the students first).
create function private.student_groups_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.archived_at is null and (tg_op = 'INSERT' or old.archived_at is not null) then
    if (select count(*) from public.student_groups g
         where g.class_id = new.class_id and g.archived_at is null and g.id <> new.id) >= 10 then
      raise exception 'too many groups' using errcode = '54000';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.archived_at is null and new.archived_at is not null then
    if exists (select 1 from public.enrollments e
                where e.class_id = new.class_id and e.group_id = new.id
                  and e.deleted_at is null and e.status <> 'revoked') then
      raise exception 'group is in use' using errcode = '55006';
    end if;
  end if;
  return new;
end $$;
create trigger student_groups_guard before insert or update on public.student_groups
  for each row execute function private.student_groups_guard();

-- ---------------------------------------------------------------------------------------------
-- A student's group
-- ---------------------------------------------------------------------------------------------
alter table public.enrollments add column group_id uuid;
alter table public.enrollments
  add constraint enrollments_group_fk foreign key (class_id, group_id) references public.student_groups (class_id, id);
create index enrollments_group_idx on public.enrollments (class_id, group_id) where deleted_at is null;
grant update (group_id) on public.enrollments to authenticated;  -- the existing owner-only update policy applies

-- the enrollments trigger function: same body as migration 1, plus the group check and group_id in the audit field list
create or replace function private.enrollments_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare changed text[] := '{}';
begin
  -- a student may only be given an ACTIVE group of their own class
  if new.group_id is not null and (tg_op = 'INSERT' or new.group_id is distinct from old.group_id) then
    if not exists (select 1 from public.student_groups g
                   where g.id = new.group_id and g.class_id = new.class_id and g.archived_at is null) then
      raise exception 'invalid group' using errcode = '22023';
    end if;
  end if;
  new.name_norm := private.norm_name(new.display_name);
  new.parent_phone_norm := nullif(private.norm_phone(new.parent_phone), '');
  if tg_op = 'UPDATE' then
    if new.display_name  is distinct from old.display_name  then changed := array_append(changed, 'display_name'::text);  end if;
    if new.parent_name   is distinct from old.parent_name   then changed := array_append(changed, 'parent_name'::text);   end if;
    if new.parent_phone  is distinct from old.parent_phone  then changed := array_append(changed, 'parent_phone'::text);  end if;
    if new.batch_id      is distinct from old.batch_id      then changed := array_append(changed, 'batch_id'::text);      end if;
    if new.group_id      is distinct from old.group_id      then changed := array_append(changed, 'group_id'::text);      end if;
    -- status changes are logged by the function that makes them
    if new.status = old.status and array_length(changed, 1) > 0 then
      perform private.write_audit(old.class_id, 'enrollment.edit', 'enrollments', old.id,
                                  jsonb_build_object('fields', to_jsonb(changed)));
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------------------------
-- create_class_student with an optional group (the old 7-argument version is replaced; same body plus p_group)
-- ---------------------------------------------------------------------------------------------
drop function public.create_class_student(uuid, text, text, text, uuid, text, boolean);

create function public.create_class_student(
  p_class uuid, p_name text, p_parent_name text, p_parent_phone text, p_batch uuid,
  p_consent_version text, p_confirm_duplicate boolean default false, p_group uuid default null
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

  if p_group is not null and not exists (
       select 1 from public.student_groups g where g.id = p_group and g.class_id = p_class and g.archived_at is null) then
    raise exception 'invalid group' using errcode = '22023';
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

  insert into public.enrollments (class_id, student_id, batch_id, group_id, display_name, parent_name, parent_phone,
                                  source, consent_by, consent_at, consent_text_version, created_by)
  values (p_class, sid, p_batch, p_group, btrim(p_name), nullif(btrim(p_parent_name), ''), nullif(btrim(p_parent_phone), ''),
          'class_added', uid, now(), btrim(p_consent_version), uid)
  returning id into eid;

  perform private.write_audit(p_class, 'enrollment.create', 'enrollments', eid,
                              jsonb_build_object('source', 'class_added', 'consent_version', btrim(p_consent_version)));
  return jsonb_build_object('status', 'created', 'enrollment_id', eid, 'student_code', code);
end $$;

revoke all on function public.create_class_student(uuid, text, text, text, uuid, text, boolean, uuid) from public, anon;
grant execute on function public.create_class_student(uuid, text, text, text, uuid, text, boolean, uuid) to authenticated;
