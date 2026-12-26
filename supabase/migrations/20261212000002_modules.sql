-- ClassPro v0.1, migration 2 of 2: attendance, fees (paise), tests and marks, homework, announcements.
-- Every row carries class_id. Foreign keys are composite, so a row can never point at another
-- class's batch or enrollment. Clients read through RLS and write only through the functions below.

-- ---------------------------------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------------------------------
create table public.attendance (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null,
  batch_id      uuid not null,
  enrollment_id uuid not null,
  on_date       date not null,
  status        text not null check (status in ('present', 'absent', 'late', 'leave')),
  marked_by     uuid not null,
  marked_at     timestamptz not null default now(),
  foreign key (class_id, batch_id)      references public.batches (class_id, id),
  foreign key (class_id, enrollment_id) references public.enrollments (class_id, id),
  unique (class_id, batch_id, enrollment_id, on_date)
);
create index attendance_batch_date_idx on public.attendance (class_id, batch_id, on_date);
create index attendance_enrollment_idx on public.attendance (class_id, enrollment_id, on_date);

-- ---------------------------------------------------------------------------------------------
-- Fees: integer paise, append-only ledger (a mistake is fixed with a reversal, never an edit)
-- ---------------------------------------------------------------------------------------------
create table public.receipt_counters (
  class_id uuid not null references public.classes (id),
  fy       text not null,
  last_no  int  not null default 0,
  primary key (class_id, fy)
);

create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes (id),
  enrollment_id uuid not null,
  kind          text not null check (kind in ('payment', 'reversal')),
  amount_paise  bigint not null check (amount_paise > 0 and amount_paise <= 100000000),
  mode          text not null check (mode in ('cash', 'upi', 'cheque')),
  paid_on       date not null,
  receipt_no    text not null,
  reversal_of   uuid,
  note          text check (char_length(note) <= 500),
  created_by    uuid not null,
  created_at    timestamptz not null default now(),
  unique (class_id, id),
  unique (class_id, receipt_no),
  foreign key (class_id, enrollment_id) references public.enrollments (class_id, id),
  foreign key (class_id, reversal_of)   references public.payments (class_id, id),
  check ((kind = 'reversal') = (reversal_of is not null))
);
create index payments_enrollment_idx on public.payments (class_id, enrollment_id, paid_on);
create index payments_date_idx       on public.payments (class_id, paid_on);
create index payments_reversal_idx   on public.payments (class_id, reversal_of);
create unique index payments_one_reversal_idx on public.payments (reversal_of) where kind = 'reversal';

create trigger payments_no_change before update or delete on public.payments
  for each row execute function private.reject_change();
create trigger payments_no_truncate before truncate on public.payments
  for each statement execute function private.reject_change();

-- ---------------------------------------------------------------------------------------------
-- Tests and marks
-- ---------------------------------------------------------------------------------------------
create table public.exams (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null,
  batch_id   uuid not null,
  name       text not null check (char_length(name) between 1 and 120),
  max_marks  numeric(6, 2) not null check (max_marks > 0),
  held_on    date not null,
  created_by uuid not null,
  deleted_at timestamptz,
  foreign key (class_id, batch_id) references public.batches (class_id, id),
  unique (class_id, id, batch_id)
);
create index exams_batch_idx on public.exams (class_id, batch_id, held_on);

create table public.marks (
  id             uuid primary key default gen_random_uuid(),
  class_id       uuid not null,
  batch_id       uuid not null,
  test_id        uuid not null,
  enrollment_id  uuid not null,
  marks_obtained numeric(6, 2) check (marks_obtained >= 0),   -- NULL means absent or not entered
  entered_by     uuid not null,
  updated_at     timestamptz not null default now(),
  foreign key (class_id, test_id, batch_id) references public.exams (class_id, id, batch_id),
  foreign key (class_id, enrollment_id)     references public.enrollments (class_id, id),
  unique (test_id, enrollment_id)
);
create index marks_exam_idx       on public.marks (class_id, test_id, batch_id);
create index marks_enrollment_idx on public.marks (class_id, enrollment_id);
create index marks_batch_idx      on public.marks (class_id, batch_id);

-- ---------------------------------------------------------------------------------------------
-- Homework and announcements (batch_id NULL means the whole class)
-- ---------------------------------------------------------------------------------------------
create table public.homework (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null,
  batch_id   uuid,
  title      text not null check (char_length(title) between 1 and 200),
  body       text check (char_length(body) <= 5000),
  due_on     date,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (class_id, batch_id) references public.batches (class_id, id)
);
create index homework_batch_idx on public.homework (class_id, batch_id, due_on);

create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null,
  batch_id   uuid,
  title      text not null check (char_length(title) between 1 and 200),
  body       text check (char_length(body) <= 5000),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (class_id, batch_id) references public.batches (class_id, id)
);
create index announcements_batch_idx on public.announcements (class_id, batch_id, created_at desc);

-- ---------------------------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------------------------
alter table public.attendance       enable row level security;
alter table public.receipt_counters enable row level security;
alter table public.payments         enable row level security;
alter table public.exams            enable row level security;
alter table public.marks            enable row level security;
alter table public.homework         enable row level security;
alter table public.announcements    enable row level security;

revoke all on public.attendance, public.receipt_counters, public.payments, public.exams,
              public.marks, public.homework, public.announcements
  from anon, authenticated, service_role;

grant select on public.attendance to authenticated;
create policy attendance_select on public.attendance for select to authenticated
  using (private.is_owner(class_id) or private.teacher_has_batch(class_id, batch_id));

-- receipt_counters: no grants and no policies. Only record_payment() touches it.

grant select on public.payments to authenticated;
create policy payments_select on public.payments for select to authenticated using (
  private.is_owner(class_id)
  or ( private.fees_visible_to_teachers(class_id)
       -- enrollments RLS already limits a teacher to their assigned batches
       and exists (select 1 from public.enrollments e
                   where e.id = payments.enrollment_id and e.class_id = payments.class_id) )
);

grant select on public.exams, public.marks to authenticated;
create policy exams_select on public.exams for select to authenticated
  using (deleted_at is null and (private.is_owner(class_id) or private.teacher_has_batch(class_id, batch_id)));
create policy marks_select on public.marks for select to authenticated
  using (private.is_owner(class_id) or private.teacher_has_batch(class_id, batch_id));

-- homework
grant select on public.homework to authenticated;
grant insert (class_id, batch_id, title, body, due_on, created_by) on public.homework to authenticated;
grant update (title, body, due_on, batch_id) on public.homework to authenticated;
create policy homework_select on public.homework for select to authenticated using (
  deleted_at is null and (
    private.is_owner(class_id)
    or (batch_id is null and private.is_member(class_id))
    or private.teacher_has_batch(class_id, batch_id)));
create policy homework_insert on public.homework for insert to authenticated with check (
  created_by = (select auth.uid()) and (
    private.is_owner(class_id)
    or (batch_id is not null and private.teacher_has_batch(class_id, batch_id))));
create policy homework_update on public.homework for update to authenticated
  using (deleted_at is null and (
    private.is_owner(class_id)
    or (created_by = (select auth.uid()) and batch_id is not null and private.teacher_has_batch(class_id, batch_id))))
  with check (
    private.is_owner(class_id)
    or (batch_id is not null and private.teacher_has_batch(class_id, batch_id)));

-- announcements (same rules as homework)
grant select on public.announcements to authenticated;
grant insert (class_id, batch_id, title, body, created_by) on public.announcements to authenticated;
grant update (title, body, batch_id) on public.announcements to authenticated;
create policy announcements_select on public.announcements for select to authenticated using (
  deleted_at is null and (
    private.is_owner(class_id)
    or (batch_id is null and private.is_member(class_id))
    or private.teacher_has_batch(class_id, batch_id)));
create policy announcements_insert on public.announcements for insert to authenticated with check (
  created_by = (select auth.uid()) and (
    private.is_owner(class_id)
    or (batch_id is not null and private.teacher_has_batch(class_id, batch_id))));
create policy announcements_update on public.announcements for update to authenticated
  using (deleted_at is null and (
    private.is_owner(class_id)
    or (created_by = (select auth.uid()) and batch_id is not null and private.teacher_has_batch(class_id, batch_id))))
  with check (
    private.is_owner(class_id)
    or (batch_id is not null and private.teacher_has_batch(class_id, batch_id)));

-- ---------------------------------------------------------------------------------------------
-- RPC functions
-- ---------------------------------------------------------------------------------------------
create function private.today_ist() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- Financial year label such as 2026-27 (the year turns over on 1 April, India time).
create function private.fy_label(d date) returns text
language sql immutable set search_path = '' as $$
  select case when extract(month from d) >= 4
              then extract(year from d)::int || '-' || lpad(((extract(year from d)::int + 1) % 100)::text, 2, '0')
              else (extract(year from d)::int - 1) || '-' || lpad((extract(year from d)::int % 100)::text, 2, '0')
         end;
$$;

-- entries: [{"enrollment_id": "...", "status": "present|absent|late|leave"}]
create function public.mark_attendance(p_batch uuid, p_date date, p_entries jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cid uuid; owner_ok boolean; edit_days int; n int; e jsonb; eid uuid; st text; old_st text; changed int := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select b.class_id into cid from public.batches b where b.id = p_batch;
  -- same error whether the batch does not exist or belongs to someone else
  if cid is null or not (private.is_owner(cid) or private.teacher_has_batch(cid, p_batch)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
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
                   where en.id = eid and en.class_id = cid and en.batch_id = p_batch
                     and en.status = 'active' and en.deleted_at is null) then
      raise exception 'student is not active in this batch' using errcode = '22023';
    end if;
    select a.status into old_st from public.attendance a
     where a.class_id = cid and a.batch_id = p_batch and a.enrollment_id = eid and a.on_date = p_date;
    if old_st is distinct from st then
      insert into public.attendance (class_id, batch_id, enrollment_id, on_date, status, marked_by)
      values (cid, p_batch, eid, p_date, st, uid)
      on conflict (class_id, batch_id, enrollment_id, on_date)
      do update set status = excluded.status, marked_by = excluded.marked_by, marked_at = now();
      perform private.write_audit(cid, 'attendance.set', 'attendance', eid,
                                  jsonb_build_object('date', p_date, 'from', old_st, 'to', st));
      changed := changed + 1;
    end if;
  end loop;
  return jsonb_build_object('status', 'saved', 'changed', changed);
end $$;

create function public.record_payment(p_class uuid, p_enrollment uuid, p_amount_paise bigint,
                                      p_mode text, p_paid_on date, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); v_fy text; v_no int; v_rno text; pid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_amount_paise is null or p_amount_paise <= 0 or p_amount_paise > 100000000 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
  if p_mode is null or p_mode not in ('cash', 'upi', 'cheque') then raise exception 'invalid mode' using errcode = '22023'; end if;
  if p_paid_on is null or p_paid_on > private.today_ist() then raise exception 'invalid payment date' using errcode = '22023'; end if;
  if not exists (select 1 from public.enrollments e where e.id = p_enrollment and e.class_id = p_class and e.deleted_at is null) then
    raise exception 'student not found' using errcode = 'P0002';
  end if;
  v_fy := private.fy_label(p_paid_on);
  insert into public.receipt_counters (class_id, fy, last_no) values (p_class, v_fy, 1)
  on conflict (class_id, fy) do update set last_no = public.receipt_counters.last_no + 1
  returning last_no into v_no;
  v_rno := v_fy || '/' || lpad(v_no::text, 4, '0');
  insert into public.payments (class_id, enrollment_id, kind, amount_paise, mode, paid_on, receipt_no, note, created_by)
  values (p_class, p_enrollment, 'payment', p_amount_paise, p_mode, p_paid_on, v_rno, nullif(btrim(p_note), ''), uid)
  returning id into pid;
  perform private.write_audit(p_class, 'payment.create', 'payments', pid,
                              jsonb_build_object('amount_paise', p_amount_paise, 'mode', p_mode, 'receipt_no', v_rno));
  return jsonb_build_object('payment_id', pid, 'receipt_no', v_rno);
end $$;

create function public.reverse_payment(p_class uuid, p_payment uuid, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); orig public.payments%rowtype; rid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into orig from public.payments p where p.id = p_payment and p.class_id = p_class and p.kind = 'payment';
  if not found then raise exception 'payment not found' using errcode = 'P0002'; end if;
  insert into public.payments (class_id, enrollment_id, kind, amount_paise, mode, paid_on, receipt_no, reversal_of, note, created_by)
  values (p_class, orig.enrollment_id, 'reversal', orig.amount_paise, orig.mode, private.today_ist(),
          'REV-' || orig.receipt_no, orig.id, nullif(btrim(p_note), ''), uid)
  returning id into rid;
  perform private.write_audit(p_class, 'payment.reverse', 'payments', rid,
                              jsonb_build_object('reverses', orig.id, 'amount_paise', orig.amount_paise));
  return jsonb_build_object('reversal_id', rid);
end $$;

create function public.create_exam(p_batch uuid, p_name text, p_max numeric, p_held_on date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); cid uuid; xid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select b.class_id into cid from public.batches b where b.id = p_batch;
  if cid is null or not (private.is_owner(cid) or private.teacher_has_batch(cid, p_batch)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'invalid name' using errcode = '22023'; end if;
  if p_max is null or p_max <= 0 or p_max > 1000 then raise exception 'invalid maximum marks' using errcode = '22023'; end if;
  if p_held_on is null then raise exception 'date is required' using errcode = '22023'; end if;
  insert into public.exams (class_id, batch_id, name, max_marks, held_on, created_by)
  values (cid, p_batch, btrim(p_name), p_max, p_held_on, uid) returning id into xid;
  perform private.write_audit(cid, 'exam.create', 'exams', xid, '{}'::jsonb);
  return xid;
end $$;

-- entries: [{"enrollment_id": "...", "marks": 42.5}]  (marks may be null)
create function public.save_marks(p_exam uuid, p_entries jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid()); ex public.exams%rowtype; n int; e jsonb; eid uuid; m numeric; old_m numeric;
  had boolean; changed int := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into ex from public.exams x where x.id = p_exam and x.deleted_at is null;
  if not found or not (private.is_owner(ex.class_id) or private.teacher_has_batch(ex.class_id, ex.batch_id)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then raise exception 'entries must be a list' using errcode = '22023'; end if;
  n := jsonb_array_length(p_entries);
  if n < 1 or n > 200 then raise exception 'between 1 and 200 entries are allowed' using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(p_entries) loop
    eid := (e ->> 'enrollment_id')::uuid;
    m := case when jsonb_typeof(e -> 'marks') = 'null' or not (e ? 'marks') then null else (e ->> 'marks')::numeric end;
    if m is not null and (m < 0 or m > ex.max_marks) then raise exception 'marks out of range' using errcode = '22023'; end if;
    if not exists (select 1 from public.enrollments en
                   where en.id = eid and en.class_id = ex.class_id and en.batch_id = ex.batch_id
                     and en.status = 'active' and en.deleted_at is null) then
      raise exception 'student is not active in this batch' using errcode = '22023';
    end if;
    select k.marks_obtained, true into old_m, had from public.marks k where k.test_id = p_exam and k.enrollment_id = eid;
    if not coalesce(had, false) or old_m is distinct from m then
      insert into public.marks (class_id, batch_id, test_id, enrollment_id, marks_obtained, entered_by)
      values (ex.class_id, ex.batch_id, p_exam, eid, m, uid)
      on conflict (test_id, enrollment_id)
      do update set marks_obtained = excluded.marks_obtained, entered_by = excluded.entered_by, updated_at = now();
      perform private.write_audit(ex.class_id, 'marks.set', 'marks', eid,
                                  jsonb_build_object('exam', p_exam, 'from', old_m, 'to', m));
      changed := changed + 1;
    end if;
    had := false; old_m := null;
  end loop;
  return jsonb_build_object('status', 'saved', 'changed', changed);
end $$;

revoke all on function public.mark_attendance(uuid, date, jsonb)                          from public, anon;
revoke all on function public.record_payment(uuid, uuid, bigint, text, date, text)        from public, anon;
revoke all on function public.reverse_payment(uuid, uuid, text)                           from public, anon;
revoke all on function public.create_exam(uuid, text, numeric, date)                      from public, anon;
revoke all on function public.save_marks(uuid, jsonb)                                     from public, anon;
grant execute on function public.mark_attendance(uuid, date, jsonb)                       to authenticated;
grant execute on function public.record_payment(uuid, uuid, bigint, text, date, text)     to authenticated;
grant execute on function public.reverse_payment(uuid, uuid, text)                        to authenticated;
grant execute on function public.create_exam(uuid, text, numeric, date)                   to authenticated;
grant execute on function public.save_marks(uuid, jsonb)                                  to authenticated;

-- Soft delete goes through a function: a direct "set deleted_at" would fail, because the changed row
-- would no longer pass the SELECT policy (Postgres checks the new row against it).
create function public.delete_homework(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); h public.homework%rowtype;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into h from public.homework x where x.id = p_id and x.deleted_at is null;
  if not found or not (private.is_owner(h.class_id)
       or (h.created_by = uid and h.batch_id is not null and private.teacher_has_batch(h.class_id, h.batch_id))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.homework set deleted_at = now() where id = p_id;
  perform private.write_audit(h.class_id, 'homework.delete', 'homework', p_id, '{}'::jsonb);
end $$;

create function public.delete_announcement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); a public.announcements%rowtype;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into a from public.announcements x where x.id = p_id and x.deleted_at is null;
  if not found or not (private.is_owner(a.class_id)
       or (a.created_by = uid and a.batch_id is not null and private.teacher_has_batch(a.class_id, a.batch_id))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.announcements set deleted_at = now() where id = p_id;
  perform private.write_audit(a.class_id, 'announcement.delete', 'announcements', p_id, '{}'::jsonb);
end $$;

revoke all on function public.delete_homework(uuid)     from public, anon;
revoke all on function public.delete_announcement(uuid) from public, anon;
grant execute on function public.delete_homework(uuid)     to authenticated;
grant execute on function public.delete_announcement(uuid) to authenticated;
