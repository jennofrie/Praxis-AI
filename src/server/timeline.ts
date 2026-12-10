import 'server-only';
import type { Tx } from '@/server/db/client';
import type { TenantContext } from '@/server/db/tenant';
import { getInstrument, isInstrumentId } from '@/domain/measures/registry';

export type TimelineKind = 'session' | 'amendment' | 'measure' | 'goal_review' | 'risk' | 'consent' | 'report' | 'plan';

export interface TimelineEvent {
  kind: TimelineKind;
  id: string;
  at: Date;
  date: string;
  title: string;
  detail: string | null;
  actor: string | null;
  href: string | null;
  tone: 'neutral' | 'positive' | 'caution' | 'danger' | 'info' | 'accent';
}

/** One chronological stream of everything that happened in a participant's record. */
export async function participantTimelineTx(tx: Tx, ctx: TenantContext, participantId: string, limit = 40): Promise<TimelineEvent[]> {
  const rows = await tx<TimelineEvent[]>`
    select * from (
      select 'session'::text as kind, s.id, s.created_at as at, s.session_date::text as date,
             case when s.status = 'signed' then 'Session note signed' else 'Session note (draft)' end || ' · ' || s.duration_minutes || ' min' as title,
             left(regexp_replace(coalesce(nullif(s.soap ->> 'a', ''), s.note), '\\s+', ' ', 'g'), 160) as detail,
             u.full_name as actor, '/app/sessions/' || s.id as href,
             case when s.status = 'signed' then 'neutral' else 'caution' end as tone
      from sessions s join app_users u on u.id = s.clinician_id where s.participant_id = ${participantId}
      union all
      select 'amendment', a.id, a.created_at, (a.created_at at time zone 'Australia/Sydney')::date::text,
             'Note amended', a.reason, u.full_name, '/app/sessions/' || a.session_id, 'info'
      from session_amendments a join sessions s on s.id = a.session_id join app_users u on u.id = a.author_id where s.participant_id = ${participantId}
      union all
      select 'measure', m.id, m.created_at, m.administered_on::text,
             m.instrument || ' · ' || trim(trailing '.' from to_char(m.total, 'FM999990.9')) || ' · ' || m.band,
             case when m.voided_at is not null then 'Voided: ' || m.voided_reason else null end,
             u.full_name, '/app/measures/' || m.id,
             case when jsonb_array_length(m.critical) > 0 then 'danger' when m.voided_at is not null then 'neutral' else 'info' end
      from measure_administrations m join app_users u on u.id = m.administered_by where m.participant_id = ${participantId}
      union all
      select 'goal_review', r.id, r.created_at, r.review_date::text,
             'Goal attainment ' || case when r.gas_level > 0 then '+' else '' end || r.gas_level || ' · ' || g.title, r.note, u.full_name,
             null, case when r.gas_level >= 0 then 'positive' else 'caution' end
      from goal_reviews r join goals g on g.id = r.goal_id left join app_users u on u.id = r.reviewed_by where g.participant_id = ${participantId}
      union all
      select 'risk', f.id, f.raised_at, (f.raised_at at time zone 'Australia/Sydney')::date::text,
             initcap(f.severity) || ' risk raised · ' || f.title, f.detail, u.full_name, null,
             case when f.status = 'resolved' then 'neutral' else 'danger' end
      from risk_flags f left join app_users u on u.id = f.raised_by where f.participant_id = ${participantId}
      union all
      select 'consent', c.id, c.created_at, c.granted_on::text,
             'Consent recorded · ' || replace(c.kind, '_', ' '), case when c.revoked_at is not null then 'Revoked' else null end,
             u.full_name, null, 'accent'
      from consents c left join app_users u on u.id = c.recorded_by where c.participant_id = ${participantId}
      union all
      select 'report', r.id, r.created_at, (r.created_at at time zone 'Australia/Sydney')::date::text,
             case when r.status = 'signed' then 'Report signed · ' else 'Report drafted · ' end || r.title, null, u.full_name,
             '/app/reports/' || r.id, case when r.status = 'signed' then 'positive' else 'neutral' end
      from reports r join app_users u on u.id = r.author_id where r.participant_id = ${participantId}
      union all
      select 'plan', p.id, p.created_at, p.start_date::text,
             'NDIS plan ' || to_char(p.start_date, 'DD Mon YYYY') || ' – ' || to_char(p.end_date, 'DD Mon YYYY'), null, null, null, 'neutral'
      from ndis_plans p where p.participant_id = ${participantId}
    ) e
    where exists (select 1 from participants pp where pp.id = ${participantId} and pp.org_id = ${ctx.orgId})
    order by e.date desc, e.at desc
    limit ${limit}`;
  // Measure titles start with the instrument id; show its clinical short name instead.
  return rows.map((r) => {
    if (r.kind !== 'measure') return r;
    const [id, ...rest] = r.title.split(' · ');
    return { ...r, title: [isInstrumentId(id ?? '') ? getInstrument(id!).shortName : id, ...rest].join(' · ') };
  });
}
