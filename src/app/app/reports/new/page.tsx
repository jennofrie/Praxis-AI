import type { Metadata } from 'next';
import { Card, CardBody } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/misc';
import { NewReportForm } from '@/components/reports/NewReportForm';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { aiStatus } from '@/server/ai/status';
import { REPORT_TYPES, type ReportType } from '@/domain/report-drafting';
import { addDays, todayISO } from '@/domain/dates';

export const metadata: Metadata = { title: 'New report' };

export default async function NewReportPage({ searchParams }: { searchParams: Promise<{ participant?: string; type?: string }> }) {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const { participant, type } = await searchParams;
  const participants = await withTenant(ctx, (tx) => tx<{ id: string; name: string; consent: boolean }[]>`
    select id, coalesce(preferred_name, first_name) || ' ' || last_name as name, has_active_consent(id, 'ai_processing') as consent
    from participants where org_id = ${ctx.orgId} and status <> 'discharged' order by lower(last_name), lower(first_name)`);
  const today = todayISO();
  const ai = aiStatus();
  return (
    <>
      <PageHeader eyebrow="Report Studio" title="Draft a report" description="Evidence-locked: every factual sentence must cite the record, and software verifies it before you sign." />
      <Card className="max-w-3xl">
        <CardBody className="p-6 md:p-8">
          <NewReportForm
            participants={participants}
            participantId={participants.some((p) => p.id === participant) ? participant : undefined}
            defaultType={type && type in REPORT_TYPES ? (type as ReportType) : undefined}
            defaultStart={addDays(today, -120)}
            defaultEnd={today}
            aiLabel={ai.label}
          />
        </CardBody>
      </Card>
    </>
  );
}
