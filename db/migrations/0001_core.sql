-- 0001 · Core: organisations, users, sessions, login throttling, audit log, settings.
--
-- Tenancy model: every tenant-owned row has org_id. The application connects as
-- praxis_app (NOBYPASSRLS) and sets app.org_id / app.user_id per transaction.
-- Authentication tables are never granted to praxis_app directly. They are
-- reached only through the SECURITY DEFINER functions at the end of this file.

create extension if not exists citext;

-- Tenant context helpers. They return null outside a tenant transaction.
create or replace function app_org() returns uuid
language sql stable as $$ select nullif(current_setting('app.org_id', true), '')::uuid $$;

create or replace function app_user() returns uuid
language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create or replace function set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create table organisations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 2 and 160),
  abn         text check (abn is null or abn ~ '^\d{11}$'),
  state       text not null default 'NSW' check (state in ('NSW','VIC','QLD','WA','SA','TAS','ACT','NT')),
  created_at  timestamptz not null default now()
);

create table app_users (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organisations(id) on delete cascade,
  email          citext not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  full_name      text not null check (length(trim(full_name)) between 2 and 120),
  password_hash  text not null,
  role           text not null default 'clinician' check (role in ('clinician','admin')),
  discipline     text not null check (discipline in ('occupational_therapy','psychology','physiotherapy','speech_pathology','other')),
  ahpra_number   text,
  is_active      boolean not null default true,
  last_login_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index app_users_org_idx on app_users(org_id);
create trigger app_users_updated before update on app_users for each row execute function set_updated_at();

create table user_sessions (
  id            uuid primary key default gen_random_uuid(),
  token_hash    text not null unique,
  user_id       uuid not null references app_users(id) on delete cascade,
  org_id        uuid not null references organisations(id) on delete cascade,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  expires_at    timestamptz not null,
  ip            text,
  user_agent    text
);
create index user_sessions_user_idx on user_sessions(user_id);

create table login_attempts (
  id          bigserial primary key,
  email       citext not null,
  ip          text not null default '',
  succeeded   boolean not null,
  created_at  timestamptz not null default now()
);
create index login_attempts_lookup_idx on login_attempts(email, created_at desc);

-- Append-only. Written by triggers on clinical tables and by the app for reads, exports and auth events.
create table audit_log (
  id          bigserial primary key,
  org_id      uuid not null references organisations(id) on delete cascade,
  actor_id    uuid references app_users(id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   uuid,
  summary     text,
  detail      jsonb,
  created_at  timestamptz not null default now()
);
create index audit_log_org_idx on audit_log(org_id, created_at desc);
create index audit_log_entity_idx on audit_log(entity, entity_id);

-- Governance parameters each practice can tune.
create table org_settings (
  org_id                   uuid primary key references organisations(id) on delete cascade,
  note_due_hours           int not null default 24 check (note_due_hours between 1 and 168),
  note_overdue_hours       int not null default 48 check (note_overdue_hours between 1 and 336),
  measure_review_days      int not null default 90 check (measure_review_days between 14 and 365),
  plan_ending_days         int not null default 60 check (plan_ending_days between 7 and 180),
  consent_expiring_days    int not null default 30 check (consent_expiring_days between 7 and 120),
  updated_at               timestamptz not null default now()
);

-- ── Authentication functions (SECURITY DEFINER; the only path to auth tables) ──

create or replace function auth_user_for_login(p_email citext)
returns table (id uuid, org_id uuid, password_hash text, is_active boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select u.id, u.org_id, u.password_hash, u.is_active from app_users u where u.email = p_email
$$;

create or replace function auth_recent_failures(p_email citext, p_ip text, p_window interval)
returns int
language sql stable security definer set search_path = public, pg_temp as $$
  -- Failures since the last success for this email from this IP, inside the window.
  select count(*)::int from login_attempts a
  where a.email = p_email and a.ip = coalesce(p_ip, '') and not a.succeeded
    and a.created_at > now() - p_window
    and a.created_at > coalesce((select max(s.created_at) from login_attempts s
                                 where s.email = p_email and s.ip = coalesce(p_ip, '') and s.succeeded), '-infinity')
$$;

create or replace function auth_record_attempt(p_email citext, p_ip text, p_ok boolean)
returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into login_attempts (email, ip, succeeded) values (p_email, coalesce(p_ip, ''), p_ok)
$$;

create or replace function auth_create_session(p_user uuid, p_token_hash text, p_expires timestamptz, p_ip text, p_ua text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_org uuid;
begin
  select org_id into v_org from app_users where id = p_user and is_active;
  if v_org is null then raise exception 'inactive or unknown user'; end if;
  insert into user_sessions (token_hash, user_id, org_id, expires_at, ip, user_agent)
  values (p_token_hash, p_user, v_org, p_expires, p_ip, left(p_ua, 300));
  update app_users set last_login_at = now() where id = p_user;
  insert into audit_log (org_id, actor_id, action, entity, entity_id, summary)
  values (v_org, p_user, 'login', 'app_users', p_user, 'Signed in');
end $$;

create or replace function auth_resolve_session(p_token_hash text, p_idle interval)
returns table (user_id uuid, org_id uuid, email citext, full_name text, role text, discipline text, org_name text, expires_at timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Sliding expiry: each resolve extends the session by p_idle.
  return query
  update user_sessions s set last_seen_at = now(), expires_at = greatest(s.expires_at, now() + p_idle)
  from app_users u join organisations o on o.id = u.org_id
  where s.token_hash = p_token_hash and s.expires_at > now() and u.id = s.user_id and u.is_active
  returning u.id, u.org_id, u.email, u.full_name, u.role, u.discipline, o.name, s.expires_at;
end $$;

create or replace function auth_delete_session(p_token_hash text)
returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from user_sessions where token_hash = p_token_hash
$$;

create or replace function auth_signup(p_org_name text, p_email citext, p_full_name text, p_hash text, p_discipline text)
returns table (user_id uuid, org_id uuid)
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_org uuid; v_user uuid;
begin
  if exists (select 1 from app_users where email = p_email) then
    raise exception 'email already registered' using errcode = 'unique_violation';
  end if;
  insert into organisations (name) values (p_org_name) returning id into v_org;
  insert into org_settings (org_id) values (v_org);
  insert into app_users (org_id, email, full_name, password_hash, role, discipline)
  values (v_org, p_email, p_full_name, p_hash, 'admin', p_discipline) returning id into v_user;
  insert into audit_log (org_id, actor_id, action, entity, entity_id, summary)
  values (v_org, v_user, 'create', 'organisations', v_org, 'Organisation created at signup');
  return query select v_user, v_org;
end $$;
