import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  AtSign,
  Check,
  CircleQuestionMark,
  ChevronRight,
  FingerprintPattern,
  Globe,
  LockKeyhole,
  MailSearch,
  ScanLine,
  Shield,
  ShieldExclamationPoint,
  ShieldCheck,
  Sparkles,
  Waypoints,
} from "lucide-react";

const capabilities = [
  {
    icon: MailSearch,
    title: "Email intelligence",
    description: "Read the signals in message content, sender details, and available email headers.",
    tone: "blue",
  },
  {
    icon: Globe,
    title: "URL inspection",
    description: "Surface suspicious links and domain patterns without opening the destination.",
    tone: "violet",
  },
  {
    icon: Waypoints,
    title: "Evidence, explained",
    description: "See which findings shaped a result, how strong they are, and what to do next.",
    tone: "green",
  },
];

const steps = [
  ["01", "Share a message", "Paste email details or provide a message file for inspection."],
  ["02", "Review the signals", "Independent checks look at content, sender, links, and available authentication evidence."],
  ["03", "Choose your next step", "Get a clear risk summary with evidence and practical recommendations."],
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className={`brand${compact ? " brand-compact" : ""}`} href="/" aria-label="PhishGuard home">
      <span className="brand-mark"><Shield size={19} strokeWidth={2.2} /></span>
      <span>Phish<span className="brand-light">Guard</span></span>
    </Link>
  );
}

function InspectionPreview() {
  return (
    <div
      className="preview-wrap"
      role="img"
      aria-label="Illustrative analysis preview with sample review signals. No email has been analyzed."
    >
      <div className="preview-orbit orbit-one" />
      <div className="preview-orbit orbit-two" />
      <div className="preview-glow" />
      <div className="preview-card">
        <div className="preview-topline">
          <span className="preview-label"><span className="live-dot" /> MESSAGE INSPECTION</span>
          <span className="preview-menu">•••</span>
        </div>
        <div className="preview-email">
          <div className="email-icon"><AtSign size={17} /></div>
          <div className="email-meta">
            <span className="email-subject">Account notice</span>
            <span className="email-from">service@example.test</span>
          </div>
          <span className="email-time">Just now</span>
        </div>
        <div className="preview-divider" />
        <div className="preview-verdict">
          <div className="verdict-ring"><ShieldExclamationPoint size={23} /></div>
          <div>
            <span className="eyebrow">ILLUSTRATIVE PREVIEW</span>
            <h3>Signals need a closer look</h3>
            <p>A sample view — no message has been analyzed.</p>
          </div>
        </div>
        <div className="signal-list">
          <div className="signal-row"><span className="signal-icon amber"><Globe size={14} /></span><span>Link destination</span><span className="signal-state">Review</span></div>
          <div className="signal-row"><span className="signal-icon blue"><FingerprintPattern size={14} /></span><span>Sender details</span><span className="signal-state neutral">Available</span></div>
          <div className="signal-row"><span className="signal-icon green"><ShieldCheck size={14} /></span><span>Header evidence</span><span className="signal-state neutral">Optional</span></div>
        </div>
        <div className="preview-foot"><Sparkles size={13} /> Findings are shown with their evidence</div>
      </div>
      <div className="float-note note-top"><span className="note-symbol"><ScanLine size={15} /></span><span><b>Multiple checks</b><small>One clear summary</small></span></div>
      <div className="float-note note-bottom"><span className="note-check"><Check size={14} /></span><span><b>Private by default</b><small>Message bodies are not stored</small></span></div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="marketing-page">
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav className="main-nav" aria-label="Main navigation">
            <a href="#capabilities">Capabilities</a>
            <a href="#how-it-works">How it works</a>
            <a href="#principles">Security</a>
          </nav>
          <div className="header-actions">
            <Link className="text-link" href="/login">Sign in</Link>
            <Link className="button button-small button-primary" href="/dashboard">Open workspace <ArrowUpRight size={15} /></Link>
          </div>
        </div>
      </header>

      <section className="hero container">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="kicker-line" /> INTELLIGENT EMAIL THREAT DETECTION</div>
          <h1>Detect Phishing<br />Before It <span className="headline-accent">Reaches You.</span></h1>
          <p className="hero-lede">Analyze suspicious emails, inspect malicious URLs, and understand cyber threats with intelligent security analysis.</p>
          <div className="hero-actions">
            <Link href="/dashboard/scan" className="button button-primary">Start analyzing <ArrowRight size={17} /></Link>
            <a href="#capabilities" className="button button-secondary">Explore Features <ArrowDown size={16} /></a>
          </div>
          <div className="hero-trust"><span className="trust-icon"><LockKeyhole size={14} /></span><span>Built to explain its findings.<b> Message bodies are not stored by default.</b></span></div>
        </div>
        <InspectionPreview />
        <div className="hero-bottom"><span>SECURITY THAT SHOWS ITS WORK</span><span className="hero-bottom-rule" /><span>DESIGNED FOR CLEARER DECISIONS</span></div>
      </section>

      <section className="capabilities-section section-pad" id="capabilities">
        <div className="container">
          <div className="section-heading">
            <div><span className="section-kicker">A CLEARER VIEW OF EVERY MESSAGE</span><h2>More context.<br /><span>Better decisions.</span></h2></div>
            <p>Phishing rarely announces itself. PhishGuard brings the signals together and makes the reasoning easier to follow.</p>
          </div>
          <div className="capability-grid">
            {capabilities.map(({ icon: Icon, title, description, tone }, index) => (
              <article className="capability-card" key={title}>
                <div className="capability-card-top"><span className={`capability-icon ${tone}`}><Icon size={19} /></span><span className="card-index">0{index + 1}</span></div>
                <h3>{title}</h3><p>{description}</p>
                <span className="capability-arrow"><ArrowUpRight size={17} /></span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="how-section section-pad" id="how-it-works">
        <div className="container how-layout">
          <div className="how-intro">
            <span className="section-kicker">THREE STEPS TO CLARITY</span>
            <h2>From inbox<br />to <span>understanding.</span></h2>
            <p>Every result should help you make a decision, not leave you guessing.</p>
            <Link className="inline-link" href="/dashboard">See the workspace <ChevronRight size={16} /></Link>
          </div>
          <div className="steps-list">
            {steps.map(([number, title, description]) => (
              <article className="step-row" key={number}>
                <div className="step-number">{number}</div>
                <div className="step-copy"><h3>{title}</h3><p>{description}</p></div>
                <ChevronRight className="step-arrow" size={17} />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="principles-section section-pad" id="principles">
        <div className="container principles-card">
          <div className="principles-copy">
            <span className="section-kicker">DESIGNED FOR TRUST</span>
            <h2>Security tools should<br />be <span>clear and careful.</span></h2>
            <p>Suspicious content stays untrusted. Links are inspected as text, and a missing signal is never presented as a clean bill of health.</p>
          </div>
          <div className="principle-list">
            <div><span><ShieldCheck size={17} /></span><p><b>Evidence-led results</b><small>See what contributed to each finding.</small></p></div>
            <div><span><CircleQuestionMark size={17} /></span><p><b>Honest uncertainty</b><small>No single weak signal decides the outcome.</small></p></div>
            <div><span><LockKeyhole size={17} /></span><p><b>Privacy-aware analysis</b><small>External checks can use indicators only.</small></p></div>
          </div>
        </div>
      </section>

      <section className="cta-section container">
        <div className="cta-inner"><div><span className="section-kicker">A MORE CONFIDENT NEXT STEP</span><h2>Make the next message<br />easier to understand.</h2></div><Link className="button button-primary" href="/dashboard">Explore PhishGuard <ArrowRight size={17} /></Link></div>
      </section>

      <footer className="site-footer"><div className="container footer-inner"><Brand compact /><span>Intelligent email threat detection.</span><span>PhishGuard · Built for clearer security decisions</span></div></footer>
    </main>
  );
}
