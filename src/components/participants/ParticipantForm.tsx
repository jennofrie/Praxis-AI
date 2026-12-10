'use client';

import { useActionState } from 'react';
import { FormMessage, FormStateProvider, SelectField, SubmitButton, TextAreaField, TextField } from '@/components/ui/form-kit';
import { ButtonLink } from '@/components/ui/button';
import type { FormState } from '@/server/forms';
import type { Clinician, ParticipantDetail } from '@/server/participants/queries';

const STATES = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'].map((s) => ({ value: s, label: s }));

export function ParticipantForm({
  action,
  clinicians,
  participant,
  cancelHref,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  clinicians: Clinician[];
  participant?: ParticipantDetail;
  cancelHref: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const p = participant;
  return (
    <form action={formAction} className="space-y-8" noValidate>
      <FormStateProvider state={state}>
        <FormMessage state={state} />
        {p ? <input type="hidden" name="id" value={p.id} /> : null}

        <Section title="Identity" description="How the participant is named and identified across reports.">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="firstName" label="First name" defaultValue={p?.firstName} required autoComplete="off" />
            <TextField name="lastName" label="Last name" defaultValue={p?.lastName} required autoComplete="off" />
            <TextField name="preferredName" label="Preferred name" hint="Used in reports when set." defaultValue={p?.preferredName} />
            <TextField name="pronouns" label="Pronouns" defaultValue={p?.pronouns} placeholder="e.g. she/her" />
            <TextField name="ndisNumber" label="NDIS number" hint="9 digits." defaultValue={p?.ndisNumber} inputMode="numeric" />
            <TextField name="dateOfBirth" label="Date of birth" type="date" defaultValue={p?.dateOfBirth} />
          </div>
        </Section>

        <Section title="Clinical context" description="Summarised in every report header and handover.">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="primaryDisability" label="Primary disability" defaultValue={p?.primaryDisability} />
            <TextField name="secondaryDisabilities" label="Other conditions" hint="Separate with commas." defaultValue={p?.secondaryDisabilities.join(', ')} />
            <TextAreaField name="communicationNeeds" label="Communication needs and preferences" className="sm:col-span-2" defaultValue={p?.communicationNeeds} rows={3} />
          </div>
        </Section>

        <Section title="Contact and location" description="Location sets the remoteness loading used for price limits.">
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField name="suburb" label="Suburb" defaultValue={p?.suburb} />
            <SelectField name="state" label="State" options={STATES} placeholder="—" defaultValue={p?.state} />
            <SelectField
              name="remoteness"
              label="Remoteness (MMM)"
              defaultValue={p?.remoteness ?? 'national'}
              options={[
                { value: 'national', label: 'Metro / regional (national)' },
                { value: 'remote', label: 'Remote (MMM 6)' },
                { value: 'very_remote', label: 'Very remote (MMM 7)' },
              ]}
            />
            <TextField name="phone" label="Phone" defaultValue={p?.phone} type="tel" />
            <TextField name="email" label="Email" defaultValue={p?.email} type="email" />
            <TextField name="nominee" label="Nominee / guardian" defaultValue={p?.nominee} />
          </div>
        </Section>

        <Section title="Practice" description="Who leads this participant’s care here.">
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              name="primaryClinicianId"
              label="Primary clinician"
              defaultValue={p?.primaryClinicianId ?? ''}
              placeholder="Me"
              options={clinicians.map((c) => ({ value: c.id, label: c.fullName }))}
            />
            <SelectField
              name="status"
              label="Status"
              defaultValue={p?.status ?? 'active'}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'paused', label: 'Paused' },
                { value: 'discharged', label: 'Discharged' },
              ]}
            />
          </div>
        </Section>

        <div className="flex items-center justify-end gap-2 border-t border-line pt-6">
          <ButtonLink href={cancelHref} variant="ghost">
            Cancel
          </ButtonLink>
          <SubmitButton pendingText="Saving…">{p ? 'Save changes' : 'Create participant'}</SubmitButton>
        </div>
      </FormStateProvider>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-6 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-[13px] text-ink-3">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}
