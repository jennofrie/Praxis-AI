import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignupForm } from '@/components/auth/SignupForm';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Create your practice' };
const delay = (s: string) => ({ '--en-delay': s }) as CSSProperties;

export default async function SignupPage() {
  if (await getSession()) redirect('/app');
  return (
    <>
      <p className="en-lift eyebrow" style={delay('0.3s')}>
        Start a workspace
      </p>
      <h1 className="en-wipe display mt-3 text-[32px] leading-[1.15] sm:text-[36px]" style={delay('0.4s')}>
        Set up your practice.
      </h1>
      <p className="en-lift mt-3 text-[15.5px] leading-relaxed text-ink-2" style={delay('0.6s')}>
        It takes a minute. Your pricing catalogue and governance defaults are ready on day one.
      </p>
      <div className="en-lift mt-8" style={delay('0.75s')}>
        <SignupForm />
        <p className="mt-7 text-center text-[14px] text-ink-2">
          Already have an account?{' '}
          <Link href="/login" className="font-[506] text-ink underline decoration-hair-strong underline-offset-4 transition-colors hover:decoration-accent">
            Sign in
          </Link>
        </p>
      </div>
    </>
  );
}
