-- ClassPro v0.1, migration 10: which push notifications a person wants.
-- New table + two new functions. It also REPLACES the two recipient functions from migration 8, because they
-- must now respect these choices (same names, one new argument: the kind of event).
--
-- Events:
--   attendance_saved   a teacher saved attendance            -> the class owners
--   teacher_joined     a teacher accepted an invitation      -> the class owners
--   assigned_to_you    batches or timetable changed for you  -> that teacher
-- A person who never chose anything gets every event (no row = all on). The choice belongs to the PERSON,
-- not to one class, so the table has no class_id (reviewed exception, like profiles and push_subscriptions).
--
-- Breaking change for the app: push_targets_owners(uuid) and push_targets_user(uuid, uuid) no longer exist.
-- They are removed (not kept) on purpose: an old one-argument copy would ignore the choices.

create table public.push_preferences (
  user_id          uuid primary key,
  attendance_saved boolean not null default true,
  teacher_joined   boolean not null default true,
  assigned_to_you  boolean not null default true,
  updated_at       timestamptz not null default now()
);
alter table public.push_preferences enable row level security;
revoke all on public.push_preferences from anon, authenticated, service_role;
grant select (user_id, attendance_saved, teacher_joined, assigned_to_you) on public.push_preferences to authenticated;
create policy push_preferences_select on public.push_preferences for select to authenticated
  using (user_id = (select auth.uid()));

-- the only way to write it: always the caller's own row
create function public.set_push_preferences(p_attendance boolean, p_joined boolean, p_assigned boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_attendance is null or p_joined is null or p_assigned is null then
    raise exception 'invalid preferences' using errcode = '22023';
  end if;
  insert into public.push_preferences (user_id, attendance_saved, teacher_joined, assigned_to_you, updated_at)
  values (uid, p_attendance, p_joined, p_assigned, now())
  on conflict (user_id) do update
    set attendance_saved = excluded.attendance_saved, teacher_joined = excluded.teacher_joined,
        assigned_to_you = excluded.assigned_to_you, updated_at = now();
end $$;
revoke all on function public.set_push_preferences(boolean, boolean, boolean) from public, anon;
grant execute on function public.set_push_preferences(boolean, boolean, boolean) to authenticated;

-- recipients, now per event --------------------------------------------------------------------
drop function public.push_targets_owners(uuid);
drop function public.push_targets_user(uuid, uuid);

create function public.push_targets_owners(p_class uuid, p_event text)
returns table (id uuid, endpoint text, p256dh text, auth_secret text)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_member(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_event is null or p_event not in ('attendance_saved', 'teacher_joined') then
    raise exception 'unknown event' using errcode = '22023';
  end if;
  return query
    select s.id, s.endpoint, s.p256dh, s.auth_secret
      from public.push_subscriptions s
      join public.members m on m.user_id = s.user_id
      left join public.push_preferences pr on pr.user_id = s.user_id
     where m.class_id = p_class and m.role = 'owner' and m.removed_at is null
       and s.user_id <> uid
       and case p_event when 'attendance_saved' then coalesce(pr.attendance_saved, true)
                        else coalesce(pr.teacher_joined, true) end;
end $$;
revoke all on function public.push_targets_owners(uuid, text) from public, anon;
grant execute on function public.push_targets_owners(uuid, text) to authenticated;

create function public.push_targets_user(p_class uuid, p_user uuid, p_event text)
returns table (id uuid, endpoint text, p256dh text, auth_secret text)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_event is null or p_event <> 'assigned_to_you' then
    raise exception 'unknown event' using errcode = '22023';
  end if;
  return query
    select s.id, s.endpoint, s.p256dh, s.auth_secret
      from public.push_subscriptions s
      join public.members m on m.user_id = s.user_id
      left join public.push_preferences pr on pr.user_id = s.user_id
     where m.class_id = p_class and m.user_id = p_user and m.removed_at is null
       and s.user_id <> uid
       and coalesce(pr.assigned_to_you, true);
end $$;
revoke all on function public.push_targets_user(uuid, uuid, text) from public, anon;
grant execute on function public.push_targets_user(uuid, uuid, text) to authenticated;
