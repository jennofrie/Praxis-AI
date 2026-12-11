import './neural.css';
import Link from 'next/link';
import { EvidenceChainDemo } from '@/components/landing/EvidenceChainDemo';
import { FundingSimulator } from '@/components/landing/FundingSimulator';
import { ChangeExplorer } from '@/components/landing/ChangeExplorer';
import { LanguageLintDemo } from '@/components/landing/LanguageLintDemo';
import { BrandMark } from '@/components/neural/BrandMark';
import { NeuralMotion } from '@/components/neural/NeuralMotion';
import { neuralVideoMarkup } from '@/components/neural/media';
import { getSession } from '@/server/auth/session';

const FEATURES = ['Cited evidence', 'Reliable change', 'Funding forecasts', 'Signed records'];

/**
 * The landing page is the Motionsites NEURAL specification, built exactly: one viewport that
 * never scrolls, the looping light-painting video under a veil, the locked 1536x1024 desktop
 * composition, flow canvases for tablet and phone, the CSS-only burger and the staged entrance.
 * Praxis adds glass panels, opened from the nav, that hold live demos of the production engines.
 */
export default async function LandingPage() {
  const signedIn = Boolean(await getSession());
  const login = signedIn ? { label: 'Workspace', href: '/app' } : { label: 'Log in', href: '/login' };
  const pill = signedIn ? { label: 'New session note', href: '/app/sessions/new' } : { label: 'Create practice', href: '/signup' };

  return (
    <div className="neural">
      <div className="artwrap" dangerouslySetInnerHTML={{ __html: neuralVideoMarkup() }} />
      <div className="veil" />

      <header className="bar">
        <Link className="brand" href="/" aria-label="Praxis home">
          <BrandMark />
          <span id="word">PRAXIS</span>
        </Link>
        <input className="navtoggle" type="checkbox" id="nav-open" aria-label="Open menu" />
        <label className="scrim" htmlFor="nav-open" aria-hidden="true" />
        <label className="burger" htmlFor="nav-open" aria-label="Menu">
          <svg viewBox="0 0 22 14">
            <path className="b1" d="M1 1 H21" />
            <path className="b2" d="M1 7 H21" />
            <path className="b3" d="M1 13 H21" />
          </svg>
        </label>
        <div className="navpanel">
          <nav className="menu" aria-label="Product">
            <a href="#reports">
              <span id="about">Reports</span>
            </a>
            <a href="#measures">
              <span id="product">Measures</span>
            </a>
            <a href="#funding">
              <span id="solutions">Funding</span>
              <svg className="caret" viewBox="0 0 9 6" aria-hidden="true">
                <path d="M0.7 1.1 L4.5 4.6 L8.3 1.1" />
              </svg>
            </a>
          </nav>
          <Link className="login" href={login.href}>
            <span id="login">{login.label}</span>
            <svg className="navarrow" viewBox="0 0 10 9" aria-hidden="true">
              <path d="M0 4.5 H9.1 M5.4 0.9 L9.2 4.5 L5.4 8.1" />
            </svg>
          </Link>
          <Link className="pill" href={pill.href}>
            <span id="contact">{pill.label}</span>
          </Link>
        </div>
      </header>

      <main className="hero" id="hero">
        <h1 className="title">
          <span id="h1a">Evidence-Locked NDIS Reports</span> <span id="h1b">Cited, Checked, Signed by You.</span>
        </h1>
        <p className="sub">
          <span id="sub1">Built from the clinical record,</span> <span id="sub2">signed only when it holds.</span>
        </p>
        <Link className="cta" href={signedIn ? '/app' : '/login'}>
          <span id="cta">Open workspace</span>
          <svg className="arrow" viewBox="0 0 16 11" aria-hidden="true">
            <path d="M0 5.5 H14.6 M10.3 1.2 L14.9 5.5 L10.3 9.8" />
          </svg>
        </Link>
        <ul className="feats">
          {FEATURES.map((label, i) => (
            <li key={label}>
              <svg className="chev" viewBox="0 0 11 20" aria-hidden="true">
                <path d="M1.15 1.15 L9.6 10 L1.15 18.85" />
              </svg>
              <span id={`f${i + 1}`}>{label}</span>
            </li>
          ))}
        </ul>
        <span className="rule" aria-hidden="true" />
      </main>

      <footer className="foot">
        <span id="foot1">For NDIS occupational therapy, psychology, physiotherapy and speech pathology.</span>
        <span id="foot2">2026</span>
      </footer>

      <Panel id="reports" kicker="Report Studio" title="Every sentence, cited." lede="Praxis builds an evidence pack from sessions, goals, measures and funding. The drafter must cite it, and software rejects any citation that does not exist or any figure the record does not contain.">
        <EvidenceChainDemo />
        <section id="compliance" className="panel-section scroll-mt-6">
          <p className="kicker">Compliance Guard</p>
          <h2>Language a planner trusts.</h2>
          <p className="lede">Person-first NDIS terminology, quantified change and qualified prognosis, checked by explainable rules as you write. Blocking language cannot be signed.</p>
          <div className="mt-6">
            <LanguageLintDemo />
          </div>
        </section>
      </Panel>

      <Panel id="measures" kicker="Outcome Measures Lab" title="Change you can defend." lede="PHQ-9, GAD-7, K10, DASS-21, the Barthel Index and Timed Up and Go, scored exactly. A change counts only when it clears the reliable-change threshold. Drag the sliders: this is the production engine.">
        <ChangeExplorer />
      </Panel>

      <Panel id="funding" kicker="Funding forecaster" title="Know the date the budget ends." lede="Every billable session is priced against your catalogue and projected to the plan end date, months before the money runs out.">
        <FundingSimulator />
      </Panel>

      <NeuralMotion />
    </div>
  );
}

function Panel({ id, kicker, title, lede, children }: { id: string; kicker: string; title: string; lede: string; children: React.ReactNode }) {
  return (
    <aside id={id} className="infopanel" aria-label={title}>
      <div className="panel-head">
        <div>
          <p className="kicker">{kicker}</p>
          <h2>{title}</h2>
          <p className="lede">{lede}</p>
        </div>
        <a className="close" href="#hero">
          Close
        </a>
      </div>
      {children}
    </aside>
  );
}
