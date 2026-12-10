import 'server-only';
import type { Tx } from '@/server/db/client';
import type { TenantContext } from '@/server/db/tenant';
import type { GasLevel } from '@/domain/gas';

export interface GasScale {
  levelM2: string;
  levelM1: string;
  level0: string;
  levelP1: string;
  levelP2: string;
}

export interface GoalReview {
  id: string;
  reviewDate: string;
  gasLevel: GasLevel;
  note: string | null;
  reviewedBy: string | null;
}

export interface Goal {
  id: string;
  title: string;
  participantWords: string | null;
  domain: string;
  discipline: string | null;
  status: 'active' | 'achieved' | 'paused' | 'discontinued';
  baseline: string | null;
  targetDate: string | null;
  gasWeight: number;
  planId: string | null;
  createdAt: Date;
  scale: GasScale | null;
  reviews: GoalReview[];
}

export async function listGoalsTx(tx: Tx, ctx: TenantContext, participantId: string): Promise<Goal[]> {
  const goals = await tx<(Omit<Goal, 'scale' | 'reviews'> & Partial<GasScale> & { hasScale: boolean })[]>`
    select g.id, g.title, g.participant_words, g.domain, g.discipline, g.status, g.baseline, g.target_date, g.gas_weight, g.plan_id, g.created_at,
           s.goal_id is not null as has_scale, s.level_m2, s.level_m1, s.level_0, s.level_p1, s.level_p2
    from goals g left join gas_scales s on s.goal_id = g.id
    where g.participant_id = ${participantId} and g.org_id = ${ctx.orgId}
    order by case g.status when 'active' then 0 when 'paused' then 1 when 'achieved' then 2 else 3 end, g.created_at`;
  if (goals.length === 0) return [];
  const reviews = await tx<(GoalReview & { goalId: string })[]>`
    select r.id, r.goal_id, r.review_date, r.gas_level, r.note, u.full_name as reviewed_by
    from goal_reviews r left join app_users u on u.id = r.reviewed_by
    where r.goal_id in ${tx(goals.map((g) => g.id))}
    order by r.review_date desc, r.created_at desc`;
  return goals.map((g) => ({
    id: g.id,
    title: g.title,
    participantWords: g.participantWords,
    domain: g.domain,
    discipline: g.discipline,
    status: g.status,
    baseline: g.baseline,
    targetDate: g.targetDate,
    gasWeight: g.gasWeight,
    planId: g.planId,
    createdAt: g.createdAt,
    scale: g.hasScale
      ? { levelM2: g.levelM2 ?? '', levelM1: g.levelM1 ?? '', level0: g.level0 ?? '', levelP1: g.levelP1 ?? '', levelP2: g.levelP2 ?? '' }
      : null,
    reviews: reviews.filter((r) => r.goalId === g.id),
  }));
}
