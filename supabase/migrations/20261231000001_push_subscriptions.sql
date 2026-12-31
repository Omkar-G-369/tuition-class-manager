-- ClassPro v0.1, migration 8: push notification devices ("subscriptions").
-- Adds only NEW objects. No earlier migration is changed.
--
-- What is stored: for each phone/browser that agreed to notifications, three values the browser hands us:
--   endpoint   a secret web address at Google/Apple/Mozilla's push service. Posting a message there wakes the device.
--   p256dh +   two keys used to encrypt the message so only that device can read it.
--   auth_secret
-- Without the server's private VAPID key nobody can send to these, but we still treat them as secrets:
-- they are NEVER returned to a browser. Only server code asks for them, through the two functions below.
--
-- Privacy model:
--   * nobody writes the table directly. save_push_subscription() / remove_push_subscription() do it,
--     and they only ever touch the CALLER's own rows;
--   * a person may read only the harmless columns (id, user_id, created_at) of their own rows;
--   * recipients are found with two narrow functions, each tied to one purpose:
--       push_targets_owners(class)       a class member -> the owners of that class (not themselves)
--       push_targets_user(class, user)   an owner      -> one active member of their class
--     so a teacher can never list other teachers' devices.
--   * the table has no class_id because a device belongs to a person, not to a class (reviewed exception).
--
-- Known limits (on purpose):
--   * user_id is not a foreign key to auth.users, the same choice as members and profiles. Deleting an account
--     must therefore also delete its devices (part of the account-deletion feature, still to build).
--   * dead devices (the push service says "gone") are not pruned by other users, because that would let one
--     member switch off another member's notifications. They are replaced when that person turns notifications
--     on again, and each person keeps at most 10 devices.

create table public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  endpoint      text not null unique check (
    char_length(endpoint) between 20 and 2048 and endpoint ~ '^https://[^[:space:][:cntrl:]]+$'
  ),
  p256dh        text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth_secret   text not null check (auth_secret ~ '^[A-Za-z0-9_-]{16,32}$'),
  created_at    timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id, created_at desc);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated, service_role;

-- A signed-in person may see only the harmless columns of their own rows (to show "notifications are on").
grant select (id, user_id, created_at) on public.push_subscriptions to authenticated;
create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- save_push_subscription: turn notifications on for this device
-- If the same device (endpoint) was saved by another account before (a shared phone), it now belongs to
-- the account that is signed in, so the previous person stops receiving this device's notifications.
-- ---------------------------------------------------------------------------------------------
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;

  -- one save at a time per person, so the "at most 10" rule below cannot be beaten by parallel requests
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  -- clock_timestamp() (not now()) so that "newest" is exact even when several saves share one transaction
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_secret, created_at)
  values (uid, p_endpoint, p_p256dh, p_auth, clock_timestamp())
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth_secret = excluded.auth_secret,
        created_at = clock_timestamp();

  delete from public.push_subscriptions
   where id in (select s.id from public.push_subscriptions s
                 where s.user_id = uid order by s.created_at desc, s.id offset 10);
end $$;
revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- remove_push_subscription: turn notifications off for this device (also used when signing out)
-- Returns how many rows were removed: 1, or 0 when the endpoint is unknown or belongs to someone else.
-- ---------------------------------------------------------------------------------------------
create function public.remove_push_subscription(p_endpoint text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  n integer;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = uid;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.remove_push_subscription(text) from public, anon;
grant execute on function public.remove_push_subscription(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- push_targets_owners: devices of the OWNERS of a class, for events a member causes
-- (for example "attendance saved"). The caller must be an active member. The caller's own devices are left out.
-- ---------------------------------------------------------------------------------------------
create function public.push_targets_owners(p_class uuid)
returns table (id uuid, endpoint text, p256dh text, auth_secret text)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_member(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select s.id, s.endpoint, s.p256dh, s.auth_secret
      from public.push_subscriptions s
      join public.members m on m.user_id = s.user_id
     where m.class_id = p_class and m.role = 'owner' and m.removed_at is null
       and s.user_id <> uid;
end $$;
revoke all on function public.push_targets_owners(uuid) from public, anon;
grant execute on function public.push_targets_owners(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- push_targets_user: devices of ONE active member of a class, for the owner (for example "you were
-- given new batches"). Only an owner may call it. Someone who is not an active member gives zero rows.
-- ---------------------------------------------------------------------------------------------
create function public.push_targets_user(p_class uuid, p_user uuid)
returns table (id uuid, endpoint text, p256dh text, auth_secret text)
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not private.is_owner(p_class) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select s.id, s.endpoint, s.p256dh, s.auth_secret
      from public.push_subscriptions s
      join public.members m on m.user_id = s.user_id
     where m.class_id = p_class and m.user_id = p_user and m.removed_at is null;
end $$;
revoke all on function public.push_targets_user(uuid, uuid) from public, anon;
grant execute on function public.push_targets_user(uuid, uuid) to authenticated;
