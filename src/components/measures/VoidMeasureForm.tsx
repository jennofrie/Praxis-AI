'use client';

import { ActionForm } from '@/components/ui/ActionForm';
import { SubmitButton, TextField } from '@/components/ui/form-kit';
import { voidMeasure } from '@/server/measures/actions';

export function VoidMeasureForm({ id }: { id: string }) {
  return (
    <ActionForm action={voidMeasure} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <TextField name="reason" label="Reason for voiding" placeholder="Entered against the wrong participant" />
      <SubmitButton size="sm" variant="danger" pendingText="Voiding…">
        Void result
      </SubmitButton>
    </ActionForm>
  );
}
