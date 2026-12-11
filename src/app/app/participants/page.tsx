import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus, Search, Users } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listParticipants, type ParticipantStatus } from '@/server/participants/queries';
import { todayISO } from '@/domain/dates';
import { fmtDate, initials, relativeDays } from '@/lib/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Participants' };

const FILTERS = [
  { key: 'active', label: 'Active' },
  { key: 'mine', label: 'My caseload' },
  { key: 'paused', label: 'Paused' },
  { key: 'discharged', label: 'Discharged' },
  { key: 'all', label: 'All' },
] as const;

export default async function ParticipantsPage({ searchParams }: { searchParams: Promise<{ q?: string; view?: string }> }) {
  const user = await requireSession();
  const { q, view = 'active' } = await searchParams;
  const filter = FILTERS.find((f) => f.key === view)?.key ?? 'active';
  const rows = await listParticipants(tenantOf(user), {
    q,
    status: filter === 'mine' ? 'active' : (filter as ParticipantStatus | 'all'),
    mine: filter === 'mine',
  });
  const today = todayISO();

  return (
    <>
      <PageHeader
        eyebrow="Caseload"
        title="Participants"
        description="Every participant’s plan, goals, measures and risks in one record."
        actions={
          <ButtonLink href="/app/participants/new">
            <Plus /> New participant
          </ButtonLink>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1" aria-label="Filter">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={{ query: { ...(q ? { q } : {}), view: f.key } }}
              aria-current={filter === f.key ? 'page' : undefined}
              className={cn('rounded-full px-3 py-1.5 text-[13px] transition-colors', filter === f.key ? 'glass-active text-white' : 'text-ink-2 hover:bg-white/[0.05]')}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form className="relative w-full sm:w-72" role="search">
          <input type="hidden" name="view" value={filter} />
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input name="q" defaultValue={q} placeholder="Name or NDIS number" className="pl-9" aria-label="Search participants" />
        </form>
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={q ? 'No matches' : 'No participants yet'}
            body={q ? `Nothing matches “${q}”.` : 'Add your first participant to start building their record.'}
            action={
              !q ? (
                <ButtonLink href="/app/participants/new">
                  <Plus /> New participant
                </ButtonLink>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-hair text-xs uppercase tracking-wide text-ink-3">
                  <th className="px-5 py-3 font-medium">Participant</th>
                  <th className="px-3 py-3 font-medium">NDIS no.</th>
                  <th className="px-3 py-3 font-medium">Primary clinician</th>
                  <th className="px-3 py-3 font-medium">Plan ends</th>
                  <th className="px-3 py-3 font-medium">Last session</th>
                  <th className="px-5 py-3 text-right font-medium">Flags</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const name = `${p.preferredName ?? p.firstName} ${p.lastName}`;
                  const planSoon = p.planEnd && p.planEnd >= today && Date.parse(p.planEnd) - Date.parse(today) <= 60 * 86_400_000;
                  return (
                    <tr key={p.id} className="group border-b border-hair last:border-0 hover:bg-white/[0.05]">
                      <td className="px-5 py-3">
                        <Link href={`/app/participants/${p.id}`} className="flex items-center gap-3 rounded-full">
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[11px] font-medium text-ink-2">{initials(name)}</span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">{name}</span>
                            <span className="block truncate text-[12px] text-ink-3">{p.primaryDisability ?? '—'}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="numeric whitespace-nowrap px-3 py-3 text-ink-2">{p.ndisNumber ?? '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-ink-2">{p.primaryClinician ?? '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={cn('text-ink-2', planSoon && 'font-medium text-caution')}>{fmtDate(p.planEnd)}</span>
                        {planSoon ? <span className="block text-[11.5px] text-caution">{relativeDays(today, p.planEnd!)}</span> : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-ink-2">{p.lastSession ? relativeDays(today, p.lastSession) : '—'}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          {p.openRisks > 0 ? (
                            <Badge tone={p.highestRisk === 'critical' || p.highestRisk === 'high' ? 'danger' : 'caution'} dot>
                              {p.openRisks} risk{p.openRisks > 1 ? 's' : ''}
                            </Badge>
                          ) : null}
                          {!p.aiConsent ? <Badge tone="neutral">No AI consent</Badge> : null}
                          {p.status !== 'active' ? <Badge tone="info">{p.status}</Badge> : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-[12px] text-ink-3">{rows.length} participant{rows.length === 1 ? '' : 's'}</p>
    </>
  );
}
