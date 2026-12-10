import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, Plus } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/misc';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listRecentMeasures } from '@/server/measures/queries';
import { INSTRUMENT_LIST, getInstrument } from '@/domain/measures/registry';
import { fmtDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Outcome measures' };

export default async function MeasuresPage() {
  const user = await requireSession();
  const recent = await listRecentMeasures(tenantOf(user), 40);
  return (
    <>
      <PageHeader
        eyebrow="Outcome Measures Lab"
        title="Outcome measures"
        description="Validated instruments, scored exactly. Change counts only when it clears the reliable-change threshold."
        actions={
          <ButtonLink href="/app/measures/new">
            <Plus /> Administer
          </ButtonLink>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <CardHeader eyebrow="Practice" title="Recent administrations" />
          {recent.length === 0 ? (
            <EmptyState icon={<Activity />} title="No measures yet" body="Administer a baseline to start tracking reliable change." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-line text-[11.5px] uppercase tracking-[0.08em] text-ink-3">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Participant</th>
                    <th className="px-3 py-3 font-medium">Instrument</th>
                    <th className="px-3 py-3 font-medium">Score</th>
                    <th className="px-5 py-3 font-medium">Band</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((m) => (
                    <tr key={m.id} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                      <td className="numeric whitespace-nowrap px-5 py-2.5 text-ink-3">{fmtDate(m.administeredOn)}</td>
                      <td className="px-3 py-2.5">
                        <Link href={`/app/measures/${m.id}`} className="font-medium text-ink hover:underline">
                          {m.participantName}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-ink-2">{getInstrument(m.instrument).shortName}</td>
                      <td className="numeric px-3 py-2.5 text-ink">{m.total}</td>
                      <td className="px-5 py-2.5">
                        <span className="flex items-center gap-2">
                          <Badge tone={m.bandLevel >= 3 ? 'danger' : m.bandLevel >= 1 ? 'caution' : 'positive'}>{m.band}</Badge>
                          {m.critical.length ? <Badge tone="danger">Safety</Badge> : null}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader eyebrow="Library" title="Instruments" description="All are public domain or free for clinical use." />
          <CardBody className="divide-y divide-line py-0">
            {INSTRUMENT_LIST.map((i) => (
              <div key={i.id} className="py-3.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[14px] font-semibold text-ink">{i.shortName}</span>
                  <span className="numeric text-[11.5px] text-ink-3">RC ≥ {i.reliableChange.value}{i.unit ?? ''}</span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-ink-2">{i.description}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
