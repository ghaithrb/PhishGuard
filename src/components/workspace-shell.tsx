"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity, ChevronLeft, ChevronRight, FileChartColumnIncreasing, Globe,
  LayoutDashboard, MailSearch, Menu, Settings2, Shield, ShieldExclamationPoint, Sparkles, X,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import type { LucideIcon } from "lucide-react";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Email scanner", icon: MailSearch, href: "/dashboard/scan" },
  { label: "URL scanner", icon: Globe, href: "/dashboard/url-scan" },
  { label: "Analysis history", icon: Activity, href: "/dashboard/history" },
];

const secondaryNavigation = [
  { label: "Threat intelligence", icon: ShieldExclamationPoint, href: "/dashboard/threats" },
  { label: "Reports", icon: FileChartColumnIncreasing, href: "/dashboard/reports" },
];

export function WorkspaceShell({ children, userEmail, configured }: { children: React.ReactNode; userEmail?: string | null; configured: boolean }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const activeLabel = [...navigation, ...secondaryNavigation].find((item) => item.href === pathname)?.label || (pathname.startsWith("/dashboard/reports/") ? "Report" : "Settings");
  const initials = userEmail?.slice(0, 2).toUpperCase() || "PG";

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    const sidebar = sidebarRef.current;
    const menuButton = menuButtonRef.current;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); setMobileOpen(false); return; }
      if (event.key !== "Tab" || !sidebar) return;
      const focusable = Array.from(sidebar.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0]?.focus(); }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (menuButton?.isConnected && menuButton.getClientRects().length > 0) menuButton.focus();
      else sidebar?.querySelector<HTMLElement>("[aria-current='page']")?.focus();
    };
  }, [mobileOpen]);

  useEffect(() => {
    const mobileViewport = window.matchMedia("(max-width: 760px)");
    function closeDrawerOnDesktop(event: MediaQueryListEvent) { if (!event.matches) setMobileOpen(false); }
    mobileViewport.addEventListener("change", closeDrawerOnDesktop);
    return () => mobileViewport.removeEventListener("change", closeDrawerOnDesktop);
  }, []);

  function navLinks(items: Array<{ label: string; icon: LucideIcon; href: string }>) {
    return items.map(({ label, icon: Icon, href }) => {
      const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
      return <Link className={`sidebar-nav-item${active ? " active" : ""}`} href={href} key={href} aria-current={active ? "page" : undefined} onClick={() => setMobileOpen(false)} title={collapsed ? label : undefined}><Icon size={17} /><span className="nav-label">{label}</span></Link>;
    });
  }

  return <div className={`workspace${collapsed ? " sidebar-collapsed" : ""}${mobileOpen ? " mobile-sidebar-open" : ""}`}>
    {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
    <aside id="workspace-sidebar" ref={sidebarRef} className="workspace-sidebar" aria-label="Workspace navigation" role={mobileOpen ? "dialog" : undefined} aria-modal={mobileOpen ? true : undefined} aria-labelledby={mobileOpen ? "sidebar-dialog-title" : undefined}>
      <div className="sidebar-brand-row"><Link className="brand" href="/" aria-label="PhishGuard home"><span className="brand-mark"><Shield size={19} /></span><span className="brand-name">Phish<span className="brand-light">Guard</span></span></Link><button className="icon-button sidebar-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-controls="workspace-sidebar" aria-expanded={!collapsed}><ChevronLeft size={16} /></button><button ref={closeButtonRef} className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
      <h2 id="sidebar-dialog-title" className="visually-hidden">Workspace navigation</h2>
      <div className="workspace-switcher"><span className="workspace-switch-icon"><Shield size={15} /></span><span className="workspace-switch-copy"><b>Personal workspace</b><small>{configured ? "Authenticated workspace" : "Local analysis mode"}</small></span></div>
      <div className="sidebar-section-label">WORKSPACE</div><nav className="sidebar-nav" aria-label="Workspace">{navLinks(navigation)}</nav>
      <div className="sidebar-section-label secondary-label">INSIGHTS</div><nav className="sidebar-nav" aria-label="Insights">{navLinks(secondaryNavigation)}</nav>
      <div className="sidebar-spacer" /><div className="sidebar-note"><span className="sidebar-note-icon"><Sparkles size={15} /></span><p><b>Good security starts with context.</b><small>PhishGuard explains its findings.</small></p></div>
      <div className="sidebar-bottom"><Link className={`sidebar-nav-item${pathname === "/dashboard/settings" ? " active" : ""}`} href="/dashboard/settings" aria-current={pathname === "/dashboard/settings" ? "page" : undefined}><Settings2 size={17} /><span className="nav-label">Settings</span></Link><div className="profile-row"><div className="profile-avatar" aria-hidden="true">{initials}</div><div className="profile-copy"><b>{userEmail || "Local workspace"}</b><small>{configured ? "Signed in" : "Not saving history"}</small></div>{userEmail ? <form action={logoutAction}><button className="logout-button" type="submit">Sign out</button></form> : <Link className="logout-button" href="/login">Sign in</Link>}</div></div>
    </aside>
    <div className="workspace-main"><header className="workspace-topbar"><div className="topbar-left"><button ref={menuButtonRef} className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-controls="workspace-sidebar" aria-expanded={mobileOpen}><Menu size={19} /></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><b>{activeLabel}</b></div></div><div className="topbar-actions"><div className="preview-status"><span className={configured ? "connected" : ""} />{configured ? "Connected" : "Local mode"}</div><span className="topbar-divider" /><Link className="help-button" href="/#principles" aria-label="Security and privacy information"><span>Help</span></Link></div></header><main className="workspace-content">{children}</main></div>
  </div>;
}

