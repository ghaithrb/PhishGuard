"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Activity, Bell, ChevronDown, ChevronLeft, ChevronRight, CircleQuestionMark,
  FileChartColumnIncreasing, Globe, LayoutDashboard, MailSearch, Menu, Search,
  Settings2, Shield, ShieldExclamationPoint, Sparkles, X,
} from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, current: true },
  { label: "Email scanner", icon: MailSearch, soon: true },
  { label: "URL scanner", icon: Globe, soon: true },
  { label: "Analysis history", icon: Activity, soon: true },
];

const secondaryNavigation = [
  { label: "Threat intelligence", icon: ShieldExclamationPoint },
  { label: "Reports", icon: FileChartColumnIncreasing },
];

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className={`workspace${collapsed ? " sidebar-collapsed" : ""}${mobileOpen ? " mobile-sidebar-open" : ""}`}>
      {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside className="workspace-sidebar" aria-label="Workspace navigation">
        <div className="sidebar-brand-row">
          <Link className="brand" href="/" aria-label="PhishGuard home"><span className="brand-mark"><Shield size={19} /></span><span className="brand-name">Phish<span className="brand-light">Guard</span></span></Link>
          <button className="icon-button sidebar-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}><ChevronLeft size={16} /></button>
          <button className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-switcher"><span className="workspace-switch-icon"><Shield size={15} /></span><span className="workspace-switch-copy"><b>Personal workspace</b><small>Preview environment</small></span><ChevronDown size={14} className="workspace-switch-arrow" /></div>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon, current, soon }) => (
            <div className={`sidebar-nav-item${current ? " active" : " disabled"}`} key={label} aria-current={current ? "page" : undefined} title={collapsed ? label : undefined}>
              <Icon size={17} /><span className="nav-label">{label}</span>{soon && <span className="nav-soon">Soon</span>}
            </div>
          ))}
        </nav>
        <div className="sidebar-section-label secondary-label">INSIGHTS</div>
        <nav className="sidebar-nav">
          {secondaryNavigation.map(({ label, icon: Icon }) => <div className="sidebar-nav-item disabled" key={label} title={collapsed ? label : undefined}><Icon size={17} /><span className="nav-label">{label}</span><span className="nav-soon">Soon</span></div>)}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-note"><span className="sidebar-note-icon"><Sparkles size={15} /></span><p><b>Good security starts with context.</b><small>PhishGuard explains its findings.</small></p></div>
        <div className="sidebar-bottom"><div className="sidebar-nav-item disabled"><Settings2 size={17} /><span className="nav-label">Settings</span><span className="nav-soon">Soon</span></div><div className="profile-row"><div className="profile-avatar">PG</div><div className="profile-copy"><b>Workspace preview</b><small>Authentication pending</small></div><ChevronDown size={14} /></div></div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><b>Overview</b></div></div>
          <div className="topbar-actions"><div className="preview-status"><span /> Preview mode</div><button className="icon-button topbar-search" aria-label="Search is coming soon" disabled><Search size={17} /></button><button className="icon-button" aria-label="Notifications are coming soon" disabled><Bell size={17} /></button><div className="topbar-divider" /><button className="help-button" aria-label="Help is coming soon" disabled><CircleQuestionMark size={17} /></button></div>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
