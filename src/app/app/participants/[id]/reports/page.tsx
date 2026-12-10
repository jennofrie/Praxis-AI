import { FileCheck2 } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/misc';

export default async function ParticipantReports({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Card>
      <EmptyState icon={<FileCheck2 />} title="Report Studio" body="Evidence-locked reports drafted from this record." action={<ButtonLink href={`/app/reports/new?participant=${id}`}>Draft a report</ButtonLink>} />
    </Card>
  );
}
