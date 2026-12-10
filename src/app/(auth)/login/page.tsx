import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/LoginForm';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Sign in' };
const delay = (s: string) => ({ '--en-delay': s }) as CSSProperties;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; signedOut?: string }> }) {
  if (await getSession()) redirect('/app');
  const { next, signedOut } = await searchParams;
  return (
    <>
      <p className="en-lift eyebrow" style={delay('0.3s')}>
        Welcome back
      </p>
      <h1 className="en-wipe display mt-3 text-[32px] leading-[1.15] sm:text-[36px]" style={delay('0.4s')}>
        Sign in to Praxis.
      </h1>
      <p className="en-lift mt-3 text-[15.5px] leading-relaxed text-ink-2" style={delay('0.6s')}>
        Your caseload, measures and drafts are where you left them.
      </p>
      <div className="en-lift mt-8" style={delay('0.75s')}>
        <LoginForm next={next?.startsWith('/app') ? next : undefined} demoHint={process.env.NODE_ENV !== 'production'} signedOut={Boolean(signedOut)} />
        <p className="mt-7 text-center text-[14px] text-ink-2">
          New to Praxis?{' '}
          <Link href="/signup" className="font-[506] text-ink underline decoration-hair-strong underline-offset-4 transition-colors hover:decoration-accent">
            Create a practice workspace
          </Link>
        </p>
      </div>
    </>
  );
}
