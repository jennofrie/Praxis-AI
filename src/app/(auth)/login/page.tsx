import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/LoginForm';
import { TypedHeadline } from '@/components/marketing/TypedHeadline';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; signedOut?: string }> }) {
  if (await getSession()) redirect('/app');
  const { next, signedOut } = await searchParams;
  return (
    <>
      <TypedHeadline text="welcome back." className="mb-6" />
      <p className="mb-10 max-w-md text-lg leading-relaxed text-ink-2 md:text-xl">Your caseload, measures and drafts are where you left them.</p>
      <div className="animate-rise [animation-delay:150ms]">
        <LoginForm next={next?.startsWith('/app') ? next : undefined} demoHint={process.env.NODE_ENV !== 'production'} signedOut={Boolean(signedOut)} />
        <p className="mt-8 text-[15px] text-ink-3">
          New to Praxis?{' '}
          <Link href="/signup" className="text-ink underline underline-offset-4 transition-opacity hover:opacity-60">
            Create a practice workspace
          </Link>
        </p>
      </div>
    </>
  );
}
