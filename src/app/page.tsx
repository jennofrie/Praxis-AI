import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Bot, Database, FileLock2, Fingerprint, LockKeyhole, ScrollText } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Wordmark } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/shell/ThemeToggle';
import { EvidenceChainDemo } from '@/components/landing/EvidenceChainDemo';
import { FundingSimulator } from '@/components/landing/FundingSimulator';
import { ChangeExplorer } from '@/components/landing/ChangeExplorer';
import { LanguageLintDemo } from '@/components/landing/LanguageLintDemo';
import { getSession } from '@/server/auth/session';

export default async function LandingPage() {
  const user = await getSession();

  return (
    <div className="relative overflow-x-clip">
      <Nav signedIn={Boolean(user)} />

      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative mx-auto grid max-w-[1240px] gap-14 px-5 pb-24 pt-14 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-32 lg:pt-20">
        <div className="flex flex-col justify-center">
          <div className="eyebrow flex items-center gap-3 animate-fade">
            <span className="h-px w-8 bg-accent" />
            For NDIS occupational therapists, psychologists, physios &amp; speech pathologists
          </div>
          <h1 className="display mt-7 text-[52px] leading-[0.98] text-ink animate-rise sm:text-[68px] lg:text-[82px]">
            The record
            <br />
            writes the <em className="font-normal italic text-accent">report.</em>
          </h1>
          <p className="mt-7 max-w-[34rem] text-[17px] leading-relaxed text-ink-2 animate-rise [animation-delay:120ms]">
            Praxis turns your sessions, outcome measures and plan funding into NDIS reports where every claim cites its evidence. Deterministic engines
            check the work. You sign every word.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3 animate-rise [animation-delay:200ms]">
            <ButtonLink href={user ? '/app' : '/signup'} size="lg">
              {user ? 'Open your workspace' : 'Start a practice workspace'} <ArrowRight />
            </ButtonLink>
            <ButtonLink href="#how" variant="ghost" size="lg">
              See how it works
            </ButtonLink>
          </div>
          <dl className="mt-14 grid max-w-[34rem] grid-cols-3 gap-6 border-t border-line pt-6 animate-fade [animation-delay:350ms]">
            {[
              ['6', 'validated instruments with reliable-change scoring'],
              ['§34', 'reasonable & necessary criteria tracked per report'],
              ['0', 'unsigned AI text leaves the workspace'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="display text-[30px] leading-none text-ink">{k}</dt>
                <dd className="mt-2 text-[12.5px] leading-snug text-ink-3">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative lg:pt-6">
          <div className="paper-grain pointer-events-none absolute -inset-x-4 -inset-y-6 -z-10 rounded-[28px] sm:-inset-x-6 border border-line bg-surface-2/60" aria-hidden />
          <EvidenceChainDemo />
        </div>
      </section>

      {/* ── Not a chatbot ──────────────────────────────────── */}
      <section id="how" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-[1240px] px-5 py-24 md:px-8">
          <SectionHead
            n="00"
            eyebrow="Why not just use a chatbot?"
            title="A general AI writes fluently. It cannot know, measure, or prove."
            body="Praxis puts language models inside a clinical record, wrapped in deterministic checks. The model drafts; the record supplies the facts; the engines decide what is true."
          />
          <div className="mt-14 overflow-hidden rounded-xl border border-line">
            <div className="grid grid-cols-[1fr_1fr] bg-surface-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3 max-sm:hidden">
              <div className="border-r border-line px-6 py-3">A general-purpose AI</div>
              <div className="px-6 py-3">Praxis</div>
            </div>
            {[
              ['Sees only what you paste into one conversation.', 'Reads the participant’s whole record: every session, goal, measure, plan and consent.'],
              ['Guesses whether a score change matters.', 'Applies published reliable-change thresholds and severity bands, deterministically.'],
              ['Produces confident sentences with no source.', 'Every claim carries a citation key; a verifier rejects unknown or missing citations before sign-off.'],
              ['Has no idea when the plan budget runs out.', 'Forecasts burn per category from delivered sessions and the pricing catalogue.'],
              ['Forgets your obligations.', 'Tracks note-signing deadlines, consent expiry, critical-item safety flags and §34 coverage.'],
              ['Can be argued with.', 'Signed notes are locked by the database. Corrections are amendments, with a trail.'],
            ].map(([a, b], i) => (
              <div key={i} className="grid border-t border-line sm:grid-cols-2">
                <div className="px-6 py-4 text-[14px] text-ink-3 line-through decoration-line-strong sm:border-r sm:border-line">{a}</div>
                <div className="flex gap-3 px-6 py-4 text-[14px] text-ink">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                  {b}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 01 Reports ─────────────────────────────────────── */}
      <section id="reports" className="mx-auto max-w-[1240px] px-5 py-28 md:px-8">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <SectionHead
            n="01"
            eyebrow="Report Studio"
            title="Evidence-locked reports, drafted in minutes and defensible for years."
            body="Choose a participant and a report type: progress, FCA summary, §34 justification, plan reassessment or care-team handover. Praxis assembles an evidence pack from the record, drafts each section with citations, then verifies, lints and maps §34 coverage before you can sign."
          >
            <ul className="mt-8 space-y-3 text-[14px] text-ink-2">
              {[
                'Citation keys resolve to real sessions, measures, goals and funding lines.',
                'Uncited factual claims are flagged sentence by sentence.',
                'Signing locks a version; the PDF carries a citation appendix.',
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <FileLock2 className="mt-0.5 size-4 shrink-0 text-accent" />
                  {t}
                </li>
              ))}
            </ul>
          </SectionHead>
          <ReportSpecimen />
        </div>
      </section>

      {/* ── 02 Measures ────────────────────────────────────── */}
      <section id="measures" className="border-y border-line bg-surface-2/50">
        <div className="mx-auto grid max-w-[1240px] gap-14 px-5 py-28 md:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <SectionHead
            n="02"
            eyebrow="Outcome Measures Lab"
            title="Four points of change is not progress until it clears the threshold."
            body="Administer PHQ-9, GAD-7, K10, DASS-21, the Barthel Index and Timed Up and Go. Praxis scores them exactly, bands them, plots the trajectory against the reliable-change envelope, and raises a safety flag the moment a critical item is endorsed."
          >
            <p className="mt-6 text-[13px] text-ink-3">Drag the sliders. This is the production scoring engine, running in your browser.</p>
          </SectionHead>
          <ChangeExplorer />
        </div>
      </section>

      {/* ── 03 Funding ─────────────────────────────────────── */}
      <section id="funding" className="mx-auto max-w-[1240px] px-5 py-28 md:px-8">
        <SectionHead
          n="03"
          eyebrow="Funding forecaster"
          title="The plan budget runs out on a date. Know it months before it does."
          body="Praxis prices every billable session against your support catalogue, then projects each plan category to its end date. Over-burn and under-use surface on your Today screen, with the session pace that would land the plan on budget."
          wide
        />
        <div className="mt-12">
          <FundingSimulator />
        </div>
      </section>

      {/* ── 04 Compliance ──────────────────────────────────── */}
      <section id="compliance" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-[1240px] px-5 py-28 md:px-8">
          <SectionHead
            n="04"
            eyebrow="Compliance Guard"
            title="Language a planner trusts, checked as you write."
            body="Person-first NDIS terminology, quantified change and qualified prognosis are enforced by explainable rules, not by another model's opinion. The same guard watches note-signing deadlines, consent expiry and reasonable-and-necessary coverage across your caseload."
            wide
          />
          <div className="mt-12">
            <LanguageLintDemo />
          </div>
        </div>
      </section>

      {/* ── 05 Agent ───────────────────────────────────────── */}
      <section id="agent" className="mx-auto max-w-[1240px] px-5 py-28 md:px-8">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <SectionHead
            n="05"
            eyebrow="Caseload agent"
            title="Ask your caseload a question. Get an answer with receipts."
            body="The agent works through read-only tools scoped to your practice: search participants, forecast budgets, trend measures, list what needs attention. Every answer shows which records it read. It cannot write, sign or send."
          />
          <AgentSpecimen />
        </div>
      </section>

      {/* ── Disciplines ────────────────────────────────────── */}
      <section className="border-y border-line bg-surface-2/50">
        <div className="mx-auto max-w-[1240px] px-5 py-24 md:px-8">
          <div className="eyebrow">One record, every discipline</div>
          <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Occupational therapy', 'Barthel, GAS-scaled goals, FCA summaries, AT and home-modification §34 justifications.'],
              ['Psychology', 'PHQ-9, GAD-7, K10 and DASS-21 with reliable change; safety flags on critical items.'],
              ['Physiotherapy', 'Timed Up and Go with falls-risk banding, mobility goals and progress reports.'],
              ['Speech pathology', 'Communication goals with Goal Attainment Scaling and care-team handovers.'],
            ].map(([t, b]) => (
              <div key={t} className="bg-surface p-6">
                <h3 className="display text-[22px] text-ink">{t}</h3>
                <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Safety architecture ────────────────────────────── */}
      <section id="safety" className="mx-auto max-w-[1240px] px-5 py-28 md:px-8">
        <SectionHead
          n="06"
          eyebrow="Built like a clinical record"
          title="Safety is enforced by the database, not by good intentions."
          wide
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [Database, 'Forced row-level security', 'Every query runs as a least-privilege role inside your practice’s tenant. A guessed ID from another practice returns nothing.'],
            [LockKeyhole, 'Immutable signed records', 'Database triggers lock signed notes and reports. Corrections are amendments; measures are voided, never rescored.'],
            [Fingerprint, 'Consent-gated AI', 'Participant data reaches a cloud model only with a current AI-processing consent. Otherwise the offline engine drafts.'],
            [ScrollText, 'Append-only audit trail', 'Every create, update, export and AI run is logged with the actor. The app role cannot delete or rewrite it.'],
            [Bot, 'Provenance on every draft', 'Provider, model, input hash, latency and verification result are stored with each AI run.'],
            [FileLock2, 'Prompt-injection containment', 'Record text is passed to models as delimited, untrusted data; instructions inside it are ignored.'],
          ].map(([Icon, t, b]) => {
            const I = Icon as typeof Database;
            return (
              <div key={t as string} className="rounded-xl border border-line bg-surface p-6">
                <I className="size-5 text-accent" strokeWidth={1.75} />
                <h3 className="mt-4 text-[15px] font-semibold text-ink">{t as string}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{b as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Closing ────────────────────────────────────────── */}
      <section className="dark relative overflow-hidden bg-bg text-ink">
        <div className="paper-grain pointer-events-none absolute inset-0 opacity-50" aria-hidden />
        <div className="relative mx-auto max-w-[1240px] px-5 py-28 text-center md:px-8">
          <h2 className="display mx-auto max-w-3xl text-[44px] leading-[1.05] text-ink md:text-[60px]">
            Spend your evenings on <em className="italic text-accent">people,</em> not paperwork.
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-[16px] text-ink-2">Create a practice workspace in a minute. Your pricing catalogue and governance defaults are ready on day one.</p>
          <div className="mt-10 flex justify-center gap-3">
            <ButtonLink href={user ? '/app' : '/signup'} variant="accent" size="lg">
              {user ? 'Open your workspace' : 'Start a practice workspace'} <ArrowRight />
            </ButtonLink>
            {!user ? (
              <ButtonLink href="/login" variant="secondary" size="lg">
                Sign in
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-10 text-[12.5px] text-ink-3 md:flex-row md:items-center md:justify-between md:px-8">
          <Wordmark />
          <p className="max-w-xl">
            Praxis is a clinical documentation and decision-support tool. It does not make NDIA decisions, and AI output is a draft until a qualified
            clinician signs it. Pricing data is illustrative; verify against current NDIS Pricing Arrangements.
          </p>
        </div>
      </footer>
    </div>
  );
}

function Nav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-bg/80 backdrop-blur-md [&:has(+section)]:border-line">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 md:px-8">
        <Link href="/" aria-label="Praxis home" className="rounded-md">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-7 text-[13.5px] text-ink-2 md:flex" aria-label="Sections">
          {[
            ['#reports', 'Reports'],
            ['#measures', 'Measures'],
            ['#funding', 'Funding'],
            ['#compliance', 'Compliance'],
            ['#safety', 'Safety'],
          ].map(([href, label]) => (
            <a key={href} href={href} className="transition-colors hover:text-ink">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {signedIn ? (
            <ButtonLink href="/app" size="sm">
              Workspace <ArrowUpRight />
            </ButtonLink>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink href="/signup" size="sm" className="max-sm:hidden">
                Get started
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function SectionHead({ n, eyebrow, title, body, wide, children }: { n: string; eyebrow: string; title: string; body?: string; wide?: boolean; children?: React.ReactNode }) {
  return (
    <div className={wide ? 'max-w-3xl' : undefined}>
      <div className="flex items-center gap-3">
        <span className="numeric text-[12px] text-accent">{n}</span>
        <span className="h-px w-6 bg-line-strong" />
        <span className="eyebrow">{eyebrow}</span>
      </div>
      <h2 className="display mt-5 text-[34px] leading-[1.08] text-ink md:text-[44px]">{title}</h2>
      {body ? <p className="mt-5 text-[16px] leading-relaxed text-ink-2">{body}</p> : null}
      {children}
    </div>
  );
}

function ReportSpecimen() {
  return (
    <div className="relative">
      <div className="rounded-xl border border-line bg-surface shadow-lift">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <div className="eyebrow">Progress report · Occupational therapy</div>
            <div className="mt-1 text-[14px] font-medium text-ink">Tom Nguyen · 1 Aug – 30 Nov 2026</div>
          </div>
          <span className="rounded-full bg-positive-soft px-2.5 py-1 text-[11.5px] font-medium text-positive">Ready to sign</span>
        </div>
        <div className="grid md:grid-cols-[1fr_200px]">
          <div className="space-y-4 px-6 py-5">
            <div>
              <h4 className="text-[13px] font-semibold text-ink">Progress against goals</h4>
              <p className="display mt-1.5 text-[15.5px] leading-[1.6] text-ink-2">
                Goal 2 is rated +1 on its attainment scale <C k="G2" />: Tom prepares a simple hot meal with two verbal prompts <C k="S14" />, down from five
                at baseline <C k="S3" />.
              </p>
            </div>
            <div>
              <h4 className="text-[13px] font-semibold text-ink">Outcome measures</h4>
              <p className="display mt-1.5 text-[15.5px] leading-[1.6] text-ink-2">
                Anxiety symptoms show reliable improvement on the GAD-7, from 15 to 9 <C k="M4" />. Barthel Index remains 85 <C k="M2" />.
              </p>
            </div>
            <div>
              <h4 className="text-[13px] font-semibold text-ink">Funding</h4>
              <p className="display mt-1.5 text-[15.5px] leading-[1.6] text-ink-2">
                61% of Capacity Building: Daily Activity is used at 58% of the plan year <C k="F1" />.
              </p>
            </div>
          </div>
          <aside className="border-t border-line bg-surface-2/60 px-5 py-5 md:border-l md:border-t-0">
            <div className="eyebrow">Verification</div>
            <ul className="mt-3 space-y-2.5 text-[12.5px]">
              {[
                ['Citations', '7/7'],
                ['Uncited claims', '0'],
                ['Language', '0 blocking'],
                ['§34 coverage', '5 of 6'],
              ].map(([k, v]) => (
                <li key={k} className="flex justify-between gap-2 whitespace-nowrap">
                  <span className="text-ink-3">{k}</span>
                  <span className="numeric text-ink">{v}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-md border border-caution/30 bg-caution-soft px-2.5 py-2 text-[11.5px] text-caution">
              §34(1)(c) value for money: add a cost comparison.
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function C({ k }: { k: string }) {
  return <span className="numeric mx-0.5 inline-flex -translate-y-px items-center rounded border border-line-strong bg-surface-2 px-1 align-middle text-[10.5px] font-medium text-ink-2">{k}</span>;
}

function AgentSpecimen() {
  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-lift">
      <div className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-ink px-4 py-3 text-[14px] text-bg">
        Who has a plan ending in the next 60 days with more than a third of their therapy budget unspent?
      </div>
      <div className="mt-4 space-y-1.5 pl-1">
        {['list_plan_ends(days: 60)', 'budget_forecast(participants: 4)'].map((t) => (
          <div key={t} className="numeric flex items-center gap-2 text-[11.5px] text-ink-3">
            <span className="size-1.5 rounded-full bg-positive" /> {t}
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-lg rounded-bl-sm border border-line bg-surface-2/60 px-4 py-3 text-[14px] leading-relaxed text-ink">
        Two participants qualify. <strong className="font-semibold">Priya Shah</strong> ends 14 Jan with 46% unspent (
        <span className="numeric text-[12px]">F·Priya</span>). At her current pace of 1 session a fortnight she will leave $6,120 unused.{' '}
        <strong className="font-semibold">Jordan Lee</strong> ends 2 Feb with 38% unspent. Both are good candidates for a plan-review report this week.
        <div className="mt-3 flex flex-wrap gap-1.5">
          {['Priya Shah', 'Jordan Lee'].map((n) => (
            <span key={n} className="rounded border border-line-strong bg-surface px-1.5 py-0.5 text-[11px] text-ink-2">
              ↗ {n}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
