-- 0007 · Security hardening (from the independent review).
--
-- 1. Cross-tenant references: foreign keys are checked by id only and ignore RLS, so a row
--    in org A could reference org B's participant or user. These triggers reject that.
-- 2. Least privilege on app_users and support_items: only the user themself or an admin may
--    update a user row; only admins may add users or change the pricing catalogue.
-- 3. Per-account login throttling that a client-supplied IP cannot bypass.
-- 4. Session revocation when a password changes.

create or replace function app_is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from app_users where id = app_user() and role = 'admin' and is_active)
$$;
grant execute on function app_is_admin() to praxis_app;

-- ── Same-organisation reference checks ────────────────────────────────────
create or replace function assert_participant_same_org() returns trigger language plpgsql as $$
declare v uuid := (to_jsonb(new) ->> 'participant_id')::uuid;
begin
  if v is not null and not exists (select 1 from participants where id = v and org_id = new.org_id) then
    raise exception 'participant does not belong to this organisation' using errcode = 'foreign_key_violation';
  end if;
  return new;
end $$;

create or replace function assert_user_same_org() returns trigger language plpgsql as $$
declare col text; v uuid;
begin
  foreach col in array tg_argv loop
    v := (to_jsonb(new) ->> col)::uuid;
    if v is not null and not exists (select 1 from app_users where id = v and org_id = new.org_id) then
      raise exception '% does not belong to this organisation', col using errcode = 'foreign_key_violation';
    end if;
  end loop;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['care_team','consents','ndis_plans','goals','sessions','measure_administrations','risk_flags','reports'] loop
    execute format('create trigger %I before insert or update of participant_id, org_id on %I for each row execute function assert_participant_same_org()', t || '_same_org_participant', t);
  end loop;
end $$;

create trigger participants_same_org_users before insert or update of primary_clinician_id on participants
  for each row execute function assert_user_same_org('primary_clinician_id');
create trigger care_team_same_org_user before insert or update of user_id on care_team
  for each row execute function assert_user_same_org('user_id');

-- Child rows that reference a plan or goal must stay inside the organisation too.
create or replace function assert_parent_same_org() returns trigger language plpgsql as $$
declare parent_table text := tg_argv[0]; col text := tg_argv[1]; v uuid := (to_jsonb(new) ->> tg_argv[1])::uuid; ok boolean;
begin
  if v is null then return new; end if;
  execute format('select exists (select 1 from %I where id = $1 and org_id = $2)', parent_table) into ok using v, new.org_id;
  if not ok then raise exception '% does not belong to this organisation', col using errcode = 'foreign_key_violation'; end if;
  return new;
end $$;
create trigger plan_budgets_same_org before insert or update on plan_budgets for each row execute function assert_parent_same_org('ndis_plans', 'plan_id');
create trigger goals_plan_same_org before insert or update of plan_id on goals for each row execute function assert_parent_same_org('ndis_plans', 'plan_id');
create trigger gas_scales_same_org before insert or update on gas_scales for each row execute function assert_parent_same_org('goals', 'goal_id');
create trigger goal_reviews_same_org before insert or update on goal_reviews for each row execute function assert_parent_same_org('goals', 'goal_id');
create trigger session_goals_same_org before insert on session_goals for each row execute function assert_parent_same_org('goals', 'goal_id');

-- ── Least privilege on users and the pricing catalogue ───────────────────
drop policy tenant_isolation on app_users;
create policy app_users_read on app_users for select using (org_id = app_org());
create policy app_users_insert on app_users for insert with check (org_id = app_org() and app_is_admin());
create policy app_users_update on app_users for update
  using (org_id = app_org() and (id = app_user() or app_is_admin()))
  with check (org_id = app_org() and (id = app_user() or app_is_admin()));

drop policy tenant_isolation on support_items;
create policy support_items_read on support_items for select using (org_id = app_org());
create policy support_items_write on support_items for update using (org_id = app_org() and app_is_admin()) with check (org_id = app_org() and app_is_admin());
revoke insert, delete on support_items from praxis_app;

-- A user may not promote themself; only an admin changes roles.
create or replace function app_users_role_guard() returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and app_user() is not null and not app_is_admin() then
    raise exception 'only an admin can change roles' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger app_users_role_guard_trg before update on app_users for each row execute function app_users_role_guard();

-- ── Login throttling per account, independent of the client's IP ─────────
create or replace function auth_recent_account_failures(p_email citext, p_window interval)
returns int
language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int from login_attempts a
  where a.email = p_email and not a.succeeded and a.created_at > now() - p_window
    and a.created_at > coalesce((select max(s.created_at) from login_attempts s where s.email = p_email and s.succeeded), '-infinity')
$$;
grant execute on function auth_recent_account_failures(citext, interval) to praxis_app;

-- ── Revoke other sessions (password change) ──────────────────────────────
create or replace function auth_revoke_other_sessions(p_user uuid, p_keep_hash text)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  if p_user is distinct from app_user() then raise exception 'can only revoke your own sessions'; end if;
  delete from user_sessions where user_id = p_user and token_hash <> p_keep_hash;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function auth_revoke_other_sessions(uuid, text) to praxis_app;
