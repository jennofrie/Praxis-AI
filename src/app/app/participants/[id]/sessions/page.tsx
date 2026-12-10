import { NotebookPen, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, Notice } from '@/components/ui/misc';
import { SessionList } from '@/components/sessions/SessionList';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listSessions } from '@/server/sessions/queries';

export default async function ParticipantSessions({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ deleted?: string }> }) {
  const { id } = await params;
  const { deleted } = await searchParams;
  const user = await requireSession();
  const sessions = await listSessions(tenantOf(user), { participantId: id });
  return (
    <div className="space-y-4">
      {deleted ? <Notice tone="positive">Draft deleted.</Notice> : null}
      <Card className="overflow-hidden">
        {sessions.length ? (
          <SessionList sessions={sessions} showParticipant={false} now={new Date()} />
        ) : (
          <EmptyState
            icon={<NotebookPen />}
            title="No session notes yet"
            action={
              <ButtonLink href={`/app/sessions/new?participant=${id}`}>
                <Plus /> Write the first note
              </ButtonLink>
            }
          />
        )}
      </Card>
    </div>
  );
}
