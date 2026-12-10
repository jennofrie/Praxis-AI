import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lock, Trash2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Notice, PageHeader } from '@/components/ui/misc';
import { SessionComposer } from '@/components/sessions/SessionComposer';
import { AmendmentForm } from '@/components/sessions/AmendmentForm';
import { requireSession, tenantOf } from '@/server/auth/session';
import { withTenant } from '@/server/db/tenant';
import { getSessionTx } from '@/server/sessions/queries';
import { loadComposerData } from '@/server/sessions/composer';
import { deleteDraftSession } from '@/server/sessions/actions';
import { audit } from '@/server/db/tenant';
import { noteTimeliness } from '@/domain/compliance/timeliness';
import { SESSION_MODES } from '@/domain/ndis';
import { formatMoney } from '@/domain/pricing';
import { todayISO } from '@/domain/dates';
import { fmtDate, fmtDateTime, minutesLabel } from '@/lib/format';

export const metadata: Metadata = { title: 'Session note' };

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; signed?: string }> }) {
  const { id } = await params;
  const { saved, signed } = await searchParams;
  const user = await requireSession();
  const ctx = tenantOf(user);
  const s = await withTenant(ctx, async (tx) => {
    const row = await getSessionTx(tx, ctx, id);
    if (row) await audit(tx, ctx, { action: 'read', entity: 'sessions', entityId: id });
    return row;
  });
  if (!s) notFound();
  const editable = s.status === 'draft' && s.clinicianId === user.userId;
  const timeliness = noteTimeliness(s, new Date());

  if (editable) {
    const data = await loadComposerData(ctx, s.participantId);
    return (
      <>
        <PageHeader
          eyebrow={<Link href={`/app/participants/${s.participantId}/sessions`}>{s.participantName} · Session notes</Link>}
          title={`Draft note · ${fmtDate(s.sessionDate, 'long')}`}
          actions={
            <form action={deleteDraftSession}>
              <input type="hidden" name="id" value={s.id} />
              <button className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] text-ink-3 hover:bg-danger-soft hover:text-danger">
                <Trash2 className="size-4" /> Delete draft
              </button>
            </form>
          }
        />
        {saved ? <div className="mb-4"><Notice tone="positive">Draft saved.</Notice></div> : null}
        {timeliness === 'overdue' ? (
          <div className="mb-4">
            <Notice tone="danger" title="Overdue">This note is more than 48 hours past the session. Sign it as soon as possible.</Notice>
          </div>
        ) : null}
        <SessionComposer
          participants={data.participants}
          participantId={s.participantId}
          goals={data.goals}
          supportItems={data.supportItems}
          discipline={user.discipline}
          today={todayISO()}
          session={s}
        />
      </>
    );
  }

  const goals = (await loadComposerData(ctx, s.participantId)).goals.filter((g) => s.goalIds.includes(g.id));
  return (
    <>
      <PageHeader
        eyebrow={<Link href={`/app/participants/${s.participantId}/sessions`}>{s.participantName} · Session notes</Link>}
        title={`Session note · ${fmtDate(s.sessionDate, 'long')}`}
        description={`${minutesLabel(s.durationMinutes)} · ${SESSION_MODES[s.mode]}${s.location ? ` · ${s.location}` : ''} · ${s.clinicianName}`}
        actions={
          s.status === 'signed' ? (
            <Badge tone="positive">
              <Lock className="size-3" /> Signed and locked
            </Badge>
          ) : (
            <Badge tone="caution">Draft by {s.clinicianName}</Badge>
          )
        }
      />
      {signed ? <div className="mb-4"><Notice tone="positive" title="Signed">This note is now part of the permanent record.</Notice></div> : null}
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardBody className="space-y-5 p-6">
              {s.note.trim() ? <div className="whitespace-pre-line text-[14.5px] leading-[1.7] text-ink">{s.note}</div> : null}
              {s.soap ? (
                <dl className="grid gap-4 md:grid-cols-2">
                  {(
                    [
                      ['s', 'Subjective'],
                      ['o', 'Objective'],
                      ['a', 'Assessment'],
                      ['p', 'Plan'],
                    ] as const
                  ).map(([k, label]) =>
                    s.soap?.[k] ? (
                      <div key={k} className="rounded-2xl bg-white/[0.03] p-4">
                        <dt className="eyebrow">{label}</dt>
                        <dd className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{s.soap[k]}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
              ) : null}
              {s.aiStructured ? <p className="text-[12px] text-ink-3">SOAP structure drafted with AI assistance and reviewed by the clinician before signing.</p> : null}
              {s.status === 'signed' ? (
                <div className="border-t border-hair pt-4 text-[12.5px] text-ink-3">
                  Electronically signed by <span className="text-ink-2">{s.signedByName}</span> · {fmtDateTime(s.signedAt)}
                </div>
              ) : null}
            </CardBody>
          </Card>

          {s.amendmentList.length ? (
            <Card>
              <CardHeader eyebrow="Amendments" title={`${s.amendmentList.length} amendment${s.amendmentList.length > 1 ? 's' : ''}`} description="Appended after signing. The original note is unchanged." />
              <CardBody className="space-y-4">
                {s.amendmentList.map((a) => (
                  <div key={a.id} className="border-l-2 border-info pl-4">
                    <div className="text-[12.5px] text-ink-3">
                      {fmtDateTime(a.createdAt)} · {a.authorName} · <span className="text-ink-2">{a.reason}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-[13.5px] text-ink">{a.body}</p>
                  </div>
                ))}
              </CardBody>
            </Card>
          ) : null}

          {s.status === 'signed' ? (
            <Card>
              <CardHeader eyebrow="Correct the record" title="Add an amendment" />
              <CardBody>
                <AmendmentForm sessionId={s.id} />
              </CardBody>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader eyebrow="Goals addressed" title={goals.length ? `${goals.length} linked` : 'None linked'} />
            <CardBody className="space-y-2">
              {goals.map((g) => (
                <div key={g.id} className="text-[13px] text-ink">
                  <span className="numeric mr-2 text-[11px] text-ink-3">{g.label}</span>
                  {g.title}
                </div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader eyebrow="Billing" title={s.billable && s.amountCents !== null ? formatMoney(s.amountCents) : 'Not billable'} />
            {s.billable ? (
              <CardBody className="space-y-1 text-[12.5px] text-ink-2">
                <div className="numeric">{s.supportItemCode}</div>
                <div>{s.supportItemName}</div>
                <div className="numeric">
                  {minutesLabel(s.durationMinutes)} at {formatMoney(s.rateCents ?? 0)}/h
                </div>
              </CardBody>
            ) : null}
          </Card>
        </aside>
      </div>
    </>
  );
}
