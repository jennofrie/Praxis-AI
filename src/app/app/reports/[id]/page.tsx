import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Notice, PageHeader } from '@/components/ui/misc';
import { ReportStudio } from '@/components/reports/ReportStudio';
import { requireSession, tenantOf } from '@/server/auth/session';
import { audit, withTenant } from '@/server/db/tenant';
import { getReportTx } from '@/server/reports/queries';
import { deleteDraftReport } from '@/server/reports/actions';
import { REPORT_TYPES } from '@/domain/report-drafting';
import { fmtDate, fmtDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Report Studio' };

export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ drafted?: string }> }) {
  const { id } = await params;
  const { drafted } = await searchParams;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const r = await withTenant(ctx, async (tx) => {
    const report = await getReportTx(tx, ctx, id);
    if (report) await audit(tx, ctx, { action: 'read', entity: 'reports', entityId: id });
    return report;
  });
  if (!r) notFound();
  const signed = r.status === 'signed';

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`/app/participants/${r.participantId}/reports`}>
            {r.participantName} · Report Studio
          </Link>
        }
        title={REPORT_TYPES[r.reportType].label}
        description={`${fmtDate(r.periodStart)} – ${fmtDate(r.periodEnd)} · prepared by ${r.authorName}`}
        actions={
          <div className="flex items-center gap-2">
            {signed ? <Badge tone="positive">Signed {fmtDateTime(r.signedAt)} by {r.signedByName}</Badge> : <Badge tone="caution">Draft</Badge>}
            {!signed && r.authorId === user.userId ? (
              <form action={deleteDraftReport}>
                <input type="hidden" name="id" value={r.id} />
                <button className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] text-ink-3 hover:bg-danger-soft hover:text-danger">
                  <Trash2 className="size-4" /> Delete draft
                </button>
              </form>
            ) : null}
          </div>
        }
      />
      {drafted ? (
        <div className="mb-5">
          <Notice tone="info" title="Draft ready for your review">
            {r.provider === 'offline' ? 'Drafted by the offline engine from the evidence pack.' : `Drafted with ${r.model}.`} Software has checked every citation and figure. Complete the
            highlighted placeholders, review the wording, then sign.
          </Notice>
        </div>
      ) : null}
      <ReportStudio
        id={r.id}
        signed={signed}
        sections={r.sections}
        pack={r.evidencePack}
        check={r.verification}
        isAuthor={r.authorId === user.userId}
        provenance={{ provider: r.provider, model: r.model, routing: r.verification?.routing, fallbackReason: r.verification?.fallbackReason }}
      />
      <p className="mt-6 text-[12px] text-ink-3">
        Version history: {r.versions.map((v) => `v${v.version} ${v.reason.toLowerCase()} (${fmtDateTime(v.createdAt)})`).join(' · ')}
      </p>
    </>
  );
}
