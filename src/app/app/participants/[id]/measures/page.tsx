import { Activity } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/misc';

export default async function ParticipantMeasures({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Card>
      <EmptyState icon={<Activity />} title="Outcome measures" body="Administer validated instruments and track reliable change." action={<ButtonLink href={`/app/measures/new?participant=${id}`}>Administer a measure</ButtonLink>} />
    </Card>
  );
}
