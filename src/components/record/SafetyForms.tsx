'use client';

import { ActionForm } from '@/components/ui/ActionForm';
import { SelectField, SubmitButton, TextAreaField, TextField } from '@/components/ui/form-kit';
import { CARE_DISCIPLINES, CONSENT_KINDS, RISK_KINDS } from '@/domain/ndis';
import { addCareTeamMember, raiseRisk, recordConsent, updateRisk } from '@/server/safety/actions';

const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

export function ConsentForm({ participantId, today }: { participantId: string; today: string }) {
  return (
    <ActionForm action={recordConsent} className="space-y-4">
      <input type="hidden" name="participantId" value={participantId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="kind" label="Consent for" options={opts(CONSENT_KINDS)} defaultValue="ai_processing" />
        <SelectField name="method" label="Obtained" defaultValue="written" options={[{ value: 'written', label: 'Written' }, { value: 'verbal', label: 'Verbal' }, { value: 'digital', label: 'Digital' }]} />
        <TextField name="grantedOn" label="Granted on" type="date" defaultValue={today} />
        <TextField name="expiresOn" label="Expires on" type="date" hint="Leave blank if open-ended." />
      </div>
      <TextAreaField name="notes" label="Notes" rows={2} placeholder="Scope, who consented (participant or nominee), any limits" />
      <div className="flex justify-end">
        <SubmitButton size="sm" pendingText="Saving…">
          Record consent
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function RiskForm({ participantId }: { participantId: string }) {
  return (
    <ActionForm action={raiseRisk} className="space-y-4">
      <input type="hidden" name="participantId" value={participantId} />
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField name="kind" label="Type" options={opts(RISK_KINDS)} defaultValue="other" />
        <SelectField
          name="severity"
          label="Severity"
          defaultValue="medium"
          options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' }]}
        />
        <label className="flex items-center gap-2 self-end pb-2.5 text-[13px] text-ink-2">
          <input type="checkbox" name="reportable" className="size-4 accent-[var(--danger)]" /> Reportable incident
        </label>
      </div>
      <TextField name="title" label="Summary" placeholder="Increased falls at home over the past fortnight" />
      <TextAreaField name="detail" label="Detail and immediate actions" rows={3} />
      <div className="flex justify-end">
        <SubmitButton size="sm" variant="danger" pendingText="Raising…">
          Raise risk
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function RiskUpdateForm({ participantId, riskId, status }: { participantId: string; riskId: string; status: string }) {
  return (
    <ActionForm action={updateRisk} className="space-y-3">
      <input type="hidden" name="participantId" value={participantId} />
      <input type="hidden" name="riskId" value={riskId} />
      <TextAreaField name="resolutionNote" label="Update or resolution" rows={2} />
      <div className="flex justify-end gap-2">
        {status === 'open' ? (
          <SubmitButton size="sm" variant="secondary" name="status" value="monitoring">
            Move to monitoring
          </SubmitButton>
        ) : null}
        <SubmitButton size="sm" name="status" value="resolved">
          Resolve
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function CareTeamForm({ participantId, colleagues }: { participantId: string; colleagues: { id: string; fullName: string }[] }) {
  return (
    <ActionForm action={addCareTeamMember} className="space-y-4">
      <input type="hidden" name="participantId" value={participantId} />
      <SelectField name="userId" label="Colleague in this practice" placeholder="External person (enter below)" options={colleagues.map((c) => ({ value: c.id, label: c.fullName }))} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="externalName" label="External name" />
        <TextField name="externalOrg" label="Organisation" />
        <TextField name="externalEmail" label="Email" type="email" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="discipline" label="Discipline" options={opts(CARE_DISCIPLINES)} defaultValue="support_coordination" />
        <TextField name="roleLabel" label="Role" defaultValue="Treating clinician" />
      </div>
      <div className="flex justify-end">
        <SubmitButton size="sm" variant="secondary" pendingText="Adding…">
          Add to care team
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
