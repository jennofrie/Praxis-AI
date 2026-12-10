import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { REPORT_TYPES } from '@/domain/report-drafting';
import type { ReportListItem } from '@/server/reports/queries';
import { fmtDate } from '@/lib/format';

export function ReportList({ reports, showParticipant = true }: { reports: ReportListItem[]; showParticipant?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {reports.map((r) => (
        <li key={r.id}>
          <Link href={`/app/reports/${r.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-surface-2/50">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-medium text-ink">
                {REPORT_TYPES[r.reportType].label}
                {showParticipant ? <span className="font-normal text-ink-3"> · {r.participantName}</span> : null}
              </div>
              <div className="text-[12.5px] text-ink-3">
                {fmtDate(r.periodStart)} – {fmtDate(r.periodEnd)} · {r.authorName} · drafted {r.provider === 'offline' ? 'offline' : `with ${r.provider}`}
              </div>
            </div>
            {r.status === 'signed' ? (
              <Badge tone="positive">Signed {r.signedAt ? fmtDate(r.signedAt.toISOString().slice(0, 10)) : ''}</Badge>
            ) : r.canSign ? (
              <Badge tone="info">Ready to sign</Badge>
            ) : (
              <Badge tone="caution">Draft · needs review</Badge>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
