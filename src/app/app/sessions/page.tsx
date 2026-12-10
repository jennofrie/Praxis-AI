import type { Metadata } from 'next';
import Link from 'next/link';
import { NotebookPen, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { SessionList } from '@/components/sessions/SessionList';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listSessions } from '@/server/sessions/queries';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Session notes' };

const VIEWS = [
  { key: 'mine', label: 'My notes' },
  { key: 'drafts', label: 'My drafts' },
  { key: 'all', label: 'Whole practice' },
] as const;

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await requireSession();
  const { view = 'mine' } = await searchParams;
  const v = VIEWS.find((x) => x.key === view)?.key ?? 'mine';
  const sessions = await listSessions(tenantOf(user), { mine: v !== 'all', status: v === 'drafts' ? 'draft' : undefined });
  return (
    <>
      <PageHeader
        eyebrow="Clinical record"
        title="Session notes"
        description="Drafts are due within 24 hours and overdue after 48. Signed notes are locked; corrections are amendments."
        actions={
          <ButtonLink href="/app/sessions/new">
            <Plus /> New note
          </ButtonLink>
        }
      />
      <nav className="mb-4 flex gap-1" aria-label="Filter">
        {VIEWS.map((x) => (
          <Link key={x.key} href={`?view=${x.key}`} aria-current={v === x.key ? 'page' : undefined} className={cn('rounded-full px-3 py-1.5 text-[13px]', v === x.key ? 'glass-active text-white' : 'text-ink-2 hover:bg-white/[0.05]')}>
            {x.label}
          </Link>
        ))}
      </nav>
      <Card className="overflow-hidden">
        {sessions.length ? (
          <SessionList sessions={sessions} now={new Date()} />
        ) : (
          <EmptyState icon={<NotebookPen />} title="No notes here" body="Notes you write appear here, with their signing status." action={<ButtonLink href="/app/sessions/new">Write a note</ButtonLink>} />
        )}
      </Card>
    </>
  );
}
