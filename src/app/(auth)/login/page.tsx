import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/LoginForm';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; signedOut?: string }> }) {
  if (await getSession()) redirect('/app');
  const { next, signedOut } = await searchParams;
  return (
    <>
      <div className="eyebrow mb-3">Welcome back</div>
      <h1 className="display text-[40px] leading-[1.05] text-ink">Sign in to Praxis</h1>
      <p className="mt-3 text-[14.5px] text-ink-2">Your caseload, measures and drafts are where you left them.</p>
      <div className="mt-8">
        <LoginForm next={next?.startsWith('/app') ? next : undefined} demoHint={process.env.NODE_ENV !== 'production'} signedOut={Boolean(signedOut)} />
      </div>
      <p className="mt-8 text-center text-[13.5px] text-ink-3">
        New to Praxis?{' '}
        <Link href="/signup" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Create a practice workspace
        </Link>
      </p>
    </>
  );
}
