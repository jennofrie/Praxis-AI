# Security

Praxis stores health information about NDIS participants. Treat every change as security-relevant.

## Reporting a vulnerability

Email **security@jddigitalsystems.com** with steps to reproduce. Do not open a public issue. We aim to acknowledge reports within two business days.

## Controls

| Area | Control |
|---|---|
| Tenant isolation | Forced row-level security on every tenant table (`app.org_id`, set per transaction). The app role `praxis_app` has NOBYPASSRLS. Queries also filter by organisation. Triggers reject rows that reference another organisation's participant, user, plan or goal (`0007`). |
| Least privilege | Auth tables have no grants; access goes through SECURITY DEFINER `auth_*` functions with a fixed `search_path`. Only a user or an admin can update a user row; only admins add users, change roles or edit pricing (RLS policies plus a role guard). Append-only tables have no UPDATE or DELETE grant. |
| Authentication | scrypt (N=2^15). Opaque 256-bit session tokens stored as SHA-256. `HttpOnly` + `SameSite=Lax` (+ `Secure` in production) cookies. 12-hour sliding sessions. Deactivation takes effect immediately. A password change revokes other sessions. |
| Brute force | 5 failures per email+IP and 20 per account across all IPs, each in 15 minutes. The client IP is trusted only when `PRAXIS_TRUST_PROXY=1`. Password-change attempts are throttled the same way. |
| Authorisation | Every Server Action calls `requireSession()` or `requireAdmin()` and validates input with zod. Only the author edits or signs drafts. Only the administering clinician or an admin voids a measure. Only an admin resolves a reportable incident. |
| Record integrity | Database triggers lock signed notes and reports and make measures void-only. The audit log is append-only and attributed to the actor. |
| AI and privacy | Consent gate before any cloud model. Participants without consent are withheld from agent tools, and offline-era answers are never replayed to a cloud model. Record text is delimited as untrusted data. Every run is provenance-logged. There is a per-user hourly cap. |
| Web | CSP (`connect-src 'self'`; images and media also from the two Motionsites CDN hosts, used only for the public footage), `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies, HSTS in production. Server Actions have Next's origin check. The only `dangerouslySetInnerHTML` is the constant `<video>` markup for the footage (fixed URLs, no user data), rendered as markup so iOS keeps the `muted` attribute. |
| Supply chain | `npm audit`: 0 known vulnerabilities at release. AI provider SDKs are official. |
| Local development | The Postgres container binds to `127.0.0.1` only. Its credentials are local-only and must never be reused. |

## Independent review (10 December 2026)

A separate reviewer audited the v2 branch read-only. All findings were fixed, and each has a regression test (`tests/db/security-hardening.test.ts`, `tests/db/ai-reports.test.ts`):

1. Agent thread history could replay offline answers naming non-consented participants to a cloud model. History is now filtered, and the consent filter stays on during fallback.
2. Login lockout could be bypassed with a spoofed `X-Forwarded-For`. There is now a per-account cap, and the proxy header is trusted only when configured.
3. A colleague could edit another clinician's draft report. Edits are now author-only.
4. A draft note could be re-pointed at a different participant to change its billing. This is now rejected.
5. Rows could reference another organisation's records by UUID. Same-organisation triggers now prevent it.
6. Org-wide powers were too broad: voiding measures and resolving reportable incidents are now restricted.
7. Password change did not revoke other sessions and was not throttled. Both are fixed.
8. Goal titles were sent to the model outside the untrusted-data wrapper. They are now wrapped, and tool results are declared as data.
9. Broad `app_users` and `support_items` write grants. These are now RLS write policies plus a role guard.
10. The development database listened on all interfaces. It is now bound to localhost.

## Data handling rules

- Never commit `.env*`, credentials or real participant data. The seed is synthetic, and the repository is public.
- Logs and the audit trail record identifiers and changed column names, never clinical text.
- AI providers receive participant data only under a current AI-processing consent. Configure provider data-retention settings (for example zero data retention) for production.
