import { Target } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/misc';
import { GoalReviewForm, NewGoalForm } from '@/components/record/GoalForms';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { listGoalsTx } from '@/server/goals/queries';
import { setGoalStatus } from '@/server/goals/actions';
import { gasInterpretation, gasTScore, GAS_LEVELS, type GasLevel } from '@/domain/gas';
import { GOAL_DOMAINS } from '@/domain/ndis';
import { todayISO } from '@/domain/dates';
import { fmtDate } from '@/lib/format';
import { cn } from '@/lib/cn';

export default async function GoalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const goals = await withTenant(ctx, (tx) => listGoalsTx(tx, ctx, id));
  const rated = goals.filter((g) => g.status !== 'discontinued' && g.reviews[0]);
  const t = rated.length ? gasTScore(rated.map((g) => ({ weight: g.gasWeight, level: g.reviews[0]!.gasLevel as GasLevel }))) : null;
  const today = todayISO();

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader eyebrow="New goal" title="Add a goal with its attainment scale" description="Linked to the participant’s current NDIS plan automatically." />
          <CardBody>
            <NewGoalForm participantId={id} />
          </CardBody>
        </Card>
        <Card className="flex flex-col justify-between p-5">
          <div>
            <div className="eyebrow">Aggregate GAS T-score</div>
            <div className="display mt-3 text-[56px] leading-none text-ink">{t !== null ? t.toFixed(1) : '—'}</div>
            <p className="mt-2 text-[13px] text-ink-2">{t !== null ? gasInterpretation(t) : 'Rate at least one goal to calculate.'}</p>
          </div>
          <p className="mt-6 text-[12px] leading-relaxed text-ink-3">
            Kiresuk–Sherman formula with weighted goals and ρ = 0.3. A score of 50 means goals were met as expected; each 10 points is one standard deviation.
          </p>
        </Card>
      </div>

      {goals.length === 0 ? (
        <Card>
          <EmptyState icon={<Target />} title="No goals yet" body="Goals with attainment scales let Praxis compute GAS T-scores and cite progress in reports." />
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {goals.map((g, idx) => {
          const latest = g.reviews[0];
          const scale = g.scale ? { levelM2: g.scale.levelM2, levelM1: g.scale.levelM1, level0: g.scale.level0, levelP1: g.scale.levelP1, levelP2: g.scale.levelP2 } : null;
          return (
            <Card key={g.id} className={cn(g.status === 'discontinued' && 'opacity-60')}>
              <CardHeader
                eyebrow={`G${idx + 1} · ${GOAL_DOMAINS[g.domain as keyof typeof GOAL_DOMAINS] ?? g.domain} · weight ${g.gasWeight}`}
                title={g.title}
                description={g.participantWords ? `“${g.participantWords.replace(/^[“"]|[”"]$/g, '')}”` : undefined}
                action={<Badge tone={g.status === 'achieved' ? 'positive' : g.status === 'active' ? 'info' : 'neutral'}>{g.status}</Badge>}
              />
              <CardBody className="space-y-4">
                {g.baseline ? (
                  <p className="text-[13px] text-ink-2">
                    <span className="text-ink-3">Baseline:</span> {g.baseline}
                  </p>
                ) : null}
                {scale ? (
                  <ol className="overflow-hidden rounded-md border border-line text-[12.5px]">
                    {[...GAS_LEVELS].reverse().map((l) => {
                      const text = scale[l.level === -2 ? 'levelM2' : l.level === -1 ? 'levelM1' : l.level === 0 ? 'level0' : l.level === 1 ? 'levelP1' : 'levelP2'];
                      const current = latest?.gasLevel === l.level;
                      return (
                        <li key={l.level} className={cn('grid grid-cols-[40px_1fr] border-b border-line last:border-0', current && 'bg-accent-soft')}>
                          <span className={cn('numeric grid place-items-center border-r border-line font-medium', current ? 'text-accent' : 'text-ink-3')}>
                            {l.level > 0 ? `+${l.level}` : l.level}
                          </span>
                          <span className={cn('px-3 py-1.5', current ? 'font-medium text-ink' : 'text-ink-2')}>{text}</span>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}
                {g.reviews.length ? (
                  <div>
                    <div className="eyebrow mb-1.5">Attainment history</div>
                    <ul className="space-y-1 text-[12.5px]">
                      {g.reviews.slice(0, 4).map((r) => (
                        <li key={r.id} className="flex gap-3">
                          <span className="numeric w-20 shrink-0 text-ink-3">{fmtDate(r.reviewDate)}</span>
                          <span className="numeric w-6 shrink-0 font-medium text-ink">{r.gasLevel > 0 ? `+${r.gasLevel}` : r.gasLevel}</span>
                          <span className="text-ink-2">{r.note ?? ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {g.status === 'active' ? (
                  <div className="border-t border-line pt-4">
                    <GoalReviewForm participantId={id} goalId={g.id} scale={scale} today={today} />
                  </div>
                ) : null}
                <form action={setGoalStatus} className="flex flex-wrap gap-1.5 border-t border-line pt-3">
                  <input type="hidden" name="participantId" value={id} />
                  <input type="hidden" name="goalId" value={g.id} />
                  <span className="mr-auto self-center text-[12px] text-ink-3">{g.targetDate ? `Review by ${fmtDate(g.targetDate)}` : 'No review date'}</span>
                  {(['active', 'paused', 'achieved', 'discontinued'] as const)
                    .filter((s) => s !== g.status)
                    .map((s) => (
                      <button key={s} name="status" value={s} className="rounded-md px-2 py-1 text-[12px] text-ink-3 hover:bg-surface-2 hover:text-ink">
                        Mark {s}
                      </button>
                    ))}
                </form>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
