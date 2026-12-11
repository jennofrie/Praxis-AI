-- 0004 · Row-level security and grants for the application role.
-- Every tenant table: RLS is enabled and FORCED, with a single policy keyed on app_org().

grant usage on schema public to praxis_app;

do $$
declare t text;
begin
  foreach t in array array[
    'app_users','audit_log','org_settings','participants','care_team','consents','ndis_plans','plan_budgets',
    'goals','gas_scales','goal_reviews','support_items','sessions','session_goals','session_amendments',
    'measure_administrations','risk_flags','reports','report_versions','ai_runs','agent_threads','agent_messages'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy tenant_isolation on %I using (org_id = app_org()) with check (org_id = app_org())', t);
  end loop;
end $$;

-- Organisations: a tenant can see and rename only itself.
alter table organisations enable row level security;
alter table organisations force row level security;
create policy tenant_self on organisations using (id = app_org()) with check (id = app_org());
grant select, update (name, abn, state) on organisations to praxis_app;

-- Full DML on mutable clinical tables.
grant select, insert, update, delete on participants, care_team, consents, ndis_plans, plan_budgets, goals,
  gas_scales, support_items, sessions, session_goals, agent_threads, agent_messages to praxis_app;

-- Append-only or correct-by-new-row tables: there is no DELETE. Records are voided, resolved or versioned instead.
grant select, insert on audit_log, session_amendments, report_versions, ai_runs, goal_reviews to praxis_app;
grant select, insert, update on measure_administrations, risk_flags, reports to praxis_app;
grant delete on reports to praxis_app; -- only drafts; enforced by trigger in 0005

-- Users: colleagues are visible within the org. Admin invites insert rows. Password and role changes go through the app.
grant select, insert, update (full_name, role, discipline, ahpra_number, is_active, password_hash) on app_users to praxis_app;
grant select, update on org_settings to praxis_app;

-- Global read-only reference data.
grant select on support_item_catalogue to praxis_app;

grant usage on all sequences in schema public to praxis_app;

-- Auth tables: no direct grants. Access goes only through the SECURITY DEFINER functions.
revoke all on user_sessions, login_attempts from praxis_app;
grant execute on function auth_user_for_login(citext), auth_recent_failures(citext, text, interval),
  auth_record_attempt(citext, text, boolean), auth_create_session(uuid, text, timestamptz, text, text),
  auth_resolve_session(text, interval), auth_delete_session(text),
  auth_signup(text, citext, text, text, text) to praxis_app;
