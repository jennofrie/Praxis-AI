import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/misc';
import { SessionComposer } from '@/components/sessions/SessionComposer';
import { requireSession, tenantOf } from '@/server/auth/session';
import { loadComposerData } from '@/server/sessions/composer';
import { todayISO } from '@/domain/dates';

export const metadata: Metadata = { title: 'New session note' };

export default async function NewSessionPage({ searchParams }: { searchParams: Promise<{ participant?: string }> }) {
  const user = await requireSession();
  const { participant } = await searchParams;
  const data = await loadComposerData(tenantOf(user), participant ?? null);
  const selected = data.participants.find((p) => p.id === participant) ? participant! : null;
  return (
    <>
      <PageHeader eyebrow="Session notes" title={selected ? `Note for ${data.participants.find((p) => p.id === selected)!.name}` : 'New session note'} />
      <SessionComposer
        participants={data.participants}
        participantId={selected}
        goals={selected ? data.goals : []}
        supportItems={data.supportItems}
        discipline={user.discipline}
        today={todayISO()}
      />
    </>
  );
}
