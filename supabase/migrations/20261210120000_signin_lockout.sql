-- JMSURF sign-in standard (2026-12-10): lock the ACCOUNT, never the network.
--
-- GoTrue calls hook_password_verification_attempt on every password check and
-- hook_mfa_verification_attempt on every authenticator-code check, so the lock
-- holds for the sign-in pages AND for direct API calls (the browser talks to
-- GoTrue itself). Rules:
--   * 5 wrong passwords / codes within 15 minutes -> the account is paused 15 minutes.
--   * When the pause ends the count starts again from 0.
--   * A right password clears the count. Forgot-password requests never count.
--   * Unknown accounts are counted by the typed identifier (auth_signin_failed),
--     so the pause message looks the same whether or not the account exists.
--   * Changing or resetting the password unlocks the account at once
--     (trigger on auth.users) and queues a "password changed" email.
--   * Demo logins are never paused.
--   * The hooks never block every login: any error inside them returns
--     "continue", which leaves GoTrue's own password / code check in charge.
-- Anonymous callers can only read the status, or count failures for an
-- identifier that has NO account, so nobody can pause someone else's account.

create table if not exists public.auth_signin_locks (
  key text primary key,                 -- 'u:<user id>' for real accounts, 'e:<email>' / 'p:<phone digits>' otherwise
  fails integer not null default 0,
  first_fail_at timestamptz,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists auth_signin_locks_updated_idx on public.auth_signin_locks (updated_at);
alter table public.auth_signin_locks enable row level security;
revoke all on public.auth_signin_locks from public, anon, authenticated;
grant all on public.auth_signin_locks to service_role;

-- Emails the app server sends (pause notice once per pause, password changed).
create table if not exists public.auth_signin_notices (
  id bigserial primary key,
  user_id uuid,
  email text,
  kind text not null check (kind in ('locked', 'password_changed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  tries integer not null default 0,
  last_error text
);
create index if not exists auth_signin_notices_pending_idx on public.auth_signin_notices (created_at) where sent_at is null;
alter table public.auth_signin_notices enable row level security;
revoke all on public.auth_signin_notices from public, anon, authenticated;
grant all on public.auth_signin_notices to service_role;
grant usage, select on sequence public.auth_signin_notices_id_seq to service_role;

-- Reset-link sends, for the 3 per account per hour limit.
create table if not exists public.auth_reset_sends (
  id bigserial primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_reset_sends_key_idx on public.auth_reset_sends (key, created_at desc);
alter table public.auth_reset_sends enable row level security;
revoke all on public.auth_reset_sends from public, anon, authenticated;
grant all on public.auth_reset_sends to service_role;

-- Typed identifier -> lock key. Email of a real account -> its user id.
create or replace function public.auth_signin_key(_identifier text)
returns text
language plpgsql
stable
security definer
set search_path to 'public', 'auth'
as $$
declare
  v text := lower(btrim(coalesce(_identifier, '')));
  v_id uuid;
  d text;
begin
  if v = '' then return null; end if;
  if position('@' in v) > 0 then
    select id into v_id from auth.users where lower(email) = v limit 1;
    if v_id is not null then return 'u:' || v_id::text; end if;
    return 'e:' || left(v, 254);
  end if;
  d := regexp_replace(v, '\D', '', 'g');
  if d = '' then return 'n:' || left(v, 120); end if;
  if length(d) = 10 and left(d, 1) = '0' then d := '254' || substr(d, 2);
  elsif length(d) = 9 then d := '254' || d; end if;
  select id into v_id from auth.users where phone = d limit 1;
  if v_id is not null then return 'u:' || v_id::text; end if;
  return 'p:' || left(d, 20);
end;
$$;

create or replace function public.auth_signin_is_demo(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'auth'
as $$
  select exists (
    select 1 from auth.users u
    where u.id = _user_id
      and (lower(coalesce(u.email, '')) like 'demo@%'
           or coalesce(u.raw_app_meta_data ->> 'demo', '') = 'true')
  );
$$;

-- Status of one key: {locked, retry_after_seconds}.
create or replace function public.auth_signin_key_status(_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_until timestamptz;
begin
  if _key is null then return jsonb_build_object('locked', false); end if;
  select locked_until into v_until from public.auth_signin_locks where key = _key;
  if v_until is not null and v_until > now() then
    return jsonb_build_object('locked', true, 'locked_until', v_until,
      'retry_after_seconds', ceil(extract(epoch from (v_until - now())))::int);
  end if;
  return jsonb_build_object('locked', false);
end;
$$;

-- One wrong attempt on a key. Returns true when this attempt started a pause.
create or replace function public.auth_signin_fail(_key text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r public.auth_signin_locks%rowtype;
begin
  if _key is null then return false; end if;
  -- keep the table small: forget keys untouched for a day
  delete from public.auth_signin_locks where updated_at < now() - interval '1 day';

  insert into public.auth_signin_locks as l (key, fails, first_fail_at, updated_at)
  values (_key, 0, now(), now())
  on conflict (key) do nothing;

  select * into r from public.auth_signin_locks where key = _key for update;
  if r.locked_until is not null and r.locked_until > now() then
    return false;                                   -- already paused: do not extend
  end if;
  if (r.locked_until is not null and r.locked_until <= now())
     or r.first_fail_at is null
     or r.first_fail_at < now() - interval '15 minutes' then
    r.fails := 0;                                   -- pause over / window over: start from 0
    r.first_fail_at := now();
    r.locked_until := null;
  end if;
  r.fails := r.fails + 1;
  if r.fails >= 5 then
    r.locked_until := now() + interval '15 minutes';
  end if;
  update public.auth_signin_locks
     set fails = r.fails, first_fail_at = r.first_fail_at, locked_until = r.locked_until, updated_at = now()
   where key = _key;
  return r.locked_until is not null;
end;
$$;

create or replace function public.auth_signin_lock_message()
returns text
language sql
immutable
as $$ select 'Too many wrong attempts. Try again in 15 minutes, or reset your password now.'::text $$;

-- Shared body of both GoTrue hooks.
create or replace function public.auth_signin_hook_decide(_user_id uuid, _valid boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'auth'
as $$
declare
  v_key text;
  v_email text;
begin
  if _user_id is null or public.auth_signin_is_demo(_user_id) then
    return jsonb_build_object('decision', 'continue');
  end if;
  v_key := 'u:' || _user_id::text;
  if coalesce((public.auth_signin_key_status(v_key) ->> 'locked')::boolean, false) then
    return jsonb_build_object('decision', 'reject', 'message', public.auth_signin_lock_message(), 'should_logout_user', false);
  end if;
  if _valid then
    delete from public.auth_signin_locks where key = v_key;
    return jsonb_build_object('decision', 'continue');
  end if;
  if public.auth_signin_fail(v_key) then
    select email into v_email from auth.users where id = _user_id;
    if v_email is not null and v_email <> '' then
      insert into public.auth_signin_notices (user_id, email, kind) values (_user_id, lower(v_email), 'locked');
    end if;
    return jsonb_build_object('decision', 'reject', 'message', public.auth_signin_lock_message(), 'should_logout_user', false);
  end if;
  return jsonb_build_object('decision', 'continue');
end;
$$;

create or replace function public.hook_password_verification_attempt(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  return public.auth_signin_hook_decide((event ->> 'user_id')::uuid, coalesce((event ->> 'valid')::boolean, false));
exception when others then
  return jsonb_build_object('decision', 'continue');   -- never block every login
end;
$$;

create or replace function public.hook_mfa_verification_attempt(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  return public.auth_signin_hook_decide((event ->> 'user_id')::uuid, coalesce((event ->> 'valid')::boolean, false));
exception when others then
  return jsonb_build_object('decision', 'continue');
end;
$$;

-- Browser: status for a typed email / phone (read only).
create or replace function public.auth_signin_status(_identifier text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  return public.auth_signin_key_status(public.auth_signin_key(_identifier));
end;
$$;

-- Browser: a sign-in with this identifier just failed. Counts only identifiers
-- WITHOUT an account (real accounts are counted by the GoTrue hook), so it can
-- never pause someone else's account.
create or replace function public.auth_signin_failed(_identifier text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_key text := public.auth_signin_key(_identifier);
begin
  if v_key is null then return jsonb_build_object('locked', false); end if;
  if left(v_key, 2) <> 'u:' then
    perform public.auth_signin_fail(v_key);
  end if;
  return public.auth_signin_key_status(v_key);
end;
$$;

-- Server: may a reset link be sent for this identifier? (max 3 per hour)
create or replace function public.auth_reset_allowed(_identifier text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_key text := public.auth_signin_key(_identifier);
  n int;
begin
  if v_key is null then return false; end if;
  delete from public.auth_reset_sends where created_at < now() - interval '1 day';
  select count(*) into n from public.auth_reset_sends where key = v_key and created_at > now() - interval '1 hour';
  if n >= 3 then return false; end if;
  insert into public.auth_reset_sends (key) values (v_key);
  return true;
end;
$$;

-- Password changed (by the person, by a reset link, or by an admin):
-- unlock at once and queue the "password changed" email. Never fails the update.
create or replace function public.auth_signin_on_password_change()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'auth'
as $$
begin
  begin
    delete from public.auth_signin_locks
     where key = 'u:' || NEW.id::text
        or (NEW.email is not null and key = 'e:' || lower(NEW.email));
    if coalesce(OLD.encrypted_password, '') <> ''
       and NEW.email is not null and NEW.email <> ''
       and not public.auth_signin_is_demo(NEW.id) then
      insert into public.auth_signin_notices (user_id, email, kind) values (NEW.id, lower(NEW.email), 'password_changed');
    end if;
  exception when others then
    null;
  end;
  return NEW;
end;
$$;

drop trigger if exists zz_auth_signin_password_change on auth.users;
create trigger zz_auth_signin_password_change
  after update of encrypted_password on auth.users
  for each row
  when (OLD.encrypted_password is distinct from NEW.encrypted_password)
  execute function public.auth_signin_on_password_change();

-- Grants: hooks only for GoTrue; status/failed for the sign-in pages; the rest server only.
revoke all on function public.auth_signin_key(text) from public, anon, authenticated;
revoke all on function public.auth_signin_is_demo(uuid) from public, anon, authenticated;
revoke all on function public.auth_signin_key_status(text) from public, anon, authenticated;
revoke all on function public.auth_signin_fail(text) from public, anon, authenticated;
revoke all on function public.auth_signin_hook_decide(uuid, boolean) from public, anon, authenticated;
revoke all on function public.hook_password_verification_attempt(jsonb) from public, anon, authenticated;
revoke all on function public.hook_mfa_verification_attempt(jsonb) from public, anon, authenticated;
revoke all on function public.auth_reset_allowed(text) from public, anon, authenticated;
revoke all on function public.auth_signin_on_password_change() from public, anon, authenticated;
revoke all on function public.auth_signin_status(text) from public;
revoke all on function public.auth_signin_failed(text) from public;

grant execute on function public.hook_password_verification_attempt(jsonb) to supabase_auth_admin;
grant execute on function public.hook_mfa_verification_attempt(jsonb) to supabase_auth_admin;
grant execute on function public.auth_signin_status(text) to anon, authenticated, service_role;
grant execute on function public.auth_signin_failed(text) to anon, authenticated, service_role;
grant execute on function public.auth_reset_allowed(text) to service_role;
grant execute on function public.auth_signin_key_status(text) to service_role;
grant execute on function public.auth_signin_key(text) to service_role;
grant usage on schema public to supabase_auth_admin;
