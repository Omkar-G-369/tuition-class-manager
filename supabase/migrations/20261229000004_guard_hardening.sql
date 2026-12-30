-- ClassPro v0.1, migration 6: harden the two guard triggers added in migrations 4 and 5.
-- Migrations 4 and 5 are NOT edited. "create or replace" keeps the triggers and the permissions.
--
--   1. A BEFORE trigger runs BEFORE row-level security checks the new row. The guards read other rows with
--      definer rights, so a signed-in STRANGER who knew a class id and a batch id could insert a row and learn
--      from the error ("sessions overlap", "too many sessions", "too many groups") something about another
--      class's sessions or groups. Now a non-owner is refused first, with the same answer every time.
--      (auth.uid() is null only for migrations and the table owner, which are not subject to this.)
--   2. Two requests at the same moment could both pass a count or overlap check, because neither could see the
--      other's uncommitted row. Now each guard takes a row lock first, so changes are applied one at a time:
--      sessions lock their batch row, groups lock their class row.
--
-- Found by an independent review of migration 5, then reproduced here before fixing:
--   * two concurrent inserts of 10:00-11:00 and 10:30-11:30 on one weekday were BOTH saved;
--   * a stranger got 23P01 "sessions overlap" for a taken time and "forbidden" for a free time.
-- Known remaining limit (owner-only, very unlikely): archiving a group in the same instant that another request
-- moves a student into it can leave that one student on an archived group. The owner can reassign them.

create or replace function private.batch_sessions_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- one change at a time per batch
  perform 1 from public.batches b where b.class_id = new.class_id and b.id = new.batch_id for update;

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

create or replace function private.student_groups_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_owner(new.class_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- one change at a time per class
  perform 1 from public.classes c where c.id = new.class_id for update;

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
