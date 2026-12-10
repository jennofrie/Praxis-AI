import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { HeroVideo } from '@/components/marketing/HeroVideo';
import { TypedHeadline } from '@/components/marketing/TypedHeadline';
import { IntentPills } from '@/components/marketing/IntentPills';
import { EvidenceChainDemo } from '@/components/landing/EvidenceChainDemo';
import { FundingSimulator } from '@/components/landing/FundingSimulator';
import { ChangeExplorer } from '@/components/landing/ChangeExplorer';
import { LanguageLintDemo } from '@/components/landing/LanguageLintDemo';
import { Wordmark } from '@/components/ui/logo';
import { getSession } from '@/server/auth/session';

export default async function LandingPage() {
  const user = await getSession();
  const signedIn = Boolean(user);

  return (
    <div className="light-scope selection:bg-[#EAECE9] selection:text-[#1C2E1E] overflow-x-clip antialiased">
      {/* ── Hero: Motionsites "spade" structure ─────────────────────────── */}
      <div className="relative flex flex-col bg-bg lg:block lg:min-h-dvh">
        <SiteHeader cta={signedIn ? { label: 'Workspace', href: '/app' } : { label: 'Sign in', href: '/login' }} />
        <HeroVideo />
        <div className="relative z-10 order-first flex w-full flex-col bg-bg pb-8 lg:order-none lg:min-h-dvh lg:bg-transparent lg:pb-0">
          <main id="spade-hero" className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-6 py-12 pt-28 lg:mx-0 lg:max-w-[46%] lg:px-12 lg:pt-12">
            <TypedHeadline text={'your notes,\nbecome the report.'} />
            <div className="animate-rise [animation-delay:100ms]">
              <p className="mb-14 max-w-2xl text-lg font-normal leading-relaxed text-ink-2 md:text-xl">
                Praxis turns sessions, outcome measures and plan funding into NDIS reports where every claim cites its evidence, and you sign every word.
              </p>
            </div>
            <IntentPills signedIn={signedIn} />
          </main>
        </div>
      </div>

      {/* ── Statement ───────────────────────────────────────────────────── */}
      <section className="border-t border-surface-3 bg-bg px-6 py-24 lg:px-12 lg:py-36">
        <div className="mx-auto max-w-7xl">
          <p className="max-w-5xl text-[34px] font-normal leading-[1.15] tracking-[-0.035em] text-ink-display md:text-5xl lg:text-[64px]">
            A general AI writes fluently. <span className="text-ink-3">Praxis writes from the record, checks every figure, and leaves the signature to you.</span>
          </p>
          <dl className="mt-20 grid gap-10 border-t border-surface-3 pt-10 sm:grid-cols-3">
            {[
              ['6', 'validated instruments, scored exactly, with reliable change'],
              ['5', 'report types drafted from evidence and verified before sign-off'],
              ['0', 'lines of AI text leave the workspace without a clinician’s signature'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="numeric text-[64px] font-light leading-none tracking-tight text-ink-display">{k}</dt>
                <dd className="mt-4 max-w-xs text-[15px] text-ink-2">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Feature
        id="reports"
        kicker="Report Studio"
        title={'every sentence,\ncited.'}
        body="Praxis assembles an evidence pack from sessions, goals, measures and funding. The drafter must cite it, and software rejects any citation that does not exist or any figure the record does not contain."
      >
        <EvidenceChainDemo />
      </Feature>

      <Feature
        id="measures"
        kicker="Outcome Measures Lab"
        title={'change you\ncan defend.'}
        body="PHQ-9, GAD-7, K10, DASS-21, the Barthel Index and Timed Up and Go, scored exactly. A change counts only when it clears the reliable-change threshold. Drag the sliders: this is the production engine."
        reverse
      >
        <ChangeExplorer />
      </Feature>

      <Feature
        id="funding"
        kicker="Funding forecaster"
        title={'know the date\nthe budget ends.'}
        body="Every billable session is priced against your catalogue and projected to the plan end date, months before the money runs out."
        wide
      >
        <FundingSimulator />
      </Feature>

      <Feature
        id="compliance"
        kicker="Compliance Guard"
        title={'language a planner\ntrusts.'}
        body="Person-first NDIS terminology, quantified change and qualified prognosis, checked by explainable rules as you write. Blocking language cannot be signed."
        wide
      >
        <LanguageLintDemo />
      </Feature>

      {/* ── Disciplines and safety ──────────────────────────────────────── */}
      <section id="safety" className="scroll-mt-20 border-t border-surface-3 bg-bg px-6 py-24 lg:px-12 lg:py-32">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm text-ink-3">Built for</p>
          <p className="mt-4 text-[32px] leading-[1.2] tracking-[-0.03em] text-ink-display md:text-[44px]">
            Occupational therapy<span className="opacity-40">, </span>Psychology<span className="opacity-40">, </span>Physiotherapy<span className="opacity-40">, </span>Speech pathology
            <span className="opacity-40">.</span>
          </p>
          <div className="mt-20 grid gap-x-12 gap-y-10 border-t border-surface-3 pt-12 md:grid-cols-3">
            {[
              ['Private by construction', 'Row-level security in the database. A guessed record from another practice returns nothing.'],
              ['Signed means signed', 'Signed notes and reports are locked by the database. Corrections are amendments, with a trail.'],
              ['Consent before AI', 'Participant data reaches a cloud model only with a current AI-processing consent on file.'],
              ['Every action audited', 'Each change, export and AI run is written to an append-only log, attributed to the clinician.'],
              ['Safety signals first', 'A PHQ-9 item 9 response raises a risk flag in the same instant the result is saved.'],
              ['Receipts on every answer', 'The caseload assistant shows which tools it ran and links every record it read.'],
            ].map(([t, b]) => (
              <div key={t}>
                <h3 className="text-lg font-medium tracking-tight text-ink-display">{t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Close ───────────────────────────────────────────────────────── */}
      <section className="border-t border-surface-3 bg-surface-2 px-6 py-28 lg:px-12 lg:py-40">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="whitespace-pre-line text-5xl font-normal leading-[1.05] tracking-[-0.04em] text-ink-display md:text-6xl lg:text-[76px]">
            {'spend evenings\nwith people, not paperwork.'}
          </h2>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href={signedIn ? '/app' : '/signup'}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-medium text-bg transition-colors hover:bg-ink/90"
            >
              {signedIn ? 'Open your workspace' : 'Start a practice workspace'} <ArrowRight className="size-4" aria-hidden />
            </Link>
            {!signedIn ? (
              <Link href="/login" className="inline-flex h-12 items-center rounded-full border border-surface-3 bg-bg px-6 text-[15px] font-medium text-ink transition-colors hover:bg-surface-3/55">
                Sign in
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <footer className="border-t border-surface-3 bg-bg px-6 py-10 lg:px-12">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 text-[13px] text-ink-3 md:flex-row md:items-center md:justify-between">
          <Wordmark size="sm" />
          <p className="max-w-xl">
            A clinical documentation and decision-support tool. It does not make NDIA decisions, and AI output is a draft until a qualified clinician signs it.
            Pricing data is illustrative; verify it against current NDIS Pricing Arrangements.
          </p>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  id,
  kicker,
  title,
  body,
  children,
  reverse,
  wide,
}: {
  id: string;
  kicker: string;
  title: string;
  body: string;
  children: React.ReactNode;
  reverse?: boolean;
  wide?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-surface-3 bg-bg px-6 py-24 lg:px-12 lg:py-32">
      <div className={wide ? 'mx-auto max-w-7xl' : 'mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20'}>
        <div className={reverse && !wide ? 'lg:order-2' : undefined}>
          <p className="text-sm text-ink-3">{kicker}</p>
          <h2 className="mt-4 whitespace-pre-line text-[44px] font-normal leading-[1.05] tracking-[-0.04em] text-ink-display md:text-[56px]">{title}</h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">{body}</p>
        </div>
        <div className={wide ? 'mt-14' : undefined}>{children}</div>
      </div>
    </section>
  );
}
