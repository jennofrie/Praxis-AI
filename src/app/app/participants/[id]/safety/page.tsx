import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CareTeamForm, ConsentForm, RiskForm, RiskUpdateForm } from '@/components/record/SafetyForms';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { consentState, listCareTeamTx, listConsentsTx, listRisksTx } from '@/server/safety/queries';
import { revokeConsent } from '@/server/safety/actions';
import { listClinicians } from '@/server/participants/queries';
import { CARE_DISCIPLINES, CONSENT_KINDS, RISK_KINDS } from '@/domain/ndis';
import { todayISO } from '@/domain/dates';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';
import { now } from '@/lib/clock';

export default async function SafetyTab({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const today = todayISO();
  const [d, colleagues] = await Promise.all([
    withTenant(ctx, async (tx) => ({
      consents: await listConsentsTx(tx, ctx, id),
      risks: await listRisksTx(tx, ctx, id),
      team: await listCareTeamTx(tx, ctx, id),
    })),
    listClinicians(ctx),
  ]);
  const nowMs = now().getTime();

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        <Card>
          <CardHeader eyebrow="Risk register" title={`${d.risks.filter((r) => r.status !== 'resolved').length} open`} description="Risks raised manually, from critical measure items, or from AI cues you accepted." />
          <CardBody className="space-y-4">
            {d.risks.length === 0 ? <p className="text-[13px] text-ink-3">No risks recorded.</p> : null}
            {d.risks.map((r) => {
              const overdue = r.reportable && r.notifyBy && r.status !== 'resolved' && r.notifyBy.getTime() < nowMs;
              return (
                <div key={r.id} className={cn('rounded-2xl border p-4', r.status === 'resolved' ? 'border-hair opacity-70' : r.severity === 'critical' || r.severity === 'high' ? 'border-danger/30 bg-danger-soft/40' : 'border-caution/30')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={r.severity === 'critical' || r.severity === 'high' ? 'danger' : r.severity === 'medium' ? 'caution' : 'neutral'}>{r.severity}</Badge>
                    <Badge>{RISK_KINDS[r.kind]}</Badge>
                    {r.source === 'measure' ? <Badge tone="info">From measure</Badge> : null}
                    <Badge tone={r.status === 'resolved' ? 'positive' : r.status === 'monitoring' ? 'caution' : 'danger'}>{r.status}</Badge>
                  </div>
                  <div className="mt-2 text-[14px] font-medium text-ink">{r.title}</div>
                  {r.detail ? <p className="mt-1 whitespace-pre-line text-[13px] text-ink-2">{r.detail}</p> : null}
                  <p className="mt-2 text-[12px] text-ink-3">
                    Raised {fmtDateTime(r.raisedAt)}
                    {r.raisedBy ? ` by ${r.raisedBy}` : ''}
                  </p>
                  {r.reportable && r.notifyBy ? (
                    <p className={cn('mt-1 text-[12.5px] font-medium', overdue ? 'text-danger' : 'text-caution')}>
                      Reportable incident: notify the NDIS Commission by {fmtDateTime(r.notifyBy)}
                      {overdue ? ' (overdue)' : ''}
                    </p>
                  ) : null}
                  {r.status === 'resolved' ? (
                    <p className="mt-2 text-[12.5px] text-ink-2">
                      Resolved {fmtDateTime(r.resolvedAt)} by {r.resolvedBy}: {r.resolutionNote}
                    </p>
                  ) : (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-[12.5px] text-ink-3 hover:text-ink">Update or resolve</summary>
                      <div className="mt-3">
                        <RiskUpdateForm participantId={id} riskId={r.id} status={r.status} />
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </CardBody>
        </Card>
        <Card>
          <CardHeader eyebrow="New" title="Raise a risk" />
          <CardBody>
            <RiskForm participantId={id} />
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader eyebrow="Consent register" title="Consents" description="AI drafting with participant data needs a current AI-processing consent." />
          <CardBody className="space-y-3">
            {d.consents.length === 0 ? <p className="text-[13px] text-ink-3">No consents recorded.</p> : null}
            {d.consents.map((c) => {
              const st = consentState(c, today);
              return (
                <div key={c.id} className="flex items-start justify-between gap-3 border-b border-hair pb-3 last:border-0">
                  <div className="text-[13px]">
                    <div className="font-medium text-ink">{CONSENT_KINDS[c.kind]}</div>
                    <div className="text-[12px] text-ink-3">
                      {c.method} · {fmtDate(c.grantedOn)}
                      {c.expiresOn ? ` → ${fmtDate(c.expiresOn)}` : ' · no expiry'}
                      {c.recordedBy ? ` · ${c.recordedBy}` : ''}
                    </div>
                    {c.notes ? <div className="mt-1 text-[12.5px] text-ink-2">{c.notes}</div> : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge tone={st === 'active' ? 'positive' : st === 'expiring' ? 'caution' : 'danger'}>{st}</Badge>
                    {st === 'active' || st === 'expiring' ? (
                      <form action={revokeConsent}>
                        <input type="hidden" name="participantId" value={id} />
                        <input type="hidden" name="consentId" value={c.id} />
                        <button className="text-[11.5px] text-ink-3 underline-offset-2 hover:text-danger hover:underline">Revoke</button>
                      </form>
                    ) : null}
                  </div>
                </div>
              );
            })}
            <details className="pt-1">
              <summary className="cursor-pointer text-[13px] font-medium text-ink-2 hover:text-ink">Record a consent</summary>
              <div className="mt-4">
                <ConsentForm participantId={id} today={today} />
              </div>
            </details>
          </CardBody>
        </Card>
        <Card>
          <CardHeader eyebrow="People" title="Care team" description="Who is involved in this participant’s supports, inside and outside the practice." />
          <CardBody className="space-y-3">
            {d.team.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-3 text-[13px]">
                <div>
                  <div className="font-medium text-ink">{m.name}</div>
                  <div className="text-[12px] text-ink-3">
                    {m.roleLabel} · {CARE_DISCIPLINES[m.discipline as keyof typeof CARE_DISCIPLINES] ?? m.discipline}
                    {m.organisation && !m.internal ? ` · ${m.organisation}` : ''}
                  </div>
                </div>
                <Badge tone={m.internal ? 'info' : 'neutral'}>{m.internal ? 'Practice' : 'External'}</Badge>
              </div>
            ))}
            <details className="pt-1">
              <summary className="cursor-pointer text-[13px] font-medium text-ink-2 hover:text-ink">Add someone</summary>
              <div className="mt-4">
                <CareTeamForm participantId={id} colleagues={colleagues} />
              </div>
            </details>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
