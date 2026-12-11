import { notFound } from 'next/navigation';
import { Card, CardBody } from '@/components/ui/card';
import { ParticipantForm } from '@/components/participants/ParticipantForm';
import { requireSession, tenantOf } from '@/server/auth/session';
import { updateParticipant } from '@/server/participants/actions';
import { getParticipant, listClinicians } from '@/server/participants/queries';

export default async function EditParticipantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const [p, clinicians] = await Promise.all([getParticipant(ctx, id), listClinicians(ctx)]);
  if (!p) notFound();
  return (
    <Card>
      <CardBody className="p-6 md:p-8">
        <ParticipantForm action={updateParticipant} clinicians={clinicians} participant={p} cancelHref={`/app/participants/${id}`} />
      </CardBody>
    </Card>
  );
}
