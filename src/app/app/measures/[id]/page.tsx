import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Notice, PageHeader } from '@/components/ui/misc';
import { ButtonLink } from '@/components/ui/button';
import { TrendChart } from '@/components/measures/TrendChart';
import { ChangeBadge } from '@/components/measures/ChangeBadge';
import { VoidMeasureForm } from '@/components/measures/VoidMeasureForm';
import { requireSession, tenantOf } from '@/server/auth/session';
import { audit, withTenant } from '@/server/db/tenant';
import { getMeasureTx, listParticipantMeasuresTx } from '@/server/measures/queries';
import { getInstrument } from '@/domain/measures/registry';
import { assessChange, assessSubscaleChange } from '@/domain/measures/change';
import { fmtDate, fmtDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Measure result' };

export default async function MeasurePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const data = await withTenant(ctx, async (tx) => {
    const m = await getMeasureTx(tx, ctx, id);
    if (!m) return null;
    await audit(tx, ctx, { action: 'read', entity: 'measure_administrations', entityId: id });
    const series = (await listParticipantMeasuresTx(tx, ctx, m.participantId)).filter((r) => r.instrument === m.instrument);
    return { m, series };
  });
  if (!data) notFound();
  const { m, series } = data;
  const inst = getInstrument(m.instrument);
  const idx = series.findIndex((s) => s.id === m.id);
  const baseline = series[0];
  const previous = idx > 0 ? series[idx - 1] : undefined;
  const sinceBaseline = baseline && baseline.id !== m.id && !m.voidedAt ? assessChange(inst, baseline, m) : null;
  const sincePrevious = previous && !m.voidedAt ? assessChange(inst, previous, m) : null;

  return (
    <>
      <PageHeader
        eyebrow={<Link href={`/app/participants/${m.participantId}/measures`}>{m.participantName} · Measures</Link>}
        title={`${inst.shortName} · ${fmtDate(m.administeredOn, 'long')}`}
        description={`${inst.name}. Administered by ${m.administeredBy}.`}
        actions={
          <ButtonLink href={`/app/measures/new?participant=${m.participantId}&instrument=${m.instrument}`} variant="secondary" size="sm">
            Administer again
          </ButtonLink>
        }
      />
      <div className="space-y-4">
        {saved ? <Notice tone="positive">Result saved and scored.</Notice> : null}
        {m.voidedAt ? (
          <Notice tone="caution" title={`Voided ${fmtDateTime(m.voidedAt)}`}>
            {m.voidedReason}. Excluded from trends, change calculations and reports.
          </Notice>
        ) : null}
        {m.critical.length && !m.voidedAt ? (
          <div role="alert" className="flex gap-3 rounded-lg border border-danger/40 bg-danger-soft p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
            <div>
              <div className="text-[14px] font-semibold text-danger">Safety flag raised</div>
              {m.critical.map((c) => (
                <p key={c.message} className="mt-1 text-[13.5px] text-ink">
                  {c.message}
                </p>
              ))}
              <Link href={`/app/participants/${m.participantId}/safety`} className="mt-2 inline-block text-[13px] font-medium text-danger underline">
                Open the risk register
              </Link>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader eyebrow="Trajectory" title={`${series.length} administration${series.length === 1 ? '' : 's'}`} description="Severity bands, the reliable-change envelope around the baseline, and the clinical cutoff." />
            <CardBody>
              <TrendChart instrument={inst} points={series.map((s) => ({ id: s.id, date: s.administeredOn, total: s.total }))} />
            </CardBody>
          </Card>
          {inst.items.length ? (
            <Card>
              <CardHeader eyebrow="Responses" title="Item by item" />
              <CardBody className="p-0">
                <ol className="divide-y divide-line text-[13px]">
                  {inst.items.map((it, i) => {
                    const v = m.responses[i];
                    const opt = it.options.find((o) => o.value === v);
                    return (
                      <li key={it.id} className="grid grid-cols-[28px_1fr_auto] gap-3 px-5 py-2.5">
                        <span className="numeric text-ink-3">{i + 1}</span>
                        <span className="text-ink-2">{it.text}</span>
                        <span className="text-right text-ink">
                          <span className="numeric mr-2 text-ink-3">{v}</span>
                          {opt?.label}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </CardBody>
            </Card>
          ) : null}
        </div>
        <aside className="space-y-6">
          <Card>
            <CardBody className="p-6">
              <div className="eyebrow">Total</div>
              <div className="display mt-2 text-[64px] leading-none text-ink">
                {m.total}
                <span className="text-[24px] text-ink-3">{inst.unit ?? `/${inst.max}`}</span>
              </div>
              <div className="mt-3">
                <Badge tone={m.bandLevel >= 3 ? 'danger' : m.bandLevel >= 1 ? 'caution' : 'positive'}>{m.band}</Badge>
              </div>
              {m.subscales ? (
                <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
                  {Object.entries(m.subscales).map(([k, v]) => {
                    const prevSub = previous?.subscales?.[k]?.score;
                    const sc = prevSub !== undefined ? assessSubscaleChange(inst, k, prevSub, v.score) : null;
                    return (
                      <div key={k} className="flex items-center justify-between gap-2">
                        <dt className="capitalize text-ink-2">{k}</dt>
                        <dd className="flex items-center gap-2">
                          <span className="numeric text-ink">{v.score}</span>
                          <Badge tone={v.band.level >= 3 ? 'danger' : v.band.level >= 1 ? 'caution' : 'positive'}>{v.band.label}</Badge>
                          {sc && sc.direction !== 'no-reliable-change' ? <span className={sc.direction === 'improved' ? 'text-positive' : 'text-danger'}>{sc.direction === 'improved' ? '↓' : '↑'}</span> : null}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              ) : null}
            </CardBody>
          </Card>
          <Card>
            <CardHeader eyebrow="Change" title="Is it real?" />
            <CardBody className="space-y-4 text-[13px]">
              {sincePrevious ? (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-ink-3">Since previous ({fmtDate(previous!.administeredOn)})</span>
                    <ChangeBadge change={sincePrevious} />
                  </div>
                  <p className="text-ink-2">{sincePrevious.summary}</p>
                </div>
              ) : null}
              {sinceBaseline ? (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-ink-3">Since baseline ({fmtDate(baseline!.administeredOn)})</span>
                    <ChangeBadge change={sinceBaseline} />
                  </div>
                  <p className="text-ink-2">{sinceBaseline.summary}</p>
                </div>
              ) : null}
              {!sincePrevious && !sinceBaseline ? <p className="text-ink-3">{m.voidedAt ? 'Voided results are not compared.' : 'This is the baseline. Change is measured from here.'}</p> : null}
              <p className="border-t border-line pt-3 text-[11.5px] text-ink-3">Reliable change threshold: {inst.reliableChange.value}{inst.unit ?? ''}. {inst.reliableChange.source}</p>
            </CardBody>
          </Card>
          {m.notes ? (
            <Card>
              <CardHeader eyebrow="Notes" title="Context" />
              <CardBody className="text-[13px] text-ink-2">{m.notes}</CardBody>
            </Card>
          ) : null}
          {!m.voidedAt ? (
            <Card>
              <CardBody>
                <details>
                  <summary className="cursor-pointer text-[13px] text-ink-3 hover:text-ink">Void this result</summary>
                  <div className="mt-3">
                    <VoidMeasureForm id={m.id} />
                  </div>
                </details>
              </CardBody>
            </Card>
          ) : null}
        </aside>
      </div>
    </>
  );
}
