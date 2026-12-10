import type { Metadata } from 'next';
import { FileCheck2, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, Notice, PageHeader } from '@/components/ui/misc';
import { ReportList } from '@/components/reports/ReportList';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listReports } from '@/server/reports/queries';

export const metadata: Metadata = { title: 'Report Studio' };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await requireSession();
  const { deleted } = await searchParams;
  const reports = await listReports(tenantOf(user));
  return (
    <>
      <PageHeader
        eyebrow="Report Studio"
        title="Reports"
        description="Drafted from the participant record, verified by software, and signed by you."
        actions={
          <ButtonLink href="/app/reports/new">
            <Plus /> Draft report
          </ButtonLink>
        }
      />
      {deleted ? <div className="mb-4"><Notice tone="positive">Draft deleted.</Notice></div> : null}
      <Card className="overflow-hidden">
        {reports.length ? (
          <ReportList reports={reports} />
        ) : (
          <EmptyState icon={<FileCheck2 />} title="No reports yet" body="Choose a participant and a report type. Praxis assembles the evidence and drafts with citations." action={<ButtonLink href="/app/reports/new">Draft your first report</ButtonLink>} />
        )}
      </Card>
    </>
  );
}
