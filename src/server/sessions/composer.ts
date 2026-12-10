import 'server-only';
import { withTenant, type TenantContext } from '@/server/db/tenant';
import { listSupportItemsTx, type SupportItem } from '@/server/catalogue';
import type { ComposerGoal, ComposerParticipant } from '@/components/sessions/SessionComposer';

/** Everything the session composer needs, in one tenant transaction. */
export async function loadComposerData(ctx: TenantContext, participantId: string | null): Promise<{ participants: ComposerParticipant[]; goals: ComposerGoal[]; supportItems: SupportItem[] }> {
  return withTenant(ctx, async (tx) => {
    const participants = await tx<ComposerParticipant[]>`
      select id, coalesce(preferred_name, first_name) || ' ' || last_name as name, remoteness
      from participants where org_id = ${ctx.orgId} and status <> 'discharged' order by lower(last_name), lower(first_name)`;
    const goals = participantId
      ? (
          await tx<{ id: string; title: string }[]>`
            select id, title from goals where participant_id = ${participantId} and org_id = ${ctx.orgId} and status in ('active', 'paused') order by created_at`
        ).map((g, i) => ({ id: g.id, title: g.title, label: `G${i + 1}` }))
      : [];
    const supportItems = await listSupportItemsTx(tx, ctx, { activeOnly: true });
    return { participants, goals, supportItems };
  });
}
