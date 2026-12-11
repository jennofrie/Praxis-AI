import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/misc';
import { Card } from '@/components/ui/card';
import { InstrumentForm } from '@/components/measures/InstrumentForm';
import { requireSession, tenantOf } from '@/server/auth/session';
import { listParticipants } from '@/server/participants/queries';
import { INSTRUMENT_LIST, isInstrumentId } from '@/domain/measures/registry';
import { todayISO } from '@/domain/dates';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Administer a measure' };

export default async function NewMeasurePage({ searchParams }: { searchParams: Promise<{ participant?: string; instrument?: string }> }) {
  const user = await requireSession();
  const { participant, instrument } = await searchParams;
  const participants = await listParticipants(tenantOf(user), { status: 'active' });
  const selected = participants.find((p) => p.id === participant);
  const inst = instrument && isInstrumentId(instrument) ? instrument : null;
  const ordered = [...INSTRUMENT_LIST].sort((a, b) => Number(b.disciplines.includes(user.discipline)) - Number(a.disciplines.includes(user.discipline)));

  return (
    <>
      <PageHeader eyebrow="Outcome Measures Lab" title={selected ? `${selected.preferredName ?? selected.firstName} ${selected.lastName}` : 'Administer a measure'} description="Exact scoring, severity bands and reliable change against the participant’s baseline." />
      <div className="mb-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="max-h-[420px] overflow-y-auto p-2">
          <div className="eyebrow px-3 py-2">1 · Participant</div>
          {participants.map((p) => (
            <Link
              key={p.id}
              href={{ query: { participant: p.id, ...(inst ? { instrument: inst } : {}) } }}
              className={cn('block rounded-xl px-3 py-2 text-[13.5px]', p.id === participant ? 'glass-active text-white' : 'text-ink-2 hover:bg-white/[0.05]')}
            >
              {p.preferredName ?? p.firstName} {p.lastName}
            </Link>
          ))}
        </Card>
        <div>
          <div className="eyebrow mb-3">2 · Instrument</div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ordered.map((i) => (
              <Link
                key={i.id}
                href={{ query: { ...(participant ? { participant } : {}), instrument: i.id } }}
                className={cn(
                  'rounded-2xl border p-4 transition-colors',
                  inst === i.id ? 'glass-active border-transparent' : 'border-hair bg-white/[0.03] hover:border-hair-strong hover:bg-white/[0.05]',
                )}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="display text-[20px]">{i.shortName}</span>
                  <span className="text-[11px] text-ink-3">{i.kind === 'timed' ? 'Timed' : `${i.items.length} items`}</span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-snug text-ink-2">{i.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
      {selected && inst ? <InstrumentForm key={`${selected.id}-${inst}`} participantId={selected.id} instrumentId={inst} today={todayISO()} /> : null}
    </>
  );
}
