'use client';

import { ActionForm } from '@/components/ui/ActionForm';
import { SubmitButton, TextAreaField, TextField } from '@/components/ui/form-kit';
import { amendSession } from '@/server/sessions/actions';

export function AmendmentForm({ sessionId }: { sessionId: string }) {
  return (
    <ActionForm action={amendSession} className="space-y-4">
      <input type="hidden" name="id" value={sessionId} />
      <TextField name="reason" label="Reason for amendment" placeholder="Correct the home exercise dosage" />
      <TextAreaField name="body" label="Amendment" rows={3} hint="Appended to the record with your name and the time. The original note is not changed." />
      <div className="flex justify-end">
        <SubmitButton size="sm" pendingText="Adding…">
          Add amendment
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
