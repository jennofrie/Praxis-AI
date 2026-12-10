'use client';

import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import type { FormState } from '@/server/forms';
import { FormMessage, FormStateProvider } from './form-kit';

/**
 * A form bound to a server action. It shows the action's message, gives fields
 * their errors, and resets after a successful submit when `resetOnSuccess` is set.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = true,
  onSuccess,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
  }, [state, resetOnSuccess, onSuccess]);
  return (
    <form ref={ref} action={formAction} className={className} noValidate>
      <FormStateProvider state={state}>
        <FormMessage state={state} />
        {children}
      </FormStateProvider>
    </form>
  );
}
