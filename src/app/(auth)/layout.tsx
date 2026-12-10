import Link from 'next/link';
import { Wordmark } from '@/components/ui/logo';
import { NeuralMotion } from '@/components/neural/NeuralMotion';
import { neuralVideoMarkup } from '@/components/neural/media';

/**
 * Sign-in and sign-up sit in the landing page's world: the same NEURAL footage under a stronger
 * veil, the same bar, and the form on the panel glass from the burger menu.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="neural-auth relative isolate flex min-h-dvh flex-col">
      <div className="contents" dangerouslySetInnerHTML={{ __html: neuralVideoMarkup('art backdrop-art') }} />
      <div className="backdrop-veil" />
      <header className="relative z-10 flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+22px)] sm:px-10 sm:pt-8">
        <Link href="/" className="en-lift rounded-full" style={{ ['--en-delay' as string]: '0.1s' }} aria-label="Praxis home">
          <Wordmark />
        </Link>
        <Link
          href="/"
          className="en-settle inline-flex h-11 items-center gap-2 rounded-full border border-hair-strong px-5 text-[13.5px] font-[506] text-ink transition-colors hover:bg-white/[0.07]"
          style={{ ['--en-delay' as string]: '0.25s' }}
        >
          Back to home
          <svg viewBox="0 0 10 9" aria-hidden="true" className="h-[9px] w-[10px] fill-none stroke-current" strokeWidth={1.2}>
            <path d="M0 4.5 H9.1 M5.4 0.9 L9.2 4.5 L5.4 8.1" />
          </svg>
        </Link>
      </header>
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="glass-overlay en-settle w-full max-w-[480px] rounded-[28px] px-6 py-8 sm:px-10 sm:py-10" style={{ ['--en-delay' as string]: '0.2s' }}>
          {children}
        </div>
      </main>
      <footer className="en-lift relative z-10 pb-[calc(env(safe-area-inset-bottom)+22px)] text-center text-[13px] font-[521] text-[#f4f8fd]/80" style={{ ['--en-delay' as string]: '0.9s' }}>
        Evidence-grounded NDIS reports · 2026
      </footer>
      <NeuralMotion scope=".neural-auth" />
    </div>
  );
}
