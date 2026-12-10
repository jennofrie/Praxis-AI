import { FileCheck2, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/misc';
import { ReportList } from '@/components/reports/ReportList';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listReports } from '@/server/reports/queries';

export default async function ParticipantReports({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const reports = await listReports(tenantOf(user), { participantId: id });
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ButtonLink href={`/app/reports/new?participant=${id}`} size="sm">
          <Plus /> Draft report
        </ButtonLink>
      </div>
      <Card className="overflow-hidden">
        {reports.length ? <ReportList reports={reports} showParticipant={false} /> : <EmptyState icon={<FileCheck2 />} title="No reports yet" body="Evidence-locked reports drafted from this record." />}
      </Card>
    </div>
  );
}
