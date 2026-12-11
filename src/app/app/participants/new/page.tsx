import type { Metadata } from 'next';
import { Card, CardBody } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/misc';
import { ParticipantForm } from '@/components/participants/ParticipantForm';
import { requireSession, tenantOf } from '@/server/auth/session';
import { createParticipant } from '@/server/participants/actions';
import { listClinicians } from '@/server/participants/queries';

export const metadata: Metadata = { title: 'New participant' };

export default async function NewParticipantPage() {
  const user = await requireSession();
  const clinicians = await listClinicians(tenantOf(user));
  return (
    <>
      <PageHeader eyebrow="Participants" title="New participant" description="Start the record. Plans, goals and consent come next, on the participant’s page." />
      <Card>
        <CardBody className="p-6 md:p-8">
          <ParticipantForm action={createParticipant} clinicians={clinicians} cancelHref="/app/participants" />
        </CardBody>
      </Card>
    </>
  );
}
