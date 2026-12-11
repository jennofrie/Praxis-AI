import { NextResponse } from 'next/server';
import { getSession, tenantOf } from '@/server/auth/session';
import { audit, withTenant } from '@/server/db/tenant';
import { getReportTx } from '@/server/reports/queries';
import { renderReportPdf } from '@/server/pdf/report-pdf';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const { id } = await params;
  const ctx = tenantOf(user);
  const report = await withTenant(ctx, async (tx) => {
    const r = await getReportTx(tx, ctx, id);
    if (r) await audit(tx, ctx, { action: 'export', entity: 'reports', entityId: id, summary: r.status === 'signed' ? 'Signed PDF exported' : 'Draft PDF previewed' });
    return r;
  });
  if (!report) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const bytes = await renderReportPdf(report);
  const safeName = report.participantName.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${report.reportType}-${safeName}-${report.status}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
