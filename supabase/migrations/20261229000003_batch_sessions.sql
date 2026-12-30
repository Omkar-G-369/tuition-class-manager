-- ClassPro v0.1, migration 5: batch sessions, and attendance per session.
-- A SESSION is one sitting of a batch, for example "Evening 5 to 8 pm". Almost every batch has exactly one.
-- A batch that runs twice in a day (morning and evening) has two, and attendance is then taken, stored and
-- reported per session: present in the morning and absent in the evening are two separate records.
--
--   * Every batch always has at least one active session. A session called "Main" (every day, no times) is
--     created automatically with each batch, and for every batch that already exists.
--   * Only the owner creates and edits sessions. Teachers can read the sessions of their own batches.
--   * Existing attendance rows are moved to their batch's first session, statuses unchanged.
--   * mark_attendance(batch, date, entries) is REPLACED by mark_session_attendance(session, date, entries).
--     The new name is deliberate: an old caller that still passes a batch id fails loudly ("function does
--     not exist") instead of silently meaning something else.
-- Migrations 1 to 4 are not edited.

create table public.batch_sessions (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null,
  batch_id    uuid not null,
  name        text not null check (char_length(name) between 1 and 40 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  -- ISO weekdays: 1 = Monday ... 7 = Sunday. The guard trigger sorts them and removes duplicates.
  weekdays    smallint[] not null check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(weekdays) between 1 and 7),
  start_time  time,
  end_time    time,
  created_at  timestamptz not null default now(),
  archived_at timestamptz,
  foreign key (class_id, batch_id) references public.batches (class_id, id),
  unique (class_id, id),
  unique (class_id, batch_id, id),
  check ((start_time is null) = (end_time is null)),
  check (end_time is null or end_time > start_time)
);
create unique index batch_sessions_name_idx on public.batch_sessions (batch_id, lower(name)) where archived_at is null;

alter table public.batch_sessions enable row level security;
revoke all on public.batch_sessions from anon, authenticated, service_role;

grant select on public.batch_sessions to authenticated;
grant insert (class_id, batch_id, name, weekdays, start_time, end_time) on public.batch_sessions to authenticated;
grant update (name, weekdays, start_time, end_time, archived_at) on public.batch_sessions to authenticated;
create policy batch_sessions_select on public.batch_sessions for select to authenticated
  using (private.is_owner(class_id) or private.teacher_has_batch(class_id, batch_id));
create policy batch_sessions_insert on public.batch_sessions for insert to authenticated
  with check (private.is_owner(class_id));
create policy batch_sessions_update on public.batch_sessions for update to authenticated
  using (private.is_owner(class_id)) with check (private.is_owner(class_id));

-- Rules a table check cannot express.
create function private.batch_sessions_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- sort and de-duplicate; an empty list stays empty so the table check refuses it
  new.weekdays := coalesce((select array_agg(distinct d order by d) from unnest(new.weekdays) d), '{}'::smallint[]);

  if new.archived_at is null then
    -- at most 4 active sessions in one batch
    if (select count(*) from public.batch_sessions s
         where s.batch_id = new.batch_id and s.archived_at is null and s.id <> new.id) >= 4 then
      raise exception 'too many sessions' using errcode = '54000';
    end if;
    -- two timed sessions of one batch may not overlap on a shared weekday (touching edges are fine)
    if new.start_time is not null and exists (
         select 1 from public.batch_sessions s
          where s.batch_id = new.batch_id and s.archived_at is null and s.id <> new.id
            and s.start_time is not null and s.weekdays && new.weekdays
            and s.start_time < new.end_time and new.start_time < s.end_time) then
      raise exception 'sessions overlap' using errcode = '23P01';
    end if;
  end if;

  -- a batch must keep at least one active session
  if tg_op = 'UPDATE' and old.archived_at is null and new.archived_at is not null then
    if not exists (select 1 from public.batch_sessions s
                    where s.batch_id = new.batch_id and s.archived_at is null and s.id <> new.id) then
      raise exception 'a batch needs at least one session' using errcode = '55006';
    end if;
  end if;
  return new;
end $$;
create trigger batch_sessions_guard before insert or update on public.batch_sessions
  for each row execute function private.batch_sessions_guard();

-- Every new batch gets its "Main" session.
create function private.batches_default_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.batch_sessions (class_id, batch_id, name, weekdays)
  values (new.class_id, new.id, 'Main', array[1,2,3,4,5,6,7]::smallint[]);
  return new;
end $$;
create trigger batches_default_session after insert on public.batches
  for each row execute function private.batches_default_session();

-- ... and so does every batch that already exists
insert into public.batch_sessions (class_id, batch_id, name, weekdays)
select b.class_id, b.id, 'Main', array[1,2,3,4,5,6,7]::smallint[] from public.batches b
 where not exists (select 1 from public.batch_sessions s where s.batch_id = b.id);

-- ---------------------------------------------------------------------------------------------
-- Attendance belongs to a session
-- ---------------------------------------------------------------------------------------------
alter table public.attendance add column session_id uuid;

update public.attendance a set session_id = (
  select s.id from public.batch_sessions s where s.batch_id = a.batch_id order by s.created_at, s.id limit 1);

alter table public.attendance alter column session_id set not null;
-- the session must belong to the SAME batch as the attendance row
alter table public.attendance
  add constraint attendance_session_fk foreign key (class_id, batch_id, session_id)
  references public.batch_sessions (class_id, batch_id, id);
alter table public.attendance drop constraint attendance_class_id_batch_id_enrollment_id_on_date_key;
alter table public.attendance
  add constraint attendance_one_per_session unique (class_id, session_id, enrollment_id, on_date);
create index attendance_session_date_idx on public.attendance (class_id, batch_id, session_id, on_date);

-- ---------------------------------------------------------------------------------------------
-- mark_session_attendance (replaces mark_attendance)
-- entries: [{"enrollment_id": "...", "status": "present|absent|late|leave"}]
-- ---------------------------------------------------------------------------------------------
drop function public.mark_attendance(uuid, date, jsonb);

create function public.mark_session_attendance(p_session uuid, p_date date, p_entries jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cid uuid; bid uuid; sess_archived timestamptz;
  owner_ok boolean; edit_days int; n int; e jsonb; eid uuid; st text; old_st text; changed int := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select s.class_id, s.batch_id, s.archived_at into cid, bid, sess_archived
    from public.batch_sessions s where s.id = p_session;
  -- same error whether the session does not exist or belongs to someone else
  if cid is null or not (private.is_owner(cid) or private.teacher_has_batch(cid, bid)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if sess_archived is not null then raise exception 'this session is archived' using errcode = '22023'; end if;
  owner_ok := private.is_owner(cid);
  if p_date is null or p_date > private.today_ist() then raise exception 'date cannot be in the future' using errcode = '22023'; end if;
  if not owner_ok then
    select s.teacher_attendance_edit_days into edit_days from public.class_settings s where s.class_id = cid;
    if p_date < private.today_ist() - coalesce(edit_days, 7) then
      raise exception 'this date is too old for a teacher to edit' using errcode = '42501';
    end if;
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then raise exception 'entries must be a list' using errcode = '22023'; end if;
  n := jsonb_array_length(p_entries);
  if n < 1 or n > 200 then raise exception 'between 1 and 200 entries are allowed' using errcode = '22023'; end if;

  for e in select * from jsonb_array_elements(p_entries) loop
    eid := (e ->> 'enrollment_id')::uuid;
    st  := e ->> 'status';
    if st is null or st not in ('present', 'absent', 'late', 'leave') then
      raise exception 'invalid status' using errcode = '22023';
    end if;
    if not exists (select 1 from public.enrollments en
                   where en.id = eid and en.class_id = cid and en.batch_id = bid
                     and en.status = 'active' and en.deleted_at is null) then
      raise exception 'student is not active in this batch' using errcode = '22023';
    end if;
    select a.status into old_st from public.attendance a
     where a.class_id = cid and a.session_id = p_session and a.enrollment_id = eid and a.on_date = p_date;
    if old_st is distinct from st then
      insert into public.attendance (class_id, batch_id, session_id, enrollment_id, on_date, status, marked_by)
      values (cid, bid, p_session, eid, p_date, st, uid)
      on conflict (class_id, session_id, enrollment_id, on_date)
      do update set status = excluded.status, marked_by = excluded.marked_by, marked_at = now();
      perform private.write_audit(cid, 'attendance.set', 'attendance', eid,
                                  jsonb_build_object('date', p_date, 'session', p_session, 'from', old_st, 'to', st));
      changed := changed + 1;
    end if;
  end loop;
  return jsonb_build_object('status', 'saved', 'changed', changed);
end $$;

revoke all on function public.mark_session_attendance(uuid, date, jsonb) from public, anon;
grant execute on function public.mark_session_attendance(uuid, date, jsonb) to authenticated;
