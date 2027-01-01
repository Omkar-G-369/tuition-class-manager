-- ClassPro v0.1, migration 9: subjects and the weekly timetable.
-- Adds NEW tables, triggers and functions. Earlier migrations are not edited.
--
-- What a timetable slot is: "in THIS batch and session, on THIS weekday, from 17:00 to 18:00, subject Maths,
-- taught by THIS teacher, for THIS group (or everyone)". The timetable repeats every week.
--
-- Who sees what:
--   * the owner reads and changes everything;
--   * a teacher reads only the slots where THEY are the teacher (not the rest of the timetable);
--   * subjects can be read by every member (a teacher needs the name of their own subject).
--   Parents are not in v0.1; when they arrive they will get a separate, narrower read path.
--
-- Rules the database enforces (the app checks them too, to show nicer messages):
--   * a teacher cannot be in two overlapping slots on the same weekday, across all batches  (23P01)
--   * inside one batch, two slots that overlap in time must be for different groups; a slot for "everyone"
--     overlaps with every group  (23P01). So Semi and Non-semi may run at the same time with different teachers.
--   * the slot's weekday must be one of the session's weekdays and its times inside the session's times  (22023)
--   * the teacher must be an active member who is an owner or is assigned to that batch  (22023)
--   * subject and group must belong to the class and be active  (22023)
--   * at most 30 active subjects and 500 slots per class  (54000)
--   * a session with slots cannot be archived or moved so a slot no longer fits; a group or subject used by a
--     slot cannot be archived  (55006). The owner changes or deletes the slots first.
--   * if a teacher is removed from a batch or from the class, their slots there keep the time and subject but
--     lose the teacher (teacher_id becomes empty), so nothing points at a person who no longer has access.
--
-- Known limits (owner-only, very unlikely):
--   * every timetable write locks the class row, so two owners saving at the same moment are applied one by one.
--   * a session window can only be changed if all its slots still fit (see above), but an owner who wants a
--     much bigger change deletes the slots first.

-- ---------------------------------------------------------------------------------------------
-- subjects
-- ---------------------------------------------------------------------------------------------
create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id),
  name        text not null check (char_length(name) between 1 and 40 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  created_at  timestamptz not null default now(),
  archived_at timestamptz,
  unique (class_id, id)
);
create unique index subjects_name_idx on public.subjects (class_id, lower(name)) where archived_at is null;

alter table public.subjects enable row level security;
revoke all on public.subjects from anon, authenticated, service_role;
grant select on public.subjects to authenticated;
grant insert (class_id, name) on public.subjects to authenticated;
grant update (name, archived_at) on public.subjects to authenticated;
create policy subjects_select on public.subjects for select to authenticated using (private.is_member(class_id));
create policy subjects_insert on public.subjects for insert to authenticated with check (private.is_owner(class_id));
create policy subjects_update on public.subjects for update to authenticated
  using (private.is_owner(class_id)) with check (private.is_owner(class_id));

-- ---------------------------------------------------------------------------------------------
-- timetable_slots
-- ---------------------------------------------------------------------------------------------
create table public.timetable_slots (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id),
  batch_id    uuid not null,
  session_id  uuid not null,
  weekday     smallint not null check (weekday between 1 and 7),  -- 1 = Monday ... 7 = Sunday, like batch_sessions
  start_time  time not null,
  end_time    time not null,
  subject_id  uuid not null,
  teacher_id  uuid,          -- empty = not decided yet (or the teacher was removed)
  group_id    uuid,          -- empty = the whole batch
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  foreign key (class_id, batch_id, session_id) references public.batch_sessions (class_id, batch_id, id),
  foreign key (class_id, subject_id) references public.subjects (class_id, id),
  foreign key (class_id, teacher_id) references public.members (class_id, user_id),
  foreign key (class_id, group_id)   references public.student_groups (class_id, id)
);
create index timetable_slots_session_idx on public.timetable_slots (class_id, batch_id, session_id, weekday);
create index timetable_slots_subject_idx on public.timetable_slots (class_id, subject_id);
create index timetable_slots_teacher_idx on public.timetable_slots (class_id, teacher_id, weekday);
create index timetable_slots_group_idx   on public.timetable_slots (class_id, group_id) where group_id is not null;

alter table public.timetable_slots enable row level security;
revoke all on public.timetable_slots from anon, authenticated, service_role;
grant select on public.timetable_slots to authenticated;
grant insert (class_id, batch_id, session_id, weekday, start_time, end_time, subject_id, teacher_id, group_id)
  on public.timetable_slots to authenticated;
grant update (weekday, start_time, end_time, subject_id, teacher_id, group_id) on public.timetable_slots to authenticated;
grant delete on public.timetable_slots to authenticated;

create policy timetable_slots_select on public.timetable_slots for select to authenticated
  using (private.is_owner(class_id) or (teacher_id = (select auth.uid()) and private.is_member(class_id)));
create policy timetable_slots_insert on public.timetable_slots for insert to authenticated
  with check (private.is_owner(class_id));
create policy timetable_slots_update on public.timetable_slots for update to authenticated
  using (private.is_owner(class_id)) with check (private.is_owner(class_id));
create policy timetable_slots_delete on public.timetable_slots for delete to authenticated
  using (private.is_owner(class_id));

-- ---------------------------------------------------------------------------------------------
-- subjects guard: at most 30 active; a subject used by a slot cannot be archived
-- A non-owner is refused FIRST (a BEFORE trigger runs before row security, so it must not leak anything),
-- then the class row is locked so two requests cannot both pass the count.
-- ---------------------------------------------------------------------------------------------
create function private.subjects_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform 1 from public.classes c where c.id = new.class_id for update;
  if new.archived_at is null and (tg_op = 'INSERT' or old.archived_at is not null) then
    if (select count(*) from public.subjects s
         where s.class_id = new.class_id and s.archived_at is null and s.id <> new.id) >= 30 then
      raise exception 'too many subjects' using errcode = '54000';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.archived_at is null and new.archived_at is not null then
    if exists (select 1 from public.timetable_slots t where t.class_id = new.class_id and t.subject_id = new.id) then
      raise exception 'subject is in use' using errcode = '55006';
    end if;
  end if;
  return new;
end $$;
create trigger subjects_guard before insert or update on public.subjects
  for each row execute function private.subjects_guard();

-- ---------------------------------------------------------------------------------------------
-- timetable_slots guard
-- ---------------------------------------------------------------------------------------------
create function private.timetable_slots_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sess record;
begin
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform 1 from public.classes c where c.id = new.class_id for update;

  -- The cleanup triggers below only remove the teacher. That must always work, even if the session was edited
  -- later, so nothing else is re-checked when ONLY teacher_id changed (to empty).
  if tg_op = 'UPDATE' and new.teacher_id is null
     and new.weekday = old.weekday and new.start_time = old.start_time and new.end_time = old.end_time
     and new.subject_id = old.subject_id and new.group_id is not distinct from old.group_id then
    return new;
  end if;

  if tg_op = 'INSERT' and (select count(*) from public.timetable_slots t where t.class_id = new.class_id) >= 500 then
    raise exception 'too many slots' using errcode = '54000';
  end if;

  -- the session: active, and the slot fits inside it
  select s.weekdays, s.start_time, s.end_time, s.archived_at into sess
    from public.batch_sessions s
   where s.class_id = new.class_id and s.batch_id = new.batch_id and s.id = new.session_id;
  if not found or sess.archived_at is not null then
    raise exception 'invalid session' using errcode = '22023';
  end if;
  if not (new.weekday = any (sess.weekdays)) then
    raise exception 'weekday is not one of the session days' using errcode = '22023';
  end if;
  if sess.start_time is not null and (new.start_time < sess.start_time or new.end_time > sess.end_time) then
    raise exception 'slot is outside the session time' using errcode = '22023';
  end if;

  if not exists (select 1 from public.subjects s
                  where s.class_id = new.class_id and s.id = new.subject_id and s.archived_at is null) then
    raise exception 'invalid subject' using errcode = '22023';
  end if;
  if new.group_id is not null and not exists (
       select 1 from public.student_groups g
        where g.class_id = new.class_id and g.id = new.group_id and g.archived_at is null) then
    raise exception 'invalid group' using errcode = '22023';
  end if;

  if new.teacher_id is not null then
    -- an active member who is an owner, or a teacher assigned to this batch
    if not exists (
         select 1 from public.members m
          where m.class_id = new.class_id and m.user_id = new.teacher_id and m.removed_at is null
            and (m.role = 'owner'
                 or exists (select 1 from public.batch_assignments ba
                             where ba.class_id = m.class_id and ba.batch_id = new.batch_id and ba.user_id = m.user_id))) then
      raise exception 'invalid teacher' using errcode = '22023';
    end if;
    -- one person cannot be in two places: no overlap for the same teacher on the same weekday
    if exists (select 1 from public.timetable_slots t
                where t.class_id = new.class_id and t.teacher_id = new.teacher_id and t.weekday = new.weekday
                  and t.id <> new.id and t.start_time < new.end_time and new.start_time < t.end_time) then
      raise exception 'teacher is busy' using errcode = '23P01';
    end if;
  end if;

  -- inside one batch, overlapping slots must be for different groups ("everyone" overlaps with all groups)
  if exists (select 1 from public.timetable_slots t
              where t.class_id = new.class_id and t.batch_id = new.batch_id and t.weekday = new.weekday
                and t.id <> new.id and t.start_time < new.end_time and new.start_time < t.end_time
                and (t.group_id is null or new.group_id is null or t.group_id = new.group_id)) then
    raise exception 'slots overlap' using errcode = '23P01';
  end if;
  return new;
end $$;
create trigger timetable_slots_guard before insert or update on public.timetable_slots
  for each row execute function private.timetable_slots_guard();

-- ---------------------------------------------------------------------------------------------
-- audit: who changed the timetable (no names, only the slot and what changed)
-- ---------------------------------------------------------------------------------------------
create function private.timetable_slots_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(new.class_id, 'timetable.add', 'timetable_slots', new.id,
      jsonb_build_object('batch_id', new.batch_id, 'weekday', new.weekday));
  elsif tg_op = 'UPDATE' then
    if new.weekday    is distinct from old.weekday    then changed := array_append(changed, 'weekday'::text);    end if;
    if new.start_time is distinct from old.start_time then changed := array_append(changed, 'start_time'::text); end if;
    if new.end_time   is distinct from old.end_time   then changed := array_append(changed, 'end_time'::text);   end if;
    if new.subject_id is distinct from old.subject_id then changed := array_append(changed, 'subject_id'::text); end if;
    if new.teacher_id is distinct from old.teacher_id then changed := array_append(changed, 'teacher_id'::text); end if;
    if new.group_id   is distinct from old.group_id   then changed := array_append(changed, 'group_id'::text);   end if;
    if array_length(changed, 1) > 0 then
      perform private.write_audit(new.class_id, 'timetable.edit', 'timetable_slots', new.id,
        jsonb_build_object('fields', to_jsonb(changed)));
    end if;
  else
    perform private.write_audit(old.class_id, 'timetable.delete', 'timetable_slots', old.id,
      jsonb_build_object('batch_id', old.batch_id, 'weekday', old.weekday));
    return old;
  end if;
  return new;
end $$;
create trigger timetable_slots_audit after insert or update or delete on public.timetable_slots
  for each row execute function private.timetable_slots_audit();

-- ---------------------------------------------------------------------------------------------
-- A removed teacher or a removed batch assignment must not stay in the timetable
-- ---------------------------------------------------------------------------------------------
create function private.timetable_drop_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- an owner teaches without being assigned, so an owner's slots stay
  update public.timetable_slots t set teacher_id = null
   where t.class_id = old.class_id and t.batch_id = old.batch_id and t.teacher_id = old.user_id
     and not exists (select 1 from public.members m
                      where m.class_id = old.class_id and m.user_id = old.user_id
                        and m.role = 'owner' and m.removed_at is null);
  return old;
end $$;
create trigger timetable_drop_assignment after delete on public.batch_assignments
  for each row execute function private.timetable_drop_assignment();

create function private.timetable_drop_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.removed_at is null and new.removed_at is not null then
    update public.timetable_slots t set teacher_id = null where t.class_id = new.class_id and t.teacher_id = new.user_id;
  end if;
  return new;
end $$;
create trigger timetable_drop_member after update of removed_at on public.members
  for each row execute function private.timetable_drop_member();

-- ---------------------------------------------------------------------------------------------
-- Sessions and groups that slots depend on. These are ADDITIONAL triggers: the guards from migrations 5/6
-- run first (their names sort first) and already refuse non-owners, so these leak nothing.
-- ---------------------------------------------------------------------------------------------
create function private.batch_sessions_slots_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if old.archived_at is null and new.archived_at is not null then
    if exists (select 1 from public.timetable_slots t where t.class_id = new.class_id and t.session_id = new.id) then
      raise exception 'session has timetable slots' using errcode = '55006';
    end if;
  elsif new.archived_at is null and (
          new.weekdays is distinct from old.weekdays
          or new.start_time is distinct from old.start_time or new.end_time is distinct from old.end_time) then
    -- a slot that would no longer fit: a weekday that was removed, or times outside the new window
    if exists (select 1 from public.timetable_slots t
                where t.class_id = new.class_id and t.session_id = new.id
                  and (not (t.weekday = any (new.weekdays))
                       or (new.start_time is not null and (t.start_time < new.start_time or t.end_time > new.end_time)))) then
      raise exception 'session has timetable slots outside the new time' using errcode = '55006';
    end if;
  end if;
  return new;
end $$;
create trigger batch_sessions_slots_guard before update on public.batch_sessions
  for each row execute function private.batch_sessions_slots_guard();

create function private.student_groups_slots_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if old.archived_at is null and new.archived_at is not null then
    if exists (select 1 from public.timetable_slots t where t.class_id = new.class_id and t.group_id = new.id) then
      raise exception 'group is in use' using errcode = '55006';
    end if;
  end if;
  return new;
end $$;
create trigger student_groups_slots_guard before update on public.student_groups
  for each row execute function private.student_groups_slots_guard();
