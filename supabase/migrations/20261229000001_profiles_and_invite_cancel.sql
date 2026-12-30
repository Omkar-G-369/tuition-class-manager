-- ClassPro v0.1, migration 3: staff profiles (name, phone, email) and cancelling a teacher invitation.
-- Adds only NEW objects. Migrations 1 and 2 are not changed.
--
-- Privacy model for staff contact details:
--   * a person reads and edits their OWN profile;
--   * an OWNER reads the profile of each ACTIVE member of a class they own (that is how the owner gets a
--     teacher's name, phone and email);
--   * a teacher reads nobody else's profile, not even the owner's or another teacher's;
--   * a removed teacher's profile stops being visible to the old owner;
--   * nobody can write the table directly. Only set_my_profile() writes it, and it takes the email from
--     the verified sign-in account (auth.users), never from the caller, so an email cannot be faked.

-- ---------------------------------------------------------------------------------------------
-- Table
-- user_id is deliberately not a foreign key to auth.users, the same choice as members.user_id.
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  user_id      uuid primary key,
  display_name text not null check (
    char_length(display_name) between 1 and 80
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  phone        text check (phone ~ '^[0-9+() -]{7,20}$'),
  email        text not null check (email = lower(email) and char_length(email) between 5 and 254),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Who may read which profile
-- ---------------------------------------------------------------------------------------------
create function private.is_owner_of_member(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select uid is not null and exists (
    select 1
      from public.members me
      join public.members them on them.class_id = me.class_id
     where me.user_id = (select auth.uid()) and me.role = 'owner' and me.removed_at is null
       and them.user_id = uid and them.removed_at is null);
$$;
revoke all on function private.is_owner_of_member(uuid) from public, anon;
grant execute on function private.is_owner_of_member(uuid) to authenticated;

grant select on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_owner_of_member(user_id));

-- ---------------------------------------------------------------------------------------------
-- set_my_profile: the only way to write a profile
-- ---------------------------------------------------------------------------------------------
create function public.set_my_profile(p_name text, p_phone text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  u_email text; u_confirmed timestamptz;
  nm text := btrim(coalesce(p_name, ''));
  ph text := nullif(btrim(coalesce(p_phone, '')), '');
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select lower(u.email), u.email_confirmed_at into u_email, u_confirmed from auth.users u where u.id = uid;
  if u_email is null or u_confirmed is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if char_length(nm) not between 1 and 80 or nm ~ '[[:cntrl:]]' then
    raise exception 'invalid name' using errcode = '22023';
  end if;
  if ph is not null and ph !~ '^[0-9+() -]{7,20}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;
  insert into public.profiles (user_id, display_name, phone, email)
  values (uid, nm, ph, u_email)
  on conflict (user_id) do update
    set display_name = excluded.display_name, phone = excluded.phone, email = excluded.email, updated_at = now();
end $$;

-- ---------------------------------------------------------------------------------------------
-- revoke_teacher_invite: an owner cancels an invitation that has not been used
-- ---------------------------------------------------------------------------------------------
create function public.revoke_teacher_invite(p_class uuid, p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.teacher_invites set revoked_at = now()
   where id = p_invite and class_id = p_class and used_at is null and revoked_at is null;
  -- same answer for: no such invite, another class's invite, already used, already cancelled
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform private.write_audit(p_class, 'invite.revoke', 'teacher_invites', p_invite, '{}'::jsonb);
end $$;

revoke all on function public.set_my_profile(text, text)          from public, anon;
revoke all on function public.revoke_teacher_invite(uuid, uuid)   from public, anon;
grant execute on function public.set_my_profile(text, text)        to authenticated;
grant execute on function public.revoke_teacher_invite(uuid, uuid) to authenticated;
