'use client';

import { ActionForm } from '@/components/ui/ActionForm';
import { SelectField, SubmitButton, TextField } from '@/components/ui/form-kit';
import { addColleague, changePassword, updatePractice, updateProfile, updateSupportItem } from '@/server/settings/actions';

const DISCIPLINES = [
  { value: 'occupational_therapy', label: 'Occupational therapy' },
  { value: 'psychology', label: 'Psychology' },
  { value: 'physiotherapy', label: 'Physiotherapy' },
  { value: 'speech_pathology', label: 'Speech pathology' },
  { value: 'other', label: 'Other allied health' },
];
const STATES = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'].map((s) => ({ value: s, label: s }));

export function ProfileForm({ fullName, discipline, ahpra }: { fullName: string; discipline: string; ahpra: string | null }) {
  return (
    <ActionForm action={updateProfile} resetOnSuccess={false} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="fullName" label="Full name" defaultValue={fullName} />
        <SelectField name="discipline" label="Discipline" defaultValue={discipline} options={DISCIPLINES} />
        <TextField name="ahpraNumber" label="AHPRA registration" defaultValue={ahpra} placeholder="OCC0001234567" hint="Printed on signed reports." />
      </div>
      <div className="flex justify-end">
        <SubmitButton size="sm">Save profile</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PasswordForm() {
  return (
    <ActionForm action={changePassword} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="current" label="Current password" type="password" autoComplete="current-password" />
        <TextField name="next" label="New password" type="password" autoComplete="new-password" />
        <TextField name="confirm" label="Confirm new password" type="password" autoComplete="new-password" />
      </div>
      <div className="flex justify-end">
        <SubmitButton size="sm" variant="secondary">
          Change password
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export interface PracticeValues {
  name: string;
  abn: string | null;
  state: string;
  noteDueHours: number;
  noteOverdueHours: number;
  measureReviewDays: number;
  planEndingDays: number;
  consentExpiringDays: number;
}

export function PracticeForm({ v, disabled }: { v: PracticeValues; disabled: boolean }) {
  return (
    <ActionForm action={updatePractice} resetOnSuccess={false} className="space-y-5">
      <fieldset disabled={disabled} className="space-y-5 disabled:opacity-70">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField name="name" label="Practice name" defaultValue={v.name} />
          <TextField name="abn" label="ABN" defaultValue={v.abn} inputMode="numeric" />
          <SelectField name="state" label="State" defaultValue={v.state} options={STATES} />
        </div>
        <div>
          <div className="text-[13px] font-medium text-ink-2">Governance rules</div>
          <p className="text-[12.5px] text-ink-3">These drive the attention queue and the Compliance Guard.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <TextField name="noteDueHours" label="Note due (h)" type="number" defaultValue={v.noteDueHours} />
            <TextField name="noteOverdueHours" label="Note overdue (h)" type="number" defaultValue={v.noteOverdueHours} />
            <TextField name="measureReviewDays" label="Measure every (days)" type="number" defaultValue={v.measureReviewDays} />
            <TextField name="planEndingDays" label="Plan ending alert (days)" type="number" defaultValue={v.planEndingDays} />
            <TextField name="consentExpiringDays" label="Consent expiring (days)" type="number" defaultValue={v.consentExpiringDays} />
          </div>
        </div>
        {!disabled ? (
          <div className="flex justify-end">
            <SubmitButton size="sm">Save practice settings</SubmitButton>
          </div>
        ) : null}
      </fieldset>
    </ActionForm>
  );
}

export function SupportItemRow({ id, code, name, national, remote, veryRemote, active, disabled }: { id: string; code: string; name: string; national: number; remote: number; veryRemote: number; active: boolean; disabled: boolean }) {
  return (
    <ActionForm action={updateSupportItem} resetOnSuccess={false} className="border-b border-line py-3 last:border-0">
      <input type="hidden" name="id" value={id} />
      <fieldset disabled={disabled} className="grid items-end gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr_auto_auto]">
        <div className="min-w-0">
          <div className="numeric text-[12px] text-ink-3">{code}</div>
          <div className="truncate text-[13px] text-ink">{name.replace('Assessment, Recommendation, Therapy or Training – ', '')}</div>
        </div>
        <TextField name="national" label="National" defaultValue={(national / 100).toFixed(2)} inputMode="decimal" />
        <TextField name="remote" label="Remote" defaultValue={(remote / 100).toFixed(2)} inputMode="decimal" />
        <TextField name="veryRemote" label="Very remote" defaultValue={(veryRemote / 100).toFixed(2)} inputMode="decimal" />
        <label className="flex h-10 items-center gap-2 text-[12.5px] text-ink-2">
          <input type="checkbox" name="active" defaultChecked={active} className="size-4 accent-[var(--accent)]" /> Active
        </label>
        {!disabled ? (
          <SubmitButton size="md" variant="secondary">
            Save
          </SubmitButton>
        ) : (
          <span />
        )}
      </fieldset>
    </ActionForm>
  );
}

export function ColleagueForm() {
  return (
    <ActionForm action={addColleague} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <TextField name="fullName" label="Full name" />
        <TextField name="email" label="Email" type="email" />
        <SelectField name="discipline" label="Discipline" options={DISCIPLINES} defaultValue="occupational_therapy" />
        <SelectField name="role" label="Role" defaultValue="clinician" options={[{ value: 'clinician', label: 'Clinician' }, { value: 'admin', label: 'Practice admin' }]} />
        <TextField name="password" label="Temporary password" type="password" autoComplete="new-password" />
      </div>
      <div className="flex justify-end">
        <SubmitButton size="sm">Add colleague</SubmitButton>
      </div>
    </ActionForm>
  );
}
