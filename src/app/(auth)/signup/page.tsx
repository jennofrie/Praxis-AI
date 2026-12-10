import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignupForm } from '@/components/auth/SignupForm';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Create your practice' };

export default async function SignupPage() {
  if (await getSession()) redirect('/app');
  return (
    <>
      <div className="eyebrow mb-3">Start a workspace</div>
      <h1 className="display text-[40px] leading-[1.05] text-ink">Set up your practice</h1>
      <p className="mt-3 text-[14.5px] text-ink-2">It takes a minute. Your pricing catalogue and governance defaults are ready on day one.</p>
      <div className="mt-8">
        <SignupForm />
      </div>
      <p className="mt-8 text-center text-[13.5px] text-ink-3">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
          Sign in
        </Link>
      </p>
    </>
  );
}
