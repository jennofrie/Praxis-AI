# Contributing

Thanks for helping build Praxis. This is clinical software: correctness, privacy and auditability come before speed.

## Before you start

1. Read [AGENTS.md](AGENTS.md). Its invariants apply to every change, whether a person or an AI agent writes it.
2. Read the doc for the area you are changing (see the README's documentation table).
3. Check [docs/ROADMAP.md](docs/ROADMAP.md). Plan new work there, not in a new file.

## Workflow

```bash
git checkout -b feat/<short-name>
npm run db:up && npm run db:migrate && npm run db:seed
npm run dev
# … change, then:
npm run check            # typecheck, lint, unit, db, build: must be green
npm run test:e2e         # when a user flow changed
```

- **Commits**: `type(scope): summary`, where type is one of `feat`, `fix`, `docs`, `test`, `refactor`, `chore` or `perf`. Keep each commit focused.
- **Pull requests**: describe the clinical or user impact, list the checks you ran, and attach screenshots for UI changes. Never merge your own PR without review.

## Definition of done

- [ ] Logic is in `src/domain` with tests, or the change is covered by db or E2E tests.
- [ ] Every new Server Action calls `requireSession()` or `requireAdmin()` and validates input.
- [ ] Any new tenant table has forced RLS, the policy, grants and an isolation test.
- [ ] Any AI use goes through `runJsonTask` or the agent and respects the consent gate.
- [ ] Copy is person-first and Australian English. There are no `any` types.
- [ ] Docs and `CHANGELOG.md` are updated.
- [ ] Nothing from `.env*`, no real participant data, and no secrets are committed.
