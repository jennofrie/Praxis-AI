import Link from 'next/link';
import { AuthAside } from '@/components/auth/AuthAside';
import { Wordmark } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/shell/ThemeToggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <AuthAside />
      <div className="relative flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 md:px-10">
          <Link href="/" className="rounded-md lg:invisible" aria-label="Praxis home">
            <Wordmark />
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-16 md:px-10">
          <div className="w-full max-w-[420px] animate-rise">{children}</div>
        </div>
      </div>
    </div>
  );
}
