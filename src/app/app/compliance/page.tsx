import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader, Stat } from '@/components/ui/misc';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { loadAttentionInputTx } from '@/server/attention';
import { buildAttention } from '@/domain/attention';
import { lintClinicalText, lintSummary } from '@/domain/compliance/language';
import { fmtDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Compliance' };

export default async function CompliancePage() {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const data = await withTenant(ctx, async (tx) => {
    const input = await loadAttentionInputTx(tx, ctx);
    const drafts = await tx<{ id: string; participantName: string; sessionDate: string; text: string; clinician: string }[]>`
      select s.id, coalesce(p.preferred_name, p.first_name) || ' ' || p.last_name as participant_name, s.session_date,
             s.note || ' ' || coalesce(s.soap ->> 's', '') || ' ' || coalesce(s.soap ->> 'o', '') || ' ' || coalesce(s.soap ->> 'a', '') || ' ' || coalesce(s.soap ->> 'p', '') as text,
             u.full_name as clinician
      from sessions s join participants p on p.id = s.participant_id join app_users u on u.id = s.clinician_id
      where s.org_id = ${ctx.orgId} and s.status = 'draft' order by s.session_date`;
    const [timely] = await tx<{ total: number; timely: number }[]>`
      select count(*) as total,
             count(*) filter (where signed_at <= (session_date::timestamp + interval '1 day' + make_interval(hours => ${input.settings.noteOverdueHours})) at time zone 'Australia/Sydney') as timely
      from sessions where org_id = ${ctx.orgId} and session_date >= current_date - 90 and status = 'signed'`;
    const [signedLanguage] = await tx<{ n: number }[]>`
      select count(*) as n from sessions where org_id = ${ctx.orgId} and status = 'signed' and session_date >= current_date - 90`;
    return { input, drafts, timely: timely!, signedLanguage: signedLanguage!.n };
  });
  const items = buildAttention(data.input);
  const notes = items.filter((i) => i.kind === 'note-overdue' || i.kind === 'note-due');
  const consent = items.filter((i) => i.kind.startsWith('consent'));
  const reportable = items.filter((i) => i.kind === 'reportable-deadline');
  const measures = items.filter((i) => i.kind === 'measure-due');
  const lint = data.drafts.map((d) => ({ ...d, findings: lintClinicalText(d.text) })).filter((d) => d.findings.length);
  const rate = data.timely.total ? Math.round((data.timely.timely / data.timely.total) * 100) : 100;

  return (
    <>
      <PageHeader eyebrow="Compliance Guard" title="Practice compliance" description="Record-keeping timeliness, consent, reportable incidents, language and outcome measurement, all checked by explainable rules." />
      <Card className="mb-6 grid gap-6 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Notes signed on time (90 days)" value={`${rate}%`} sub={`${data.timely.timely} of ${data.timely.total} within ${data.input.settings.noteOverdueHours} h`} tone={rate >= 90 ? 'positive' : rate >= 75 ? 'caution' : 'danger'} />
        <Stat label="Unsigned notes" value={notes.length} sub={`${notes.filter((n) => n.kind === 'note-overdue').length} overdue`} tone={notes.some((n) => n.kind === 'note-overdue') ? 'danger' : undefined} />
        <Stat label="Consent issues" value={consent.filter((c) => c.tone !== 'info').length} sub={`${consent.filter((c) => c.tone === 'info').length} without AI consent`} tone={consent.some((c) => c.tone !== 'info') ? 'caution' : undefined} />
        <Stat label="Reportable incidents pending" value={reportable.length} sub="NDIS Commission notifications" tone={reportable.length ? 'danger' : 'positive'} />
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Record keeping" eyebrow="Unsigned session notes" empty="All session notes are signed.">
          {notes.map((n) => (
            <Row key={n.id} href={n.href} title={`${n.participantName}: ${n.title}`} detail={n.detail} tone={n.tone} />
          ))}
        </Section>
        <Section title="Consent register" eyebrow="Gaps and expiries" empty="Every active participant has current consent.">
          {consent.map((n) => (
            <Row key={n.id} href={n.href} title={`${n.participantName}: ${n.title}`} detail={n.detail} tone={n.tone} />
          ))}
        </Section>
        <Section title="Language in drafts" eyebrow="Compliance Guard" empty="No language issues in draft notes.">
          {lint.map((d) => {
            const s = lintSummary(d.findings);
            return (
              <Link key={d.id} href={`/app/sessions/${d.id}`} className="flex items-start justify-between gap-3 border-b border-hair py-3 last:border-0 hover:bg-white/[0.05]">
                <div className="min-w-0 text-[13px]">
                  <div className="font-medium text-ink">
                    {d.participantName} · {fmtDate(d.sessionDate)}
                  </div>
                  <div className="truncate text-[12.5px] text-ink-3">{d.findings.map((f) => `“${f.match}”`).join(', ')}</div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {s.block ? <Badge tone="danger">{s.block} blocking</Badge> : null}
                  {s.warn ? <Badge tone="caution">{s.warn} warn</Badge> : null}
                </div>
              </Link>
            );
          })}
        </Section>
        <Section title="Outcome measurement" eyebrow="Measures due" empty="Every participant with active goals has a recent measure.">
          {measures.map((n) => (
            <Row key={n.id} href={n.href} title={`${n.participantName}: ${n.title}`} detail={n.detail} tone={n.tone} />
          ))}
        </Section>
      </div>
      <p className="mt-6 text-[12.5px] text-ink-3">
        Rules are configurable per practice in{' '}
        <Link href="/app/settings" className="underline">
          Settings
        </Link>
        . Every change to the clinical record is in the{' '}
        <Link href="/app/compliance/audit" className="underline">
          audit log
        </Link>
        .
      </p>
    </>
  );
}

function Section({ title, eyebrow, empty, children }: { title: string; eyebrow: string; empty: string; children: React.ReactNode[] }) {
  return (
    <Card>
      <CardHeader eyebrow={eyebrow} title={title} action={<Badge tone={children.length ? 'caution' : 'positive'}>{children.length || 'Clear'}</Badge>} />
      <CardBody className="max-h-[360px] overflow-y-auto py-1">{children.length ? children : <p className="py-4 text-[13px] text-positive">{empty}</p>}</CardBody>
    </Card>
  );
}

function Row({ href, title, detail, tone }: { href: string; title: string; detail: string; tone: 'danger' | 'caution' | 'info' }) {
  return (
    <Link href={href} className="group flex items-start gap-3 border-b border-hair py-3 last:border-0">
      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${tone === 'danger' ? 'bg-danger' : tone === 'caution' ? 'bg-caution' : 'bg-info'}`} />
      <span className="min-w-0 flex-1 text-[13px]">
        <span className="block font-medium text-ink group-hover:underline">{title}</span>
        <span className="block text-ink-3">{detail}</span>
      </span>
      <ArrowUpRight className="size-3.5 shrink-0 text-ink-3" />
    </Link>
  );
}
