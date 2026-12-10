import Link from 'next/link';
import { Lock, PenLine } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { SessionListItem } from '@/server/sessions/queries';
import { noteTimeliness } from '@/domain/compliance/timeliness';
import { SESSION_MODES } from '@/domain/ndis';
import { formatMoney } from '@/domain/pricing';
import { fmtDate, minutesLabel } from '@/lib/format';

export function SessionList({ sessions, showParticipant = true, now }: { sessions: SessionListItem[]; showParticipant?: boolean; now: Date }) {
  return (
    <ul className="divide-y divide-line">
      {sessions.map((s) => {
        const t = noteTimeliness({ sessionDate: s.sessionDate, signedAt: s.signedAt, createdAt: s.createdAt }, now);
        return (
          <li key={s.id}>
            <Link href={`/app/sessions/${s.id}`} className="flex gap-4 px-5 py-4 hover:bg-surface-2/50">
              <div className="w-16 shrink-0 text-center">
                <div className="display text-[22px] leading-none text-ink">{s.sessionDate.slice(8, 10)}</div>
                <div className="mt-1 text-[11px] uppercase tracking-wide text-ink-3">{fmtDate(s.sessionDate, 'day').split(' ').slice(0, 1).join('')} {fmtDate(s.sessionDate).split(' ')[1]}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {showParticipant ? <span className="text-[14px] font-medium text-ink">{s.participantName}</span> : null}
                  <span className="text-[12.5px] text-ink-3">
                    {minutesLabel(s.durationMinutes)} · {SESSION_MODES[s.mode]} · {s.clinicianName}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[13px] text-ink-2">{s.excerpt.trim() || <span className="italic text-ink-3">No note text yet</span>}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {s.status === 'signed' ? (
                  <Badge tone="positive">
                    <Lock className="size-3" /> Signed
                  </Badge>
                ) : (
                  <Badge tone={t === 'overdue' ? 'danger' : t === 'due' ? 'caution' : 'neutral'}>
                    <PenLine className="size-3" /> {t === 'overdue' ? 'Overdue draft' : t === 'due' ? 'Sign today' : 'Draft'}
                  </Badge>
                )}
                {s.amendments > 0 ? <span className="text-[11.5px] text-info">{s.amendments} amendment{s.amendments > 1 ? 's' : ''}</span> : null}
                {s.billable && s.amountCents ? <span className="numeric text-[12px] text-ink-3">{formatMoney(s.amountCents)}</span> : null}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
