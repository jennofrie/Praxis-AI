import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, CircleDashed, NotebookPen, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Stat } from '@/components/ui/misc';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { loadAttentionInputTx } from '@/server/attention';
import { listSessionsTx } from '@/server/sessions/queries';
import { buildAttention, forClinician, summarise, type AttentionItem } from '@/domain/attention';
import { addDays, todayISO } from '@/domain/dates';
import { formatMoney } from '@/domain/pricing';
import { fmtDate, minutesLabel } from '@/lib/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Today' };

const TONE_DOT: Record<AttentionItem['tone'], string> = { danger: 'bg-danger', caution: 'bg-caution', info: 'bg-info' };

function greeting(now: Date): string {
  const h = Number(new Intl.DateTimeFormat('en-AU', { hour: 'numeric', hour12: false, timeZone: 'Australia/Sydney' }).format(now));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ scope?: string; welcome?: string }> }) {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const { scope, welcome } = await searchParams;
  const now = new Date();
  const today = todayISO(now);
  const weekStart = addDays(today, -6);

  const { input, mySessions, counts } = await withTenant(ctx, async (tx) => {
    const input = await loadAttentionInputTx(tx, ctx, now);
    const mySessions = await listSessionsTx(tx, ctx, { mine: true, limit: 60 });
    const [counts] = await tx<{ participants: number; goals: number; consents: number; plans: number; sessions: number }[]>`
      select (select count(*) from participants where org_id = ${ctx.orgId}) as participants,
             (select count(*) from goals where org_id = ${ctx.orgId}) as goals,
             (select count(*) from consents where org_id = ${ctx.orgId}) as consents,
             (select count(*) from ndis_plans where org_id = ${ctx.orgId}) as plans,
             (select count(*) from sessions where org_id = ${ctx.orgId} and clinician_id = ${ctx.userId}) as sessions`;
    return { input, mySessions, counts: counts! };
  });

  const all = buildAttention(input);
  const practiceScope = scope === 'practice';
  const items = practiceScope ? all : forClinician(all, user.userId);
  const tones = summarise(items);
  const mine = input.participants.filter((p) => p.status === 'active' && p.ownerIds.includes(user.userId));
  const myRiskCount = input.risks.filter((r) => mine.some((p) => p.id === r.participantId)).length;
  const myDrafts = input.drafts.filter((d) => d.clinicianId === user.userId).length;
  const endingSoon = input.plans.filter((p) => mine.some((m) => m.id === p.participantId) && p.endDate >= today && p.endDate <= addDays(today, input.settings.planEndingDays)).length;
  const week = mySessions.filter((s) => s.sessionDate >= weekStart);
  const weekMinutes = week.reduce((a, s) => a + s.durationMinutes, 0);
  const weekBilled = week.reduce((a, s) => a + (s.billable ? (s.amountCents ?? 0) : 0), 0);
  const isNew = counts.participants === 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Australia/Sydney' }).format(now)}</div>
          <h1 className="display mt-2 text-[38px] leading-tight md:text-[46px]">
            {greeting(now)}, {user.fullName.replace(/^Dr\s+/, '').split(' ')[0]}.
          </h1>
          <p className="mt-2 text-[15px] text-ink-2">
            {items.length === 0
              ? 'Nothing needs your attention right now.'
              : `${items.length} thing${items.length === 1 ? '' : 's'} need${items.length === 1 ? 's' : ''} attention${tones.danger ? `, ${tones.danger} urgent` : ''}.`}
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/app/participants/new" variant="secondary">
            <Plus /> Participant
          </ButtonLink>
          <ButtonLink href="/app/sessions/new">
            <NotebookPen /> New note
          </ButtonLink>
        </div>
      </header>

      {welcome || isNew ? <Onboarding counts={counts} /> : null}

      <Card className="grid gap-6 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="My active participants" value={mine.length} sub={`${input.participants.filter((p) => p.status === 'active').length} across the practice`} />
        <Stat label="Notes to sign" value={myDrafts} sub={myDrafts ? 'Drafts are due within 24 h' : 'All signed'} tone={myDrafts ? 'caution' : 'positive'} />
        <Stat label="Open risks" value={myRiskCount} sub={myRiskCount ? 'On your caseload' : 'None on your caseload'} tone={myRiskCount ? 'danger' : undefined} />
        <Stat label="Plans ending ≤ 60 days" value={endingSoon} sub={endingSoon ? 'Reassessment reports due' : 'None soon'} tone={endingSoon ? 'caution' : undefined} />
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader
            eyebrow="Attention queue"
            title={practiceScope ? 'Whole practice' : 'Your caseload'}
            description="Ranked by safety, then record-keeping and legal deadlines, then funding and outcomes. Every item explains itself."
            action={
              <div className="flex rounded-full border border-hair p-0.5 text-[12.5px]" role="tablist" aria-label="Scope">
                <Link href="/app" role="tab" aria-selected={!practiceScope} className={cn('rounded-full px-3 py-1', !practiceScope ? 'glass-active text-white' : 'text-ink-2')}>
                  Mine
                </Link>
                <Link href="/app?scope=practice" role="tab" aria-selected={practiceScope} className={cn('rounded-full px-3 py-1', practiceScope ? 'glass-active text-white' : 'text-ink-2')}>
                  Practice
                </Link>
              </div>
            }
          />
          {items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <CheckCircle2 className="size-8 text-positive" />
              <p className="display mt-3 text-[22px]">All clear</p>
              <p className="mt-1 text-[13.5px] text-ink-3">No risks, overdue notes, consent gaps or funding alerts {practiceScope ? 'in the practice' : 'on your caseload'}.</p>
            </div>
          ) : (
            <ol className="divide-y divide-hair">
              {items.slice(0, 25).map((i) => (
                <li key={i.id}>
                  <Link href={i.href} className="group flex items-start gap-4 px-5 py-3.5 hover:bg-white/[0.05]">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONE_DOT[i.tone], i.priority >= 95 && 'pulse-danger')} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-[14px] font-medium text-ink">{i.title}</span>
                        <span className="text-[13px] text-ink-3">· {i.participantName}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] text-ink-2">{i.detail}</span>
                    </span>
                    <span className="numeric shrink-0 text-[11px] text-ink-3" title="Priority">
                      {i.priority}
                    </span>
                    <ArrowRight className="mt-1 size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
          {items.length > 25 ? <p className="border-t border-hair px-5 py-3 text-[12.5px] text-ink-3">{items.length - 25} more lower-priority items.</p> : null}
        </Card>

        <aside className="space-y-6">
          <Card>
            <CardHeader eyebrow="Last 7 days" title={`${week.length} session${week.length === 1 ? '' : 's'} · ${minutesLabel(weekMinutes)}`} description={`${formatMoney(weekBilled)} in billable supports`} />
            <CardBody className="space-y-2.5">
              {mySessions.slice(0, 6).map((s) => (
                <Link key={s.id} href={`/app/sessions/${s.id}`} className="flex items-center justify-between gap-3 rounded-xl px-1 py-1 text-[13px] hover:bg-white/[0.05]">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink">{s.participantName}</span>
                    <span className="text-[12px] text-ink-3">
                      {fmtDate(s.sessionDate)} · {minutesLabel(s.durationMinutes)}
                    </span>
                  </span>
                  <span className={cn('shrink-0 text-[11.5px]', s.status === 'signed' ? 'text-positive' : 'text-caution')}>{s.status === 'signed' ? 'Signed' : 'Draft'}</span>
                </Link>
              ))}
              {mySessions.length === 0 ? <p className="text-[13px] text-ink-3">No sessions yet.</p> : null}
            </CardBody>
          </Card>
          <Card>
            <CardHeader eyebrow="Practice pulse" title={`${all.length} open items`} />
            <CardBody className="space-y-2 text-[13px]">
              {(
                [
                  ['Safety', all.filter((i) => i.kind === 'risk-open' || i.kind === 'reportable-deadline').length],
                  ['Unsigned notes', all.filter((i) => i.kind === 'note-due' || i.kind === 'note-overdue').length],
                  ['Consent', all.filter((i) => i.kind.startsWith('consent') && i.tone !== 'info').length],
                  ['Funding', all.filter((i) => i.kind.startsWith('budget') || i.kind === 'plan-ending').length],
                  ['Measures due', all.filter((i) => i.kind === 'measure-due').length],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-ink-2">{k}</span>
                  <span className="numeric text-ink">{v}</span>
                </div>
              ))}
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Onboarding({ counts }: { counts: { participants: number; goals: number; consents: number; plans: number; sessions: number } }) {
  const steps = [
    { done: counts.participants > 0, label: 'Add a participant', href: '/app/participants/new' },
    { done: counts.consents > 0, label: 'Record consent (service agreement, AI drafting)', href: '/app/participants' },
    { done: counts.plans > 0, label: 'Enter their NDIS plan and therapy budget', href: '/app/participants' },
    { done: counts.goals > 0, label: 'Set goals with attainment scales', href: '/app/participants' },
    { done: counts.sessions > 0, label: 'Write and sign your first session note', href: '/app/sessions/new' },
  ];
  const done = steps.filter((s) => s.done).length;
  return (
    <Card className="overflow-hidden">
      <div className="grid md:grid-cols-[1fr_1.3fr]">
        <div className="dark bg-white/[0.035] p-7 text-ink">
          <div className="eyebrow">Welcome to Praxis</div>
          <p className="display mt-3 text-[26px] leading-tight">Five steps and the record starts writing your reports.</p>
          <p className="mt-3 text-[13.5px] text-ink-2">
            {done} of {steps.length} done
          </p>
        </div>
        <ol className="divide-y divide-hair">
          {steps.map((s) => (
            <li key={s.label}>
              <Link href={s.href} className="flex items-center gap-3 px-6 py-3.5 text-[14px] hover:bg-white/[0.05]">
                {s.done ? <CheckCircle2 className="size-5 text-positive" /> : <CircleDashed className="size-5 text-ink-3" />}
                <span className={s.done ? 'text-ink-3 line-through' : 'text-ink'}>{s.label}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
