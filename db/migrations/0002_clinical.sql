-- 0002 · Clinical record: participants, care team, consent, plans, budgets, goals (GAS),
-- pricing catalogue, sessions (notes) and amendments, outcome measures, risk flags.

create table participants (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references organisations(id) on delete cascade,
  ndis_number             text check (ndis_number is null or ndis_number ~ '^\d{9}$'),
  first_name              text not null check (length(trim(first_name)) between 1 and 80),
  last_name               text not null check (length(trim(last_name)) between 1 and 80),
  preferred_name          text,
  pronouns                text,
  date_of_birth           date check (date_of_birth is null or date_of_birth between '1900-01-01' and current_date),
  primary_disability      text,
  secondary_disabilities  text[] not null default '{}',
  communication_needs     text,
  suburb                  text,
  state                   text check (state is null or state in ('NSW','VIC','QLD','WA','SA','TAS','ACT','NT')),
  remoteness              text not null default 'national' check (remoteness in ('national','remote','very_remote')),
  phone                   text,
  email                   citext,
  nominee                 text,
  status                  text not null default 'active' check (status in ('active','paused','discharged')),
  primary_clinician_id    uuid references app_users(id) on delete set null,
  created_by              uuid references app_users(id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (org_id, ndis_number)
);
create index participants_org_idx on participants(org_id, status);
create index participants_name_idx on participants(org_id, lower(last_name), lower(first_name));
create trigger participants_updated before update on participants for each row execute function set_updated_at();

create table care_team (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisations(id) on delete cascade,
  participant_id  uuid not null references participants(id) on delete cascade,
  user_id         uuid references app_users(id) on delete cascade,
  external_name   text,
  external_org    text,
  external_email  citext,
  discipline      text not null check (discipline in ('occupational_therapy','psychology','physiotherapy','speech_pathology','support_coordination','plan_management','general_practice','other')),
  role_label      text not null default 'Treating clinician',
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  check (user_id is not null or external_name is not null)
);
create unique index care_team_member_uq on care_team(participant_id, user_id) where user_id is not null;
create index care_team_participant_idx on care_team(participant_id);

create table consents (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisations(id) on delete cascade,
  participant_id  uuid not null references participants(id) on delete cascade,
  kind            text not null check (kind in ('ai_processing','information_sharing','service_agreement','telehealth')),
  method          text not null default 'written' check (method in ('written','verbal','digital')),
  granted_on      date not null,
  expires_on      date,
  revoked_at      timestamptz,
  notes           text,
  recorded_by     uuid references app_users(id) on delete set null,
  created_at      timestamptz not null default now(),
  check (expires_on is null or expires_on > granted_on)
);
create index consents_participant_idx on consents(participant_id, kind);

create or replace function has_active_consent(p_participant uuid, p_kind text, p_on date default current_date)
returns boolean language sql stable as $$
  select exists (
    select 1 from consents c
    where c.participant_id = p_participant and c.kind = p_kind
      and c.granted_on <= p_on and (c.expires_on is null or c.expires_on >= p_on) and c.revoked_at is null
  )
$$;

create table ndis_plans (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references organisations(id) on delete cascade,
  participant_id      uuid not null references participants(id) on delete cascade,
  start_date          date not null,
  end_date            date not null,
  management          text not null default 'plan' check (management in ('agency','plan','self','combination')),
  status              text not null default 'active' check (status in ('active','ended','under_review')),
  reassessment_date   date,
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (end_date > start_date)
);
create index ndis_plans_participant_idx on ndis_plans(participant_id, start_date desc);
create trigger ndis_plans_updated before update on ndis_plans for each row execute function set_updated_at();

create table plan_budgets (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references organisations(id) on delete cascade,
  plan_id             uuid not null references ndis_plans(id) on delete cascade,
  category            text not null,
  label               text not null,
  allocated_cents     bigint not null check (allocated_cents >= 0),
  external_spent_cents bigint not null default 0 check (external_spent_cents >= 0),
  external_spent_as_of date,
  created_at          timestamptz not null default now(),
  unique (plan_id, category)
);

create table goals (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisations(id) on delete cascade,
  participant_id  uuid not null references participants(id) on delete cascade,
  plan_id         uuid references ndis_plans(id) on delete set null,
  title           text not null check (length(trim(title)) between 3 and 200),
  participant_words text,
  domain          text not null check (domain in ('daily_living','mobility','communication','social_community','learning','emotional_wellbeing','work','home','health')),
  discipline      text check (discipline in ('occupational_therapy','psychology','physiotherapy','speech_pathology','other')),
  status          text not null default 'active' check (status in ('active','achieved','paused','discontinued')),
  baseline        text,
  target_date     date,
  gas_weight      int not null default 1 check (gas_weight between 1 and 5),
  created_by      uuid references app_users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index goals_participant_idx on goals(participant_id, status);
create trigger goals_updated before update on goals for each row execute function set_updated_at();

create table gas_scales (
  goal_id     uuid primary key references goals(id) on delete cascade,
  org_id      uuid not null references organisations(id) on delete cascade,
  level_m2    text not null,
  level_m1    text not null,
  level_0     text not null,
  level_p1    text not null,
  level_p2    text not null,
  updated_at  timestamptz not null default now()
);

create table goal_reviews (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references organisations(id) on delete cascade,
  goal_id      uuid not null references goals(id) on delete cascade,
  review_date  date not null,
  gas_level    int not null check (gas_level between -2 and 2),
  note         text,
  session_id   uuid,
  reviewed_by  uuid references app_users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index goal_reviews_goal_idx on goal_reviews(goal_id, review_date desc);

-- Global, read-only template of NDIS support items. Each org receives an editable copy at signup.
create table support_item_catalogue (
  code                          text primary key,
  name                          text not null,
  discipline                    text not null,
  category                      text not null,
  unit                          text not null default 'H' check (unit in ('H','E')),
  price_limit_national_cents    int not null,
  price_limit_remote_cents      int not null,
  price_limit_very_remote_cents int not null,
  effective_from                date not null,
  source_note                   text not null
);

create table support_items (
  id                            uuid primary key default gen_random_uuid(),
  org_id                        uuid not null references organisations(id) on delete cascade,
  code                          text not null,
  name                          text not null,
  discipline                    text not null,
  category                      text not null,
  unit                          text not null default 'H' check (unit in ('H','E')),
  price_limit_national_cents    int not null check (price_limit_national_cents > 0),
  price_limit_remote_cents      int not null check (price_limit_remote_cents > 0),
  price_limit_very_remote_cents int not null check (price_limit_very_remote_cents > 0),
  effective_from                date not null,
  source_note                   text not null,
  active                        boolean not null default true,
  unique (org_id, code)
);

create table sessions (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references organisations(id) on delete cascade,
  participant_id     uuid not null references participants(id) on delete cascade,
  clinician_id       uuid not null references app_users(id),
  session_date       date not null,
  start_time         time,
  duration_minutes   int not null check (duration_minutes between 5 and 600),
  mode               text not null default 'face_to_face' check (mode in ('face_to_face','telehealth','phone','non_face_to_face')),
  location           text,
  note               text not null default '',
  soap               jsonb,
  ai_structured      boolean not null default false,
  billable           boolean not null default true,
  support_item_code  text,
  rate_cents         int check (rate_cents is null or rate_cents > 0),
  amount_cents       int check (amount_cents is null or amount_cents >= 0),
  status             text not null default 'draft' check (status in ('draft','signed')),
  signed_at          timestamptz,
  signed_by          uuid references app_users(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check ((status = 'signed') = (signed_at is not null))
);
create index sessions_participant_idx on sessions(participant_id, session_date desc);
create index sessions_org_date_idx on sessions(org_id, session_date desc);
create index sessions_clinician_idx on sessions(clinician_id, session_date desc);
create trigger sessions_updated before update on sessions for each row execute function set_updated_at();

create table session_goals (
  session_id  uuid not null references sessions(id) on delete cascade,
  goal_id     uuid not null references goals(id) on delete cascade,
  org_id      uuid not null references organisations(id) on delete cascade,
  primary key (session_id, goal_id)
);

alter table goal_reviews add constraint goal_reviews_session_fk foreign key (session_id) references sessions(id) on delete set null;

create table session_amendments (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organisations(id) on delete cascade,
  session_id  uuid not null references sessions(id) on delete cascade,
  author_id   uuid not null references app_users(id),
  reason      text not null check (length(trim(reason)) >= 5),
  body        text not null check (length(trim(body)) >= 1),
  created_at  timestamptz not null default now()
);
create index session_amendments_session_idx on session_amendments(session_id, created_at);

create table measure_administrations (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references organisations(id) on delete cascade,
  participant_id   uuid not null references participants(id) on delete cascade,
  instrument       text not null,
  administered_on  date not null,
  administered_by  uuid not null references app_users(id),
  responses        jsonb not null,
  total            numeric(8,2) not null,
  subscales        jsonb,
  band             text not null,
  band_level       int not null,
  critical         jsonb not null default '[]',
  notes            text,
  session_id       uuid references sessions(id) on delete set null,
  voided_at        timestamptz,
  voided_reason    text,
  created_at       timestamptz not null default now()
);
create index measures_participant_idx on measure_administrations(participant_id, instrument, administered_on);

create table risk_flags (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references organisations(id) on delete cascade,
  participant_id   uuid not null references participants(id) on delete cascade,
  kind             text not null check (kind in ('self_harm','harm_to_others','falls','safeguarding','medical','behaviour','reportable_incident','other')),
  severity         text not null check (severity in ('low','medium','high','critical')),
  title            text not null,
  detail           text,
  source           text not null default 'manual' check (source in ('measure','manual','ai_cue')),
  source_id        uuid,
  status           text not null default 'open' check (status in ('open','monitoring','resolved')),
  reportable       boolean not null default false,
  notify_by        timestamptz,
  raised_by        uuid references app_users(id) on delete set null,
  raised_at        timestamptz not null default now(),
  resolved_at      timestamptz,
  resolved_by      uuid references app_users(id) on delete set null,
  resolution_note  text,
  check ((status = 'resolved') = (resolved_at is not null))
);
create index risk_flags_open_idx on risk_flags(org_id, status, severity);

-- Signup now also provisions the org's editable pricing catalogue.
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
  insert into support_items (org_id, code, name, discipline, category, unit, price_limit_national_cents,
                             price_limit_remote_cents, price_limit_very_remote_cents, effective_from, source_note)
  select v_org, code, name, discipline, category, unit, price_limit_national_cents,
         price_limit_remote_cents, price_limit_very_remote_cents, effective_from, source_note
  from support_item_catalogue;
  insert into audit_log (org_id, actor_id, action, entity, entity_id, summary)
  values (v_org, v_user, 'create', 'organisations', v_org, 'Organisation created at signup');
  return query select v_user, v_org;
end $$;
