# Data model

Migrations live in `db/migrations/` (0001–0007). Every tenant table has `org_id uuid not null`, **RLS enabled and forced**, and the policy `tenant_isolation USING (org_id = app_org()) WITH CHECK (org_id = app_org())`.

```mermaid
erDiagram
  organisations ||--o{ app_users : employs
  organisations ||--|| org_settings : configures
  organisations ||--o{ participants : serves
  participants ||--o{ care_team : has
  participants ||--o{ consents : grants
  participants ||--o{ ndis_plans : holds
  ndis_plans ||--o{ plan_budgets : allocates
  participants ||--o{ goals : pursues
  goals ||--|| gas_scales : "scaled by"
  goals ||--o{ goal_reviews : "rated in"
  participants ||--o{ sessions : attends
  sessions ||--o{ session_goals : addresses
  sessions ||--o{ session_amendments : "corrected by"
  participants ||--o{ measure_administrations : completes
  participants ||--o{ risk_flags : "flagged with"
  participants ||--o{ reports : "reported in"
  reports ||--o{ report_versions : versions
  app_users ||--o{ agent_threads : asks
  agent_threads ||--o{ agent_messages : contains
```

## Tables

| Table | Notes |
|---|---|
| `organisations`, `app_users`, `org_settings` | Tenant, clinicians (role `clinician` or `admin`, discipline, AHPRA number), governance thresholds. |
| `user_sessions`, `login_attempts` | Auth only. **No grants** to `praxis_app`; reached through `auth_*` SECURITY DEFINER functions. |
| `participants` | NDIS number (9 digits, unique per org), remoteness (drives price limits), status. |
| `care_team` | Internal user or external person, with discipline and role. |
| `consents` | Kind, method, granted, expiry and revoked. `has_active_consent(participant, kind)` answers "is it current?". |
| `ndis_plans`, `plan_budgets` | Category budgets plus `external_spent_cents` for other providers. Practice spend is derived from sessions. |
| `goals`, `gas_scales`, `goal_reviews` | Five-level Goal Attainment Scale and dated attainment ratings. |
| `support_item_catalogue` → `support_items` | Global read-only template, copied per org at signup and editable by admins. |
| `sessions`, `session_goals`, `session_amendments` | Draft → signed. Billing line computed on the server. |
| `measure_administrations` | Responses, total, subscales, band and critical items. Voided, never edited. |
| `risk_flags` | Severity, source (`measure`, `manual`, `ai_cue`), reportable and `notify_by`. |
| `reports`, `report_versions` | Sections, evidence pack and verification as JSON. Signed reports are immutable. |
| `ai_runs` | Provenance for every model or offline run. |
| `agent_threads`, `agent_messages` | Caseload Agent conversations, with the tool trace. |
| `audit_log` | Append-only. Written by triggers (create, update and delete, with the changed column **names** only) and by the app (read, export, login, ai_run). |

## Integrity triggers (`0005_integrity_triggers.sql`)

- `sessions_guard`: a signed note cannot be updated or deleted. Signing requires `signed_by`.
- `session_goals_guard`: goal links are locked once the note is signed.
- `reports_guard`: signed reports cannot be updated or deleted.
- `measures_guard`: the only allowed change is a single void with a reason of at least 5 characters.
- `audit_row`: an audit entry for each clinical write, attributed to `app.user_id`.

## Hardening (`0007_security_hardening.sql`)

- Same-organisation triggers on every table that references a participant, user, plan or goal. Foreign keys alone ignore RLS.
- `app_users`: read within the organisation; insert by admins only; update only your own row or as an admin; a role guard stops self-promotion.
- `support_items`: updates by admins only. Inserts and deletes are revoked.
- `auth_recent_account_failures` (a per-account login cap across IPs) and `auth_revoke_other_sessions` (used when a password changes).

## Grants (`0004_rls_grants.sql`)

- Full DML: participants, care team, consents, plans and budgets, goals and scales, support items, sessions and goal links, agent threads and messages.
- Insert and select only (no update or delete): `audit_log`, `session_amendments`, `report_versions`, `ai_runs`, `goal_reviews`.
- Update without delete: `measure_administrations`, `risk_flags`, `reports`. Report drafts can be deleted, and the trigger forbids deleting signed reports.

## Money and dates

Money is integer cents (`bigint`, returned as JS numbers). Calendar dates are `date`, returned as `'YYYY-MM-DD'` strings so time zones cannot shift them. Instants are `timestamptz`.
