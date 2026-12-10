-- 0003 · Reports (evidence-locked drafts and signed versions), AI provenance, agent threads.

create table reports (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisations(id) on delete cascade,
  participant_id  uuid not null references participants(id) on delete cascade,
  author_id       uuid not null references app_users(id),
  report_type     text not null check (report_type in ('progress','fca_summary','section34_justification','plan_reassessment','care_handover')),
  title           text not null,
  period_start    date not null,
  period_end      date not null,
  status          text not null default 'draft' check (status in ('draft','signed')),
  sections        jsonb not null default '[]',
  evidence_pack   jsonb not null default '[]',
  verification    jsonb,
  provider        text,
  model           text,
  signed_at       timestamptz,
  signed_by       uuid references app_users(id),
  attestation     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (period_end >= period_start),
  check ((status = 'signed') = (signed_at is not null))
);
create index reports_participant_idx on reports(participant_id, created_at desc);
create index reports_org_idx on reports(org_id, status, created_at desc);
create trigger reports_updated before update on reports for each row execute function set_updated_at();

create table report_versions (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references organisations(id) on delete cascade,
  report_id    uuid not null references reports(id) on delete cascade,
  version      int not null,
  reason       text not null,
  sections     jsonb not null,
  verification jsonb,
  created_by   uuid references app_users(id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (report_id, version)
);

create table ai_runs (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisations(id) on delete cascade,
  user_id         uuid references app_users(id) on delete set null,
  participant_id  uuid references participants(id) on delete set null,
  feature         text not null,
  provider        text not null,
  model           text not null,
  status          text not null check (status in ('ok','error')),
  routing_reason  text not null,
  input_hash      text not null,
  input_chars     int not null,
  output_chars    int not null default 0,
  latency_ms      int not null default 0,
  tokens_in       int,
  tokens_out      int,
  error           text,
  created_at      timestamptz not null default now()
);
create index ai_runs_org_idx on ai_runs(org_id, created_at desc);

create table agent_threads (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organisations(id) on delete cascade,
  user_id     uuid not null references app_users(id) on delete cascade,
  title       text not null default 'New conversation',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index agent_threads_user_idx on agent_threads(user_id, updated_at desc);

create table agent_messages (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organisations(id) on delete cascade,
  thread_id   uuid not null references agent_threads(id) on delete cascade,
  role        text not null check (role in ('user','assistant')),
  content     text not null,
  tool_trace  jsonb not null default '[]',
  created_at  timestamptz not null default now()
);
create index agent_messages_thread_idx on agent_messages(thread_id, created_at);
