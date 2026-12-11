-- 0005 · Clinical record integrity and automatic audit trail.

-- A signed note is a legal clinical record. It cannot be edited or deleted; corrections are amendments.
create or replace function sessions_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'signed' then raise exception 'signed session notes cannot be deleted' using errcode = 'check_violation'; end if;
    return old;
  end if;
  if old.status = 'signed' then
    raise exception 'signed session notes are locked; add an amendment instead' using errcode = 'check_violation';
  end if;
  if new.status = 'signed' and (new.signed_by is null) then
    raise exception 'signing requires signed_by' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger sessions_guard_trg before update or delete on sessions for each row execute function sessions_guard();

create or replace function session_goals_guard() returns trigger language plpgsql as $$
declare v_status text;
begin
  select status into v_status from sessions where id = coalesce(new.session_id, old.session_id);
  if v_status = 'signed' then raise exception 'goal links on a signed note are locked' using errcode = 'check_violation'; end if;
  return coalesce(new, old);
end $$;
create trigger session_goals_guard_trg before insert or delete on session_goals for each row execute function session_goals_guard();

-- Signed reports are immutable. Only drafts may be deleted.
create or replace function reports_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'signed' then raise exception 'signed reports cannot be deleted' using errcode = 'check_violation'; end if;
    return old;
  end if;
  if old.status = 'signed' then raise exception 'signed reports are locked' using errcode = 'check_violation'; end if;
  return new;
end $$;
create trigger reports_guard_trg before update or delete on reports for each row execute function reports_guard();

-- A measure can only be voided, once, with a reason. Scores are never rewritten.
create or replace function measures_guard() returns trigger language plpgsql as $$
begin
  if old.voided_at is not null then raise exception 'measure already voided' using errcode = 'check_violation'; end if;
  if (to_jsonb(new) - 'voided_at' - 'voided_reason') is distinct from (to_jsonb(old) - 'voided_at' - 'voided_reason') then
    raise exception 'measure results cannot be edited; void and re-administer' using errcode = 'check_violation';
  end if;
  if new.voided_at is null or coalesce(length(trim(new.voided_reason)), 0) < 5 then
    raise exception 'voiding requires a reason' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger measures_guard_trg before update on measure_administrations for each row execute function measures_guard();

-- Generic audit trigger. It records which columns changed, never their clinical content.
create or replace function audit_row() returns trigger language plpgsql as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_changed text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_changed
    from jsonb_object_keys(to_jsonb(new)) k
    where k not in ('updated_at','last_seen_at') and (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k);
    if v_changed is null then return new; end if;
  end if;
  insert into audit_log (org_id, actor_id, action, entity, entity_id, summary, detail)
  values (
    (v_row ->> 'org_id')::uuid,
    app_user(),
    case tg_op when 'INSERT' then 'create' when 'UPDATE' then 'update' else 'delete' end,
    tg_table_name,
    (v_row ->> 'id')::uuid,
    null,
    case when tg_op = 'UPDATE' then jsonb_build_object('changed', v_changed) else null end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['participants','care_team','consents','ndis_plans','plan_budgets','goals','goal_reviews',
                           'sessions','session_amendments','measure_administrations','risk_flags','reports','app_users','support_items'] loop
    execute format('create trigger %I after insert or update or delete on %I for each row execute function audit_row()', t || '_audit', t);
  end loop;
end $$;
