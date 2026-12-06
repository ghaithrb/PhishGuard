import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Clock3, FileSearch, FingerprintPattern,
  Globe, LockKeyhole, MailPlus, ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const metadata: Metadata = { title: "Dashboard preview" };

const setupItems = [
  { icon: LockKeyhole, label: "Connect Supabase Auth", phase: "Phase 2" },
  { icon: FileSearch, label: "Build the email scanner", phase: "Phase 3" },
  { icon: FingerprintPattern, label: "Add explainable detections", phase: "Phase 4" },
];

const summaryItems: { title: string; note: string; tone: string; icon: LucideIcon }[] = [
  { title: "Total analyzed", note: "Appears when the database is connected", tone: "blue", icon: FileSearch },
  { title: "Phishing detected", note: "Based on saved analysis results", tone: "red", icon: ShieldCheck },
  { title: "Needs review", note: "Suspicious results in your workspace", tone: "amber", icon: Clock3 },
  { title: "URLs inspected", note: "Appears after URL scanning is available", tone: "violet", icon: Globe },
];

export default function DashboardPage() {
  return (
    <div className="dashboard-page">
      <div className="preview-banner"><span className="preview-banner-icon"><ShieldCheck size={16} /></span><p><b>Workspace preview</b><span>Analysis data and sign-in are not connected yet. This view contains no fabricated scan results.</span></p><span className="preview-banner-tag">PHASE 1</span></div>

      <div className="dashboard-heading"><div><div className="page-eyebrow">PERSONAL WORKSPACE <span className="eyebrow-separator">/</span> OVERVIEW</div><h1>Security overview.</h1><p>Your workspace will take shape as you analyze messages.</p></div><button className="button button-disabled" disabled><MailPlus size={16} /> New analysis <span className="button-coming">Coming soon</span></button></div>

      <section className="overview-grid" aria-label="Analysis summary">
        {summaryItems.map(({ title, note, tone, icon: Icon }) => <article className="summary-card" key={title}><div className="summary-card-header"><span>{title}</span><span className={`summary-icon ${tone}`}><Icon size={16} /></span></div><div className="summary-value">—</div><p>{note}</p></article>)}
      </section>

      <section className="dashboard-main-grid">
        <article className="panel activity-panel">
          <div className="panel-heading"><div><h2>Analysis activity</h2><p>Message scans over time</p></div><button className="period-select" disabled>Last 30 days <span>⌄</span></button></div>
          <div className="empty-chart"><div className="empty-chart-grid"><span /><span /><span /><span /></div><div className="chart-empty-content"><span className="chart-empty-icon"><FileSearch size={19} /></span><b>No activity to show</b><p>Analysis trends will appear here after your first scan.</p></div><div className="chart-axis"><span>01</span><span>08</span><span>15</span><span>22</span><span>30</span></div></div>
        </article>
        <article className="panel distribution-panel">
          <div className="panel-heading"><div><h2>Threat distribution</h2><p>Results by verdict</p></div><button className="subtle-icon-button" aria-label="More options" disabled>•••</button></div>
          <div className="distribution-empty"><div className="empty-donut"><span><ShieldCheck size={21} /></span></div><b>Waiting for analysis data</b><p>Verdict distribution appears when results are available.</p></div>
          <div className="distribution-legend"><span><i className="legend-dot safe-dot" /> Safe <b>—</b></span><span><i className="legend-dot suspicious-dot" /> Suspicious <b>—</b></span><span><i className="legend-dot phishing-dot" /> Phishing <b>—</b></span></div>
        </article>
      </section>

      <section className="dashboard-bottom-grid">
        <article className="panel recent-panel"><div className="panel-heading"><div><h2>Recent analyses</h2><p>Your latest email and URL inspections</p></div><span className="muted-action">View history <ArrowUpRight size={14} /></span></div><div className="recent-empty"><div className="recent-empty-icon"><FileSearch size={19} /></div><div><b>No analyses yet</b><p>When analysis is available, your recent activity will appear here.</p></div></div></article>
        <article className="panel setup-panel"><div className="panel-heading"><div><h2>Workspace setup</h2><p>What comes next</p></div><span className="setup-count">01 / 03</span></div><div className="setup-progress"><span /></div><div className="setup-list">{setupItems.map(({ icon: Icon, label, phase }, i) => <div className={`setup-item${i === 0 ? " setup-active" : ""}`} key={label}><span className="setup-item-icon"><Icon size={15} /></span><b>{label}</b><span className="setup-phase">{phase}</span></div>)}</div><Link href="/#how-it-works" className="setup-link">Explore how PhishGuard works <ArrowRight size={14} /></Link></article>
      </section>

      <div className="dashboard-footnote"><LockKeyhole size={13} /><span>This preview does not store or analyze email content. Authentication, persistence, and scanning are planned next.</span></div>
    </div>
  );
}
