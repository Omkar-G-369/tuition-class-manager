-- ClassPro v0.1, migration 7: the owner decides what teachers can see of a student's parent.
--
--   class_settings.teacher_parent_details:
--     'hidden'          teachers see no parent details (the default, also for existing classes)
--     'name_only'       teachers see the parent's name
--     'name_and_phone'  teachers see the parent's name and phone
--   The owner always sees everything. Teachers can never change parent details.
--
-- HOW IT IS ENFORCED
-- A table privilege is the same for every signed-in person, so a setting cannot be applied to a column. So:
--   * the parent columns (parent_name, parent_phone) and the two helper columns made from them (name_norm,
--     parent_phone_norm) are no longer readable by ANY signed-in user directly, owners included;
--   * every read of them goes through get_parent_contacts(), which decides by role and setting.
--   Writing is unchanged: the owner still edits parent details with the existing update grant, and
--   create_class_student / revoke_enrollment / the duplicate check keep working (they run with definer rights).
--   A signed-in user who runs "select parent_phone from enrollments" now gets "permission denied", on purpose.
--
-- App change needed: any query that selects parent_name, parent_phone or "*" from enrollments must be changed.
-- Migrations 1 to 6 are not edited.

alter table public.class_settings
  add column teacher_parent_details text not null default 'hidden'
  check (teacher_parent_details in ('hidden', 'name_only', 'name_and_phone'));
grant update (teacher_parent_details) on public.class_settings to authenticated;  -- the owner-only update policy applies

-- Changing this setting is itself recorded (the values are not personal data).
create function private.class_settings_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.teacher_parent_details is distinct from old.teacher_parent_details then
    perform private.write_audit(old.class_id, 'settings.parent_details', 'class_settings', null,
                                jsonb_build_object('from', old.teacher_parent_details, 'to', new.teacher_parent_details));
  end if;
  return new;
end $$;
create trigger class_settings_audit after update on public.class_settings
  for each row execute function private.class_settings_audit();

-- ---------------------------------------------------------------------------------------------
-- Column-level lock on the parent columns
-- ---------------------------------------------------------------------------------------------
revoke select on public.enrollments from authenticated;
grant select (id, class_id, student_id, batch_id, group_id, display_name, status, source,
              consent_by, consent_at, consent_text_version, created_by, created_at, deleted_at)
  on public.enrollments to authenticated;

-- ---------------------------------------------------------------------------------------------
-- get_parent_contacts: the only way to read parent details
-- Returns one row per student the caller may see. Fields the caller may not see are NULL.
-- ---------------------------------------------------------------------------------------------
create function public.get_parent_contacts(p_class uuid, p_enrollments uuid[])
returns table (enrollment_id uuid, parent_name text, parent_phone text)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  is_own boolean; lvl text;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_member(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_enrollments is null or cardinality(p_enrollments) > 100 then
    raise exception 'between 0 and 100 students at a time' using errcode = '22023';
  end if;
  is_own := private.is_owner(p_class);
  select s.teacher_parent_details into lvl from public.class_settings s where s.class_id = p_class;
  lvl := case when is_own then 'name_and_phone' else coalesce(lvl, 'hidden') end;

  return query
    select e.id,
           case when lvl in ('name_only', 'name_and_phone') then e.parent_name end,
           case when lvl = 'name_and_phone' then e.parent_phone end
      from public.enrollments e
     where e.class_id = p_class and e.id = any (p_enrollments) and e.deleted_at is null
       and (is_own or private.teacher_has_batch(p_class, e.batch_id));
end $$;

revoke all on function public.get_parent_contacts(uuid, uuid[]) from public, anon;
grant execute on function public.get_parent_contacts(uuid, uuid[]) to authenticated;
