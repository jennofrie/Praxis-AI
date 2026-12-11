import Link from 'next/link';
import { Activity, CalendarRange, FileCheck2, NotebookPen, PenLine, ShieldAlert, ShieldCheck, Target } from 'lucide-react';
import type { TimelineEvent, TimelineKind } from '@/server/timeline';
import { fmtDate } from '@/lib/format';
import { cn } from '@/lib/cn';

const ICONS: Record<TimelineKind, typeof Activity> = {
  session: NotebookPen,
  amendment: PenLine,
  measure: Activity,
  goal_review: Target,
  risk: ShieldAlert,
  consent: ShieldCheck,
  report: FileCheck2,
  plan: CalendarRange,
};

const TONE: Record<TimelineEvent['tone'], string> = {
  neutral: 'text-ink-3 bg-white/[0.03]',
  positive: 'text-positive bg-positive-soft',
  caution: 'text-caution bg-caution-soft',
  danger: 'text-danger bg-danger-soft',
  info: 'text-info bg-info-soft',
  accent: 'text-accent bg-accent-soft',
};

export function Timeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) return <p className="py-6 text-center text-[13px] text-ink-3">Nothing recorded yet.</p>;
  return (
    <ol className="relative">
      {events.map((e, i) => {
        const Icon = ICONS[e.kind];
        const body = (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[13.5px] font-medium text-ink">{e.title}</span>
              <span className="numeric shrink-0 text-[11.5px] text-ink-3">{fmtDate(e.date)}</span>
            </div>
            {e.detail ? <p className="mt-0.5 line-clamp-2 text-[12.5px] text-ink-3">{e.detail}</p> : null}
            {e.actor ? <p className="mt-0.5 text-[11.5px] text-ink-3">{e.actor}</p> : null}
          </>
        );
        return (
          <li key={`${e.kind}-${e.id}`} className="relative flex gap-3 pb-5 last:pb-0">
            {i < events.length - 1 ? <span className="absolute left-[13px] top-7 bottom-0 w-px bg-line" aria-hidden /> : null}
            <span className={cn('relative z-10 grid size-7 shrink-0 place-items-center rounded-full', TONE[e.tone])}>
              <Icon className="size-3.5" />
            </span>
            {e.href ? (
              <Link href={e.href} className="-m-1 min-w-0 flex-1 rounded-xl p-1 hover:bg-white/[0.05]">
                {body}
              </Link>
            ) : (
              <div className="min-w-0 flex-1">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
