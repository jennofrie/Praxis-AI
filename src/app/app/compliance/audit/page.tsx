import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/misc';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Audit log' };

const ENTITIES = ['sessions', 'measure_administrations', 'participants', 'reports', 'risk_flags', 'consents', 'ai_runs', 'app_users'];

interface AuditRow {
  id: number;
  action: string;
  entity: string;
  entityId: string | null;
  summary: string | null;
  detail: { changed?: string[] } | null;
  actor: string | null;
  createdAt: Date;
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string }> }) {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const { entity } = await searchParams;
  const rows = await withTenant(ctx, (tx) => tx<AuditRow[]>`
    select a.id, a.action, a.entity, a.entity_id, a.summary, a.detail, u.full_name as actor, a.created_at
    from audit_log a left join app_users u on u.id = a.actor_id
    where a.org_id = ${ctx.orgId} ${entity && ENTITIES.includes(entity) ? tx`and a.entity = ${entity}` : tx``}
    order by a.created_at desc, a.id desc limit 300`);
  return (
    <>
      <PageHeader eyebrow="Compliance" title="Audit log" description="Append-only. Written by database triggers on every clinical change and by the app for reads, exports, sign-ins and AI runs. It records which fields changed, never their clinical content." />
      <nav className="mb-4 flex flex-wrap gap-1 text-[12.5px]">
        {['', ...ENTITIES].map((e) => (
          <Link key={e || 'all'} href={e ? `?entity=${e}` : '/app/compliance/audit'} className={cn('rounded-full px-2.5 py-1', (entity ?? '') === e ? 'glass-active text-white' : 'text-ink-2 hover:bg-white/[0.05]')}>
            {e ? e.replace(/_/g, ' ') : 'All'}
          </Link>
        ))}
      </nav>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-hair text-xs uppercase tracking-wide text-ink-3">
              <th className="px-5 py-3 font-medium">When</th>
              <th className="px-3 py-3 font-medium">Who</th>
              <th className="px-3 py-3 font-medium">Action</th>
              <th className="px-3 py-3 font-medium">Record</th>
              <th className="px-5 py-3 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-hair last:border-0">
                <td className="numeric whitespace-nowrap px-5 py-2.5 text-ink-3">{fmtDateTime(r.createdAt)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-ink-2">{r.actor ?? 'System'}</td>
                <td className="px-3 py-2.5">
                  <Badge tone={r.action === 'delete' ? 'danger' : r.action === 'create' ? 'positive' : r.action === 'ai_run' ? 'accent' : r.action === 'read' || r.action === 'export' ? 'info' : 'neutral'}>{r.action}</Badge>
                </td>
                <td className="px-3 py-2.5 text-ink-2">
                  {r.entity.replace(/_/g, ' ')} <span className="numeric text-[11px] text-ink-3">{r.entityId?.slice(0, 8)}</span>
                </td>
                <td className="px-5 py-2.5 text-ink-3">{r.summary ?? (r.detail?.changed ? `changed: ${r.detail.changed.join(', ')}` : '')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
