"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity, Bell, ChevronLeft, ChevronRight, CircleQuestionMark,
  FileChartColumnIncreasing, Globe, LayoutDashboard, MailSearch, Menu, Search,
  Settings2, Shield, ShieldExclamationPoint, Sparkles, X,
} from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, href: "/dashboard", current: true },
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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    const sidebar = sidebarRef.current;
    const menuButton = menuButtonRef.current;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab" || !sidebar) return;
      const focusable = Array.from(
        sidebar.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (menuButton?.isConnected && menuButton.getClientRects().length > 0) {
        menuButton.focus();
      } else {
        sidebar?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
      }
    };
  }, [mobileOpen]);

  useEffect(() => {
    const mobileViewport = window.matchMedia("(max-width: 760px)");
    function closeDrawerOnDesktop(event: MediaQueryListEvent) {
      if (!event.matches) setMobileOpen(false);
    }
    mobileViewport.addEventListener("change", closeDrawerOnDesktop);
    return () => mobileViewport.removeEventListener("change", closeDrawerOnDesktop);
  }, []);

  return (
    <div className={`workspace${collapsed ? " sidebar-collapsed" : ""}${mobileOpen ? " mobile-sidebar-open" : ""}`}>
      {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside
        id="workspace-sidebar"
        ref={sidebarRef}
        className="workspace-sidebar"
        aria-label="Workspace navigation"
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
      >
        <div className="sidebar-brand-row">
          <Link className="brand" href="/" aria-label="PhishGuard home"><span className="brand-mark"><Shield size={19} /></span><span className="brand-name">Phish<span className="brand-light">Guard</span></span></Link>
          <button className="icon-button sidebar-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-controls="workspace-sidebar" aria-expanded={!collapsed}><ChevronLeft size={16} /></button>
          <button ref={closeButtonRef} className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-switcher"><span className="workspace-switch-icon"><Shield size={15} /></span><span className="workspace-switch-copy"><b>Personal workspace</b><small>Preview environment</small></span></div>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon, href, current, soon }) => {
            const contents = <><Icon size={17} /><span className="nav-label">{label}{soon && <span className="visually-hidden">, coming soon</span>}</span>{soon && <span className="nav-soon" aria-hidden="true">Soon</span>}</>;
            return current && href ? (
              <Link className="sidebar-nav-item active" href={href} key={label} aria-current="page">
                {contents}
              </Link>
            ) : (
              <div className="sidebar-nav-item disabled" key={label} title={collapsed ? label : undefined}>
                {contents}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-section-label secondary-label">INSIGHTS</div>
        <nav className="sidebar-nav">
          {secondaryNavigation.map(({ label, icon: Icon }) => <div className="sidebar-nav-item disabled" key={label} title={collapsed ? label : undefined}><Icon size={17} /><span className="nav-label">{label}<span className="visually-hidden">, coming soon</span></span><span className="nav-soon" aria-hidden="true">Soon</span></div>)}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-note"><span className="sidebar-note-icon"><Sparkles size={15} /></span><p><b>Good security starts with context.</b><small>PhishGuard explains its findings.</small></p></div>
        <div className="sidebar-bottom"><div className="sidebar-nav-item disabled"><Settings2 size={17} /><span className="nav-label">Settings<span className="visually-hidden">, coming soon</span></span><span className="nav-soon" aria-hidden="true">Soon</span></div><div className="profile-row"><div className="profile-avatar" aria-hidden="true">PG</div><div className="profile-copy"><b>Workspace preview</b><small>Authentication pending</small></div></div></div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-left"><button ref={menuButtonRef} className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-controls="workspace-sidebar" aria-expanded={mobileOpen}><Menu size={19} /></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><b>Overview</b></div></div>
          <div className="topbar-actions"><div className="preview-status"><span /> Preview mode</div><button className="icon-button topbar-search" aria-label="Search is coming soon" disabled><Search size={17} /></button><button className="icon-button" aria-label="Notifications are coming soon" disabled><Bell size={17} /></button><div className="topbar-divider" /><button className="help-button" aria-label="Help is coming soon" disabled><CircleQuestionMark size={17} /></button></div>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
