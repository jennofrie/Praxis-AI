import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/ui/misc';
import { AgentChat, type ChatMessage } from '@/components/agent/AgentChat';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { aiStatus } from '@/server/ai/status';
import { fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Caseload agent' };

export default async function AgentPage({ searchParams }: { searchParams: Promise<{ thread?: string }> }) {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const { thread } = await searchParams;
  const { threads, messages } = await withTenant(ctx, async (tx) => {
    const threads = await tx<{ id: string; title: string; updatedAt: Date }[]>`
      select id, title, updated_at from agent_threads where user_id = ${ctx.userId} order by updated_at desc limit 30`;
    const active = thread && threads.some((t) => t.id === thread) ? thread : null;
    const messages = active
      ? await tx<{ role: 'user' | 'assistant'; content: string; toolTrace: { calls?: ChatMessage['trace']; records?: ChatMessage['records']; provider?: string; model?: string; note?: string } }[]>`
          select role, content, tool_trace from agent_messages where thread_id = ${active} order by created_at`
      : [];
    return { threads, messages, active };
  });
  const initial: ChatMessage[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
    trace: m.toolTrace?.calls,
    records: m.toolTrace?.records,
    provider: m.toolTrace?.provider,
    model: m.toolTrace?.model,
    note: m.toolTrace?.note,
  }));
  const activeId = thread && threads.some((t) => t.id === thread) ? thread : null;

  return (
    <>
      <PageHeader eyebrow="Caseload agent" title="Ask your caseload" description="An assistant with read-only tools over your practice’s records. It cannot write, sign or send anything." />
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav className="space-y-1" aria-label="Conversations">
          <Link href="/app/agent" className="mb-2 flex h-9 items-center gap-2 rounded-full border border-hair-strong px-3 text-[13px] font-medium text-ink hover:bg-white/[0.05]">
            <Plus className="size-4" /> New conversation
          </Link>
          {threads.map((t) => (
            <Link key={t.id} href={`/app/agent?thread=${t.id}`} className={cn('block rounded-xl px-3 py-2 text-[13px]', t.id === activeId ? 'bg-white/[0.03] text-ink' : 'text-ink-2 hover:bg-white/[0.05]')}>
              <span className="line-clamp-2">{t.title}</span>
              <span className="text-[11px] text-ink-3">{fmtDateTime(t.updatedAt)}</span>
            </Link>
          ))}
        </nav>
        <AgentChat key={activeId ?? 'new'} threadId={activeId} initial={initial} providerLabel={aiStatus().label} />
      </div>
    </>
  );
}
