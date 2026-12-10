import Link from 'next/link';
import { Activity, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/misc';
import { TrendChart } from '@/components/measures/TrendChart';
import { ChangeBadge } from '@/components/measures/ChangeBadge';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { groupByInstrument, listParticipantMeasuresTx } from '@/server/measures/queries';
import { getInstrument } from '@/domain/measures/registry';
import { summariseSeries } from '@/domain/measures/change';
import { fmtDate } from '@/lib/format';

export default async function ParticipantMeasures({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const rows = await withTenant(ctx, (tx) => listParticipantMeasuresTx(tx, ctx, id, { includeVoided: true }));
  const live = rows.filter((r) => !r.voidedAt);
  const groups = [...groupByInstrument(live).entries()];
  const voided = rows.filter((r) => r.voidedAt);

  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Activity />}
          title="No measures yet"
          body="Administer a baseline. Every later result is judged against it with the instrument’s reliable-change threshold."
          action={
            <ButtonLink href={`/app/measures/new?participant=${id}`}>
              <Plus /> Administer a measure
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <ButtonLink href={`/app/measures/new?participant=${id}`} size="sm">
          <Plus /> Administer
        </ButtonLink>
      </div>
      {groups.map(([instId, series]) => {
        const inst = getInstrument(instId);
        const s = summariseSeries(inst, series.map((r) => ({ date: r.administeredOn, total: r.total })))!;
        return (
          <Card key={instId}>
            <CardHeader
              eyebrow={inst.name}
              title={`${inst.shortName}: ${s.baseline.total} → ${s.latest.total}${inst.unit ?? ''}`}
              description={s.count > 1 ? s.sinceBaseline.summary : 'Baseline recorded. Change is measured from here.'}
              action={s.count > 1 ? <ChangeBadge change={s.sinceBaseline} /> : <Badge>Baseline</Badge>}
            />
            <CardBody className="grid gap-6 lg:grid-cols-[1fr_240px]">
              <TrendChart instrument={inst} points={series.map((r) => ({ id: r.id, date: r.administeredOn, total: r.total }))} />
              <ul className="space-y-1.5 text-[13px]">
                {[...series].reverse().map((r) => (
                  <li key={r.id}>
                    <Link href={`/app/measures/${r.id}`} className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 rounded-full px-2 py-1.5 hover:bg-white/[0.05]">
                      <span className="numeric whitespace-nowrap text-ink-3">{fmtDate(r.administeredOn)}</span>
                      <span className="numeric text-right text-ink">{r.total}</span>
                      <span className={`col-span-2 truncate text-[11.5px] ${r.bandLevel >= 3 ? 'text-danger' : r.bandLevel >= 1 ? 'text-caution' : 'text-positive'}`}>{r.band}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        );
      })}
      {voided.length ? (
        <p className="text-[12.5px] text-ink-3">
          {voided.length} voided result{voided.length > 1 ? 's' : ''} excluded from trends:{' '}
          {voided.map((v, i) => (
            <span key={v.id}>
              {i ? ', ' : ''}
              <Link className="underline" href={`/app/measures/${v.id}`}>
                {getInstrument(v.instrument).shortName} {fmtDate(v.administeredOn)}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
