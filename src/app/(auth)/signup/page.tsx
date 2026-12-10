import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignupForm } from '@/components/auth/SignupForm';
import { TypedHeadline } from '@/components/marketing/TypedHeadline';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Create your practice' };

export default async function SignupPage() {
  if (await getSession()) redirect('/app');
  return (
    <>
      <TypedHeadline text="set up your practice." className="mb-6" />
      <p className="mb-10 max-w-md text-lg leading-relaxed text-ink-2 md:text-xl">It takes a minute. Your pricing catalogue and governance defaults are ready on day one.</p>
      <div className="animate-rise [animation-delay:150ms]">
        <SignupForm />
        <p className="mt-8 text-[15px] text-ink-3">
          Already have an account?{' '}
          <Link href="/login" className="text-ink underline underline-offset-4 transition-opacity hover:opacity-60">
            Sign in
          </Link>
        </p>
      </div>
    </>
  );
}
