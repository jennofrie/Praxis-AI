'use client';

import { useActionState, useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/misc';
import { signIn, type AuthFormState } from '@/server/auth/actions';

export function LoginForm({ next, demoHint, signedOut }: { next?: string; demoHint: boolean; signedOut?: boolean }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signIn, {});
  const [show, setShow] = useState(false);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {state.error ? <Notice tone="danger">{state.error}</Notice> : signedOut ? <Notice tone="positive">You have been signed out.</Notice> : null}
      <Field id="email" label="Work email" error={fe.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          autoFocus
          defaultValue={state.values?.email ?? (demoHint ? 'demo@praxis.local' : '')}
          aria-invalid={Boolean(fe.email)}
          aria-describedby={fe.email ? 'email-error' : undefined}
        />
      </Field>
      <Field id="password" label="Password" error={fe.password}>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            required
            className="pr-14"
            aria-invalid={Boolean(fe.password)}
            aria-describedby={fe.password ? 'password-error' : undefined}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-full text-ink-3 transition-colors hover:bg-white/[0.07] hover:text-ink"
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
        {!pending ? <ArrowRight /> : null}
      </Button>
      {demoHint ? (
        <p className="rounded-2xl border border-dashed border-hair-strong bg-white/[0.03] px-5 py-3.5 text-[13px] text-ink-3">
          Local demo: <span className="numeric text-ink-2">demo@praxis.local</span> / <span className="numeric text-ink-2">praxis-demo-2026</span>. This hint is hidden in production.
        </p>
      ) : null}
    </form>
  );
}
