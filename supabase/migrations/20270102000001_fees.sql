-- ClassPro v0.1, migration 11: fees, part 1 = what each student OWES (payments already exist).
-- Adds NEW tables, triggers and functions. Earlier migration FILES are not edited, but ONE earlier function
-- (record_payment) is replaced below with a stricter version (see section 6).
-- Design: docs/fees-design.md (approved by the owner of the project).
--
-- fee_charges is an append-only ledger, like payments: no update, no delete, a mistake is fixed with a reversal.
-- A row is a charge (student owes), a discount (student owes less) or a reversal (cancels one earlier row).
-- Balances are COMPUTED, never stored:
--     billed  = charges - discounts (a reversal undoes the row it points to)
--     paid    = payments - payment reversals
--     balance = billed - paid            (negative = paid in advance)
--     overdue = max(0, billed with due_on <= today (India) - paid)     (payments count against the oldest dues first)
--
-- Who can do what:
--   * only the OWNER adds or reverses charges, and only through the three functions below (no direct insert);
--   * the owner reads everything; a teacher reads only when the owner allowed it (teachers_can_view_fees) and only
--     for students the teacher can already see (their batches). Same rule as payments;
--   * removed (revoked) or deleted students cannot get new charges. Reversing an old charge is still allowed.
--
-- Error codes: 28000 not signed in, 42501 not allowed, 22023 bad input, P0002 student or charge not found,
--   23505 same charge already exists, 54000 too many charges in this class.

-- ---------------------------------------------------------------------------------------------
-- 1. The table
-- ---------------------------------------------------------------------------------------------
create table public.fee_charges (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes (id),
  enrollment_id uuid not null,
  kind          text not null check (kind in ('charge', 'discount', 'reversal')),
  title         text not null check (char_length(title) between 1 and 60),
  amount_paise  bigint not null check (amount_paise > 0 and amount_paise <= 100000000),
  due_on        date not null,
  reversal_of   uuid,
  reversed_kind text check (reversed_kind in ('charge', 'discount')),   -- only on reversals: what the reversed row was
  note          text check (char_length(note) <= 200),
  created_by    uuid not null,
  created_at    timestamptz not null default clock_timestamp(),
  -- +amount for a charge, -amount for a discount; a reversal is the opposite of the row it cancels
  signed_paise  bigint generated always as (
    case when kind = 'charge' then amount_paise
         when kind = 'discount' then -amount_paise
         when reversed_kind = 'charge' then -amount_paise
         else amount_paise end) stored,
  unique (class_id, id),
  foreign key (class_id, enrollment_id) references public.enrollments (class_id, id),
  foreign key (class_id, reversal_of)   references public.fee_charges (class_id, id),
  check ((kind = 'reversal') = (reversal_of is not null)),
  check ((kind = 'reversal') = (reversed_kind is not null))
);
create index fee_charges_enrollment_idx on public.fee_charges (class_id, enrollment_id, due_on);
create index fee_charges_due_idx        on public.fee_charges (class_id, due_on);
create index fee_charges_reversal_idx   on public.fee_charges (class_id, reversal_of);
create unique index fee_charges_one_reversal_idx on public.fee_charges (reversal_of) where kind = 'reversal';

create trigger fee_charges_no_change before update or delete on public.fee_charges
  for each row execute function private.reject_change();
create trigger fee_charges_no_truncate before truncate on public.fee_charges
  for each statement execute function private.reject_change();

-- ---------------------------------------------------------------------------------------------
-- 2. Guard: the rules that must hold for EVERY insert, whoever writes it
-- ---------------------------------------------------------------------------------------------
create function private.guard_fee_charge() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t public.fee_charges%rowtype; st text; gone timestamptz;
begin
  -- owner first: a non-owner learns nothing (this trigger runs before row security)
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- one fee write at a time per class: the duplicate and the limit checks below cannot race
  perform 1 from public.classes c where c.id = new.class_id for update;

  if new.kind = 'reversal' then
    select * into t from public.fee_charges x where x.class_id = new.class_id and x.id = new.reversal_of;
    if not found then raise exception 'charge not found' using errcode = 'P0002'; end if;
    if t.kind = 'reversal' or t.enrollment_id <> new.enrollment_id or t.amount_paise <> new.amount_paise
       or t.due_on <> new.due_on or t.title <> new.title or t.kind <> new.reversed_kind then
      raise exception 'a reversal must match the row it cancels' using errcode = '22023';
    end if;
    return new;
  end if;

  select e.status, e.deleted_at into st, gone from public.enrollments e
   where e.class_id = new.class_id and e.id = new.enrollment_id;
  if not found or gone is not null or st = 'revoked' then
    raise exception 'student not found' using errcode = 'P0002';
  end if;
  -- the same title on the same due date for the same student is a double tap, unless the first one was reversed
  if exists (
    select 1 from public.fee_charges x
     where x.class_id = new.class_id and x.enrollment_id = new.enrollment_id and x.kind = new.kind
       and lower(x.title) = lower(new.title) and x.due_on = new.due_on
       and not exists (select 1 from public.fee_charges r where r.class_id = x.class_id and r.reversal_of = x.id)) then
    raise exception 'this charge already exists' using errcode = '23505';
  end if;
  if (select count(*) from public.fee_charges x where x.class_id = new.class_id) >= 5000 then
    raise exception 'too many fee rows in this class' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger fee_charges_guard before insert on public.fee_charges
  for each row execute function private.guard_fee_charge();

-- ---------------------------------------------------------------------------------------------
-- 3. Row security: read only, same rule as payments
-- ---------------------------------------------------------------------------------------------
alter table public.fee_charges enable row level security;
revoke all on public.fee_charges from anon, authenticated, service_role;
grant select on public.fee_charges to authenticated;
create policy fee_charges_select on public.fee_charges for select to authenticated using (
  private.is_owner(class_id)
  or ( private.fees_visible_to_teachers(class_id)
       and exists (select 1 from public.enrollments e
                   where e.id = fee_charges.enrollment_id and e.class_id = fee_charges.class_id) )
);

-- ---------------------------------------------------------------------------------------------
-- 4. Owner functions (write)
-- ---------------------------------------------------------------------------------------------
-- p_items: [{"title": "Installment 1", "amount_paise": 1500000, "due_on": "2027-02-05"}, ...]  (1 to 24 items)
-- p_kind: 'charge' or 'discount'. All or none.
create function public.add_fee_charges(p_class uuid, p_enrollment uuid, p_kind text, p_items jsonb, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid()); today date := private.today_ist();
  item jsonb; n int := 0; v_title text; v_amount bigint; v_due date; v_note text; cid uuid; total bigint := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_class is null or not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_enrollment is null or p_kind is null or p_kind not in ('charge', 'discount') then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 24 then
    raise exception 'items must be a list of 1 to 24' using errcode = '22023';
  end if;
  v_note := nullif(btrim(p_note), '');
  if v_note is not null and char_length(v_note) > 200 then raise exception 'note too long' using errcode = '22023'; end if;

  for item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item) is distinct from 'object'
       or (select count(*) from jsonb_object_keys(item)) <> 3
       or not (item ? 'title' and item ? 'amount_paise' and item ? 'due_on')
       or jsonb_typeof(item -> 'title') <> 'string' or jsonb_typeof(item -> 'amount_paise') <> 'number'
       or jsonb_typeof(item -> 'due_on') <> 'string' then
      raise exception 'invalid item' using errcode = '22023';
    end if;
    v_title := btrim(item ->> 'title');
    if char_length(v_title) not between 1 and 60 then raise exception 'invalid title' using errcode = '22023'; end if;
    -- whole paise only: a decimal point or exponent in the number is refused
    if (item ->> 'amount_paise') !~ '^[0-9]{1,9}$' then raise exception 'invalid amount' using errcode = '22023'; end if;
    v_amount := (item ->> 'amount_paise')::bigint;
    if v_amount < 1 or v_amount > 100000000 then raise exception 'invalid amount' using errcode = '22023'; end if;
    if (item ->> 'due_on') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'invalid date' using errcode = '22023'; end if;
    begin
      v_due := (item ->> 'due_on')::date;
    exception when others then
      raise exception 'invalid date' using errcode = '22023';
    end;
    if v_due < today - 730 or v_due > today + 1095 then raise exception 'date out of range' using errcode = '22023'; end if;

    -- one insert per item (not one big insert): the guard then sees the items before it, so the same item twice is caught
    insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, note, created_by)
    values (p_class, p_enrollment, p_kind, v_title, v_amount, v_due, v_note, uid);
    n := n + 1; total := total + v_amount;
  end loop;
  perform private.write_audit(p_class, 'fee.' || p_kind, 'fee_charges', null,
                              jsonb_build_object('enrollment_id', p_enrollment, 'count', n, 'total_paise', total));
  return jsonb_build_object('count', n);
end $$;

-- One charge for every ACTIVE student of a batch (for example the monthly fee). All or none.
create function public.add_batch_charges(p_class uuid, p_batch uuid, p_title text, p_amount_paise bigint, p_due_on date)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid()); today date := private.today_ist();
  v_title text := btrim(p_title); r record; n int := 0;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_class is null or not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_batch is null or v_title is null or char_length(v_title) not between 1 and 60
     or p_amount_paise is null or p_amount_paise < 1 or p_amount_paise > 100000000
     or p_due_on is null or p_due_on < today - 730 or p_due_on > today + 1095 then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not exists (select 1 from public.batches b where b.class_id = p_class and b.id = p_batch and b.archived_at is null) then
    raise exception 'batch not found' using errcode = 'P0002';
  end if;
  if (select count(*) from public.enrollments e
       where e.class_id = p_class and e.batch_id = p_batch and e.status = 'active' and e.deleted_at is null) > 200 then
    raise exception 'too many students for one call' using errcode = '54000';
  end if;
  for r in select e.id from public.enrollments e
            where e.class_id = p_class and e.batch_id = p_batch and e.status = 'active' and e.deleted_at is null
            order by e.id loop
    insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, created_by)
    values (p_class, r.id, 'charge', v_title, p_amount_paise, p_due_on, uid);
    n := n + 1;
  end loop;
  perform private.write_audit(p_class, 'fee.batch_charge', 'batches', p_batch,
                              jsonb_build_object('count', n, 'amount_paise', p_amount_paise));
  return jsonb_build_object('count', n);
end $$;

create function public.reverse_fee_charge(p_class uuid, p_charge uuid, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); orig public.fee_charges%rowtype; rid uuid; v_note text := nullif(btrim(p_note), '');
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_class is null or not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_note is not null and char_length(v_note) > 200 then raise exception 'note too long' using errcode = '22023'; end if;
  select * into orig from public.fee_charges f
   where f.class_id = p_class and f.id = p_charge and f.kind in ('charge', 'discount');
  if not found then raise exception 'charge not found' using errcode = 'P0002'; end if;
  insert into public.fee_charges (class_id, enrollment_id, kind, title, amount_paise, due_on, reversal_of, reversed_kind, note, created_by)
  values (p_class, orig.enrollment_id, 'reversal', orig.title, orig.amount_paise, orig.due_on, orig.id, orig.kind, v_note, uid)
  returning id into rid;   -- a second reversal of the same row hits the unique index (23505)
  perform private.write_audit(p_class, 'fee.reverse', 'fee_charges', rid,
                              jsonb_build_object('reverses', orig.id, 'amount_paise', orig.amount_paise));
  return jsonb_build_object('reversal_id', rid);
end $$;

-- ---------------------------------------------------------------------------------------------
-- 5. Read functions. SECURITY INVOKER: they run with the CALLER's rights, so row security applies on top.
--    On top of that each one refuses people who may not see fees at all (a teacher when the setting is off would
--    otherwise see "0" everywhere, which looks like "paid" and is wrong).
-- ---------------------------------------------------------------------------------------------
create function private.fee_rows(p_class uuid, p_batch uuid, p_ids uuid[])
returns table (enrollment_id uuid, display_name text, batch_id uuid, billed_paise bigint, paid_paise bigint,
               overdue_paise bigint, month_paid_paise bigint)
language sql stable security invoker set search_path = '' as $$
  with today as (select (now() at time zone 'Asia/Kolkata')::date d),
  e as (
    select en.id, en.display_name, en.batch_id from public.enrollments en
     where en.class_id = p_class and en.deleted_at is null and en.status <> 'revoked'
       and (p_batch is null or en.batch_id = p_batch)
       and (p_ids is null or en.id = any (p_ids))),
  c as (
    select f.enrollment_id, sum(f.signed_paise) as billed,
           sum(f.signed_paise) filter (where f.due_on <= (select d from today)) as due_now
      from public.fee_charges f where f.class_id = p_class group by f.enrollment_id),
  p as (
    select y.enrollment_id,
           sum(case y.kind when 'payment' then y.amount_paise else -y.amount_paise end) as paid,
           sum(case y.kind when 'payment' then y.amount_paise else -y.amount_paise end)
             filter (where y.paid_on >= date_trunc('month', (select d from today))::date) as month_paid
      from public.payments y where y.class_id = p_class group by y.enrollment_id)
  select e.id, e.display_name, e.batch_id,
         coalesce(c.billed, 0)::bigint,
         coalesce(p.paid, 0)::bigint,
         greatest(0, coalesce(c.due_now, 0) - coalesce(p.paid, 0))::bigint,
         coalesce(p.month_paid, 0)::bigint
    from e left join c on c.enrollment_id = e.id left join p on p.enrollment_id = e.id;
$$;

create function private.can_see_fees(p_class uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select p_class is not null and (private.is_owner(p_class) or (private.is_member(p_class) and private.fees_visible_to_teachers(p_class)));
$$;

-- one row per student: billed, paid, balance, overdue (max 100 ids)
create function public.get_fee_summary(p_class uuid, p_enrollments uuid[])
returns table (enrollment_id uuid, billed_paise bigint, paid_paise bigint, balance_paise bigint, overdue_paise bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_enrollments is null or cardinality(p_enrollments) not between 1 and 100 then
    raise exception 'between 1 and 100 students' using errcode = '22023';
  end if;
  if not private.can_see_fees(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select r.enrollment_id, r.billed_paise, r.paid_paise, r.billed_paise - r.paid_paise, r.overdue_paise
      from private.fee_rows(p_class, null, p_enrollments) r;
end $$;

-- the Fees tab list: students with a balance, worst first, 1 to 50 per page
create function public.list_fee_balances(p_class uuid, p_batch uuid default null, p_overdue_only boolean default false,
                                         p_limit int default 25, p_offset int default 0)
returns table (enrollment_id uuid, display_name text, batch_id uuid, billed_paise bigint, paid_paise bigint,
               balance_paise bigint, overdue_paise bigint, total_count bigint)
language plpgsql stable security invoker set search_path = '' as $$
#variable_conflict use_column
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_limit is null or p_offset is null or p_limit not between 1 and 50 or p_offset not between 0 and 100000 then
    raise exception 'invalid page' using errcode = '22023';
  end if;
  if not private.can_see_fees(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select r.enrollment_id, r.display_name, r.batch_id, r.billed_paise, r.paid_paise,
           r.billed_paise - r.paid_paise, r.overdue_paise, count(*) over ()
      from private.fee_rows(p_class, p_batch, null) r
     where (not coalesce(p_overdue_only, false) or r.overdue_paise > 0)
     order by r.overdue_paise desc, (r.billed_paise - r.paid_paise) desc, r.display_name, r.enrollment_id
     limit p_limit offset p_offset;
end $$;

-- the numbers at the top of the Fees tab (students the caller can see, not removed ones)
create function public.get_fee_overview(p_class uuid, p_batch uuid default null)
returns table (students bigint, billed_paise bigint, paid_paise bigint, balance_paise bigint, overdue_paise bigint,
               overdue_students bigint, collected_this_month_paise bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.can_see_fees(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select count(*)::bigint,
           coalesce(sum(r.billed_paise), 0)::bigint,
           coalesce(sum(r.paid_paise), 0)::bigint,
           coalesce(sum(r.billed_paise - r.paid_paise), 0)::bigint,
           coalesce(sum(r.overdue_paise), 0)::bigint,
           count(*) filter (where r.overdue_paise > 0)::bigint,
           coalesce(sum(r.month_paid_paise), 0)::bigint
      from private.fee_rows(p_class, p_batch, null) r;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 6. record_payment, stricter: a removed (revoked) student cannot receive a NEW payment.
--    Same signature and same behaviour otherwise (this replaces the function from migration 2).
-- ---------------------------------------------------------------------------------------------
create or replace function public.record_payment(p_class uuid, p_enrollment uuid, p_amount_paise bigint,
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
  if not exists (select 1 from public.enrollments e
                  where e.id = p_enrollment and e.class_id = p_class and e.deleted_at is null and e.status <> 'revoked') then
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

-- ---------------------------------------------------------------------------------------------
-- 7. Grants
-- ---------------------------------------------------------------------------------------------
revoke all on function public.add_fee_charges(uuid, uuid, text, jsonb, text)                          from public, anon;
revoke all on function public.add_batch_charges(uuid, uuid, text, bigint, date)                       from public, anon;
revoke all on function public.reverse_fee_charge(uuid, uuid, text)                                    from public, anon;
revoke all on function public.get_fee_summary(uuid, uuid[])                                           from public, anon;
revoke all on function public.list_fee_balances(uuid, uuid, boolean, int, int)                        from public, anon;
revoke all on function public.get_fee_overview(uuid, uuid)                                            from public, anon;
revoke all on function private.fee_rows(uuid, uuid, uuid[])                                           from public, anon;
revoke all on function private.can_see_fees(uuid)                                                     from public, anon;
grant execute on function public.add_fee_charges(uuid, uuid, text, jsonb, text)                       to authenticated;
grant execute on function public.add_batch_charges(uuid, uuid, text, bigint, date)                    to authenticated;
grant execute on function public.reverse_fee_charge(uuid, uuid, text)                                 to authenticated;
grant execute on function public.get_fee_summary(uuid, uuid[])                                        to authenticated;
grant execute on function public.list_fee_balances(uuid, uuid, boolean, int, int)                     to authenticated;
grant execute on function public.get_fee_overview(uuid, uuid)                                         to authenticated;
grant execute on function private.fee_rows(uuid, uuid, uuid[])                                        to authenticated;
grant execute on function private.can_see_fees(uuid)                                                  to authenticated;
