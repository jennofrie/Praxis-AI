import type { Metadata } from 'next';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Notice, PageHeader } from '@/components/ui/misc';
import { ColleagueForm, PasswordForm, PracticeForm, ProfileForm, SupportItemRow, type PracticeValues } from '@/components/settings/SettingsForms';
import { requireSession, tenantOf } from '@/server/auth/session';
import { DISCIPLINE_LABELS, type Discipline } from '@/server/auth/types';
import { withTenant } from '@/server/db/tenant';
import { listSupportItemsTx } from '@/server/catalogue';
import { setUserActive } from '@/server/settings/actions';
import { aiStatus } from '@/server/ai/status';
import { fmtDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireSession();
  const ctx = tenantOf(user);
  const isAdmin = user.role === 'admin';
  const d = await withTenant(ctx, async (tx) => {
    const [me] = await tx<{ ahpraNumber: string | null }[]>`select ahpra_number from app_users where id = ${user.userId}`;
    const [practice] = await tx<PracticeValues[]>`
      select o.name, o.abn, o.state, s.note_due_hours, s.note_overdue_hours, s.measure_review_days, s.plan_ending_days, s.consent_expiring_days
      from organisations o join org_settings s on s.org_id = o.id where o.id = ${ctx.orgId}`;
    const team = await tx<{ id: string; fullName: string; email: string; discipline: Discipline; role: string; isActive: boolean; lastLoginAt: Date | null }[]>`
      select id, full_name, email, discipline, role, is_active, last_login_at from app_users where org_id = ${ctx.orgId} order by full_name`;
    const items = await listSupportItemsTx(tx, ctx);
    return { me: me!, practice: practice!, team, items };
  });
  const ai = aiStatus();

  return (
    <>
      <PageHeader eyebrow="Settings" title="Settings" description={`${user.orgName} · signed in as ${user.email}${isAdmin ? ' · practice admin' : ''}`} />
      <div className="space-y-6">
        <Card>
          <CardHeader eyebrow="You" title="Profile" />
          <CardBody className="space-y-8">
            <ProfileForm fullName={user.fullName} discipline={user.discipline} ahpra={d.me.ahpraNumber} />
            <div className="border-t border-hair pt-6">
              <PasswordForm />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="Practice" title="Practice and governance" description={isAdmin ? undefined : 'Only a practice admin can change these.'} />
          <CardBody>
            <PracticeForm v={d.practice} disabled={!isAdmin} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="AI" title="AI drafting" description="Provider selection is set by the server environment, never in the browser." action={<Badge tone={ai.provider === 'offline' ? 'neutral' : 'positive'} dot>{ai.label}</Badge>} />
          <CardBody className="space-y-3 text-[13.5px] text-ink-2">
            <p>{ai.description}</p>
            <ul className="list-disc space-y-1 pl-5 text-[13px]">
              <li>Participant data reaches a cloud model only with a current AI-processing consent. Otherwise the offline engine drafts from the record.</li>
              <li>Every run is logged with provider, model, an input hash, latency and outcome, and appears in the audit log.</li>
              <li>Record text is passed as delimited, untrusted data. Instructions inside notes are ignored.</li>
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="People" title="Team" description={`${d.team.filter((t) => t.isActive).length} active`} />
          <CardBody className="space-y-6">
            <ul className="divide-y divide-hair">
              {d.team.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-[14px] font-medium text-ink">
                      {t.fullName} {t.id === user.userId ? <span className="text-ink-3">(you)</span> : null}
                    </div>
                    <div className="text-[12.5px] text-ink-3">
                      {t.email} · {DISCIPLINE_LABELS[t.discipline]} · last sign-in {t.lastLoginAt ? fmtDateTime(t.lastLoginAt) : 'never'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={t.role === 'admin' ? 'accent' : 'neutral'}>{t.role}</Badge>
                    {!t.isActive ? <Badge tone="danger">deactivated</Badge> : null}
                    {isAdmin && t.id !== user.userId ? (
                      <form action={setUserActive}>
                        <input type="hidden" name="userId" value={t.id} />
                        <input type="hidden" name="active" value={t.isActive ? 'false' : 'true'} />
                        <button className="rounded-full px-2 py-1 text-[12px] text-ink-3 hover:bg-white/[0.05] hover:text-ink">{t.isActive ? 'Deactivate' : 'Reactivate'}</button>
                      </form>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {isAdmin ? (
              <div className="border-t border-hair pt-6">
                <div className="mb-3 text-[13px] font-medium text-ink-2">Add a colleague</div>
                <ColleagueForm />
              </div>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader eyebrow="Pricing" title="Support item catalogue" description="Price limits used to compute billing lines. Remote and very remote apply to participants by location." />
          <CardBody>
            <div className="mb-4">
              <Notice tone="caution">Seeded values are illustrative 2025–26 limits. Verify every item against the current NDIS Pricing Arrangements and Price Limits before claiming.</Notice>
            </div>
            {d.items.map((i) => (
              <SupportItemRow
                key={i.id}
                id={i.id}
                code={i.code}
                name={i.name}
                national={i.priceLimitNationalCents}
                remote={i.priceLimitRemoteCents}
                veryRemote={i.priceLimitVeryRemoteCents}
                active={i.active}
                disabled={!isAdmin}
              />
            ))}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
