'use client';

import { useActionState, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Notice } from '@/components/ui/misc';
import { signUp, type AuthFormState } from '@/server/auth/actions';
import { cn } from '@/lib/cn';

function strength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!pw) return { score: 0, label: '' };
  let s = 0;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^a-zA-Z0-9]/.test(pw)) s++;
  const score = Math.min(4, pw.length < 12 ? Math.min(s, 1) : s) as 0 | 1 | 2 | 3 | 4;
  return { score, label: ['Too short', 'Weak', 'Fair', 'Strong', 'Excellent'][score]! };
}

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUp, {});
  const [pw, setPw] = useState('');
  const st = useMemo(() => strength(pw), [pw]);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const err = (k: string) => ({ 'aria-invalid': Boolean(fe[k]), 'aria-describedby': fe[k] ? `${k}-error` : undefined });

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="fullName" label="Full name" error={fe.fullName}>
          <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={v.fullName} {...err('fullName')} />
        </Field>
        <Field id="discipline" label="Discipline" error={fe.discipline}>
          <Select id="discipline" name="discipline" required defaultValue={v.discipline ?? ''} {...err('discipline')}>
            <option value="" disabled>
              Choose…
            </option>
            <option value="occupational_therapy">Occupational therapy</option>
            <option value="psychology">Psychology</option>
            <option value="physiotherapy">Physiotherapy</option>
            <option value="speech_pathology">Speech pathology</option>
            <option value="other">Other allied health</option>
          </Select>
        </Field>
      </div>
      <Field id="orgName" label="Practice name" hint="You become the practice admin and can invite colleagues." error={fe.orgName}>
        <Input id="orgName" name="orgName" autoComplete="organization" required defaultValue={v.orgName} {...err('orgName')} />
      </Field>
      <Field id="email" label="Work email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} {...err('email')} />
      </Field>
      <Field id="password" label="Password" hint="At least 12 characters, mixing letters with numbers or symbols." error={fe.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          {...err('password')}
        />
        <div className="flex items-center gap-2 pt-1" aria-live="polite">
          <div className="flex flex-1 gap-1">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={cn(
                  'h-[3px] flex-1 rounded-full bg-white/10 transition-colors',
                  st.score >= n && (st.score <= 1 ? 'bg-danger' : st.score === 2 ? 'bg-caution' : 'bg-positive'),
                )}
              />
            ))}
          </div>
          <span className="w-16 text-right text-[11.5px] text-ink-3">{st.label}</span>
        </div>
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? 'Creating your practice…' : 'Create practice workspace'}
        {!pending ? <ArrowRight /> : null}
      </Button>
      <p className="text-[12px] leading-relaxed text-ink-3">
        Praxis stores clinical records for your practice only. AI drafting uses participant information only when a current AI-processing consent is recorded.
      </p>
    </form>
  );
}
