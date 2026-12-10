'use client';

import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import type { FormState } from '@/server/forms';
import { Button, type ButtonProps } from './button';
import { Field, Input, Select, Textarea } from './field';
import { Notice } from './misc';

const FormStateContext = createContext<FormState>({});

/** Provides a form action's state to the fields inside it, so they show their own errors and echo values. */
export function FormStateProvider({ state, children }: { state: FormState; children: ReactNode }) {
  return <FormStateContext.Provider value={state}>{children}</FormStateContext.Provider>;
}

export function useFieldState(name: string): { error?: string; value?: string } {
  const s = useContext(FormStateContext);
  return { error: s.fieldErrors?.[name], value: s.values?.[name] };
}

export function SubmitButton({ children, pendingText, ...props }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.error) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [state]);
  if (!state.error && !state.message) return null;
  return (
    <div ref={ref}>
      {state.error ? <Notice tone="danger">{state.error}</Notice> : <Notice tone="positive">{state.message}</Notice>}
    </div>
  );
}

interface BaseFieldProps {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  defaultValue?: string | number | null;
  className?: string;
  required?: boolean;
}

export function TextField({
  name,
  label,
  hint,
  defaultValue,
  className,
  required,
  ...input
}: BaseFieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name' | 'defaultValue'>) {
  const { error, value } = useFieldState(name);
  const id = `f-${name}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <Input
        id={id}
        name={name}
        required={required}
        defaultValue={value ?? (defaultValue === null || defaultValue === undefined ? undefined : String(defaultValue))}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...input}
      />
    </Field>
  );
}

export function TextAreaField({
  name,
  label,
  hint,
  defaultValue,
  className,
  required,
  ...input
}: BaseFieldProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'name' | 'defaultValue'>) {
  const { error, value } = useFieldState(name);
  const id = `f-${name}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <Textarea
        id={id}
        name={name}
        required={required}
        defaultValue={value ?? (defaultValue === null || defaultValue === undefined ? undefined : String(defaultValue))}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...input}
      />
    </Field>
  );
}

export function SelectField({
  name,
  label,
  hint,
  defaultValue,
  className,
  required,
  options,
  placeholder,
  ...input
}: BaseFieldProps & { options: { value: string; label: string }[]; placeholder?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name' | 'defaultValue'>) {
  const { error, value } = useFieldState(name);
  const id = `f-${name}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Field id={id} label={label} hint={hint} error={error} className={className}>
      <Select
        id={id}
        name={name}
        required={required}
        defaultValue={value ?? (defaultValue === null || defaultValue === undefined ? '' : String(defaultValue))}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...input}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}
