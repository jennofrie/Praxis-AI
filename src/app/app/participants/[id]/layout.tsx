import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Activity, FileCheck2, NotebookPen, Pencil } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ParticipantTabs } from '@/components/participants/ParticipantTabs';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { ageFrom, displayName, getParticipantTx } from '@/server/participants/queries';
import { todayISO } from '@/domain/dates';

export default async function ParticipantLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const data = await withTenant(ctx, async (tx) => {
    const p = await getParticipantTx(tx, ctx, id);
    if (!p) return null;
    const [counts] = await tx<{ goals: number; sessions: number; measures: number; reports: number; risks: number }[]>`
      select (select count(*) from goals where participant_id = ${id} and status = 'active') as goals,
             (select count(*) from sessions where participant_id = ${id}) as sessions,
             (select count(*) from measure_administrations where participant_id = ${id} and voided_at is null) as measures,
             (select count(*) from reports where participant_id = ${id}) as reports,
             (select count(*) from risk_flags where participant_id = ${id} and status <> 'resolved') as risks`;
    return { p, counts: counts! };
  });
  if (!data) notFound();
  const { p, counts } = data;
  const age = ageFrom(p.dateOfBirth, todayISO());

  return (
    <div>
      <div className="mb-2 text-[13px] text-ink-3">
        <Link href="/app/participants" className="hover:text-ink">
          Participants
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink-2">{displayName(p)}</span>
      </div>
      <header className="flex flex-wrap items-end justify-between gap-5 pb-6">
        <div className="min-w-0">
          <h1 className="display text-[36px] leading-tight text-ink md:text-[42px]">
            {displayName(p)}
            {p.pronouns ? <span className="ml-3 align-middle text-[14px] font-normal text-ink-3">({p.pronouns})</span> : null}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-ink-2">
            {p.ndisNumber ? (
              <span>
                NDIS <span className="numeric text-ink">{p.ndisNumber}</span>
              </span>
            ) : (
              <span className="text-caution">No NDIS number</span>
            )}
            {age !== null ? <span>{age} years</span> : null}
            {p.primaryDisability ? <span>{p.primaryDisability}</span> : null}
            {p.primaryClinician ? <span className="text-ink-3">Primary: {p.primaryClinician}</span> : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {p.status !== 'active' ? <Badge tone="info">{p.status}</Badge> : null}
            {p.aiConsent ? (
              <Badge tone="positive" dot>
                AI consent current
              </Badge>
            ) : (
              <Badge tone="neutral">No AI consent · offline drafting only</Badge>
            )}
            {counts.risks > 0 ? (
              <Link href={`/app/participants/${p.id}/safety`}>
                <Badge tone="danger" dot className="pulse-danger">
                  {counts.risks} open risk{counts.risks > 1 ? 's' : ''}
                </Badge>
              </Link>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/app/participants/${p.id}/edit`} variant="ghost" size="sm" aria-label="Edit participant details">
            <Pencil /> Edit
          </ButtonLink>
          <ButtonLink href={`/app/reports/new?participant=${p.id}`} variant="secondary" size="sm">
            <FileCheck2 /> Draft report
          </ButtonLink>
          <ButtonLink href={`/app/measures/new?participant=${p.id}`} variant="secondary" size="sm">
            <Activity /> Administer measure
          </ButtonLink>
          <ButtonLink href={`/app/sessions/new?participant=${p.id}`} size="sm">
            <NotebookPen /> New note
          </ButtonLink>
        </div>
      </header>
      <ParticipantTabs id={p.id} counts={counts} />
      <div className="pt-7">{children}</div>
    </div>
  );
}
