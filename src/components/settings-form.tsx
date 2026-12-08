"use client";

import { useEffect, useSyncExternalStore, useActionState } from "react";
import { AppearanceOptions } from "@/components/appearance-control";
import { deleteAccountAction, updatePasswordAction, updateProfileAction, type AuthActionState } from "@/app/auth/actions";

const initial: AuthActionState = {};
const densityEvent = "phishguard-density-change";
function subscribeDensity(callback: () => void) {
  window.addEventListener(densityEvent, callback);
  return () => window.removeEventListener(densityEvent, callback);
}
function getDensity() {
  return localStorage.getItem("phishguard-density") === "compact" ? "compact" : "comfortable";
}

export function SettingsForm({ email, displayName, retentionDays }: { email: string; displayName: string; retentionDays: number }) {
  const [profile, profileAction, profilePending] = useActionState(updateProfileAction, initial);
  const [password, passwordAction, passwordPending] = useActionState(updatePasswordAction, initial);
  const appearance = useSyncExternalStore(subscribeDensity, getDensity, () => "comfortable");
  useEffect(() => { document.documentElement.dataset.density = appearance; }, [appearance]);
  function changeAppearance(value: string) {
    localStorage.setItem("phishguard-density", value); window.dispatchEvent(new Event(densityEvent));
  }
  return <div className="settings-layout">
    <section className="settings-card"><div><h2>Profile and data retention</h2><p>Saved analysis findings and indicators are attached to your account. Raw email body content is not persisted.</p></div><form action={profileAction} className="settings-form"><label>Account email<input type="email" value={email} disabled /></label><label>Display name<input name="displayName" defaultValue={displayName} maxLength={80} /></label><label>Analysis retention<select name="retentionDays" defaultValue={String(retentionDays)}><option value="0">Keep until I delete (default)</option><option value="30">Delete after 30 days</option><option value="90">Delete after 90 days</option><option value="365">Delete after 1 year</option></select><small>Expired scans are removed by the daily retention job after deployment is configured.</small></label>{profile.error && <p className="form-message form-error" role="alert">{profile.error}</p>}{profile.message && <p className="form-message form-success" role="status">{profile.message}</p>}<button className="button button-primary" disabled={profilePending}>{profilePending ? "Saving…" : "Save profile settings"}</button></form></section>
    <section className="settings-card appearance-card"><div><h2>Appearance</h2><p>Choose a color theme and adjust workspace spacing. Your choices are saved in this browser.</p></div><div className="appearance-controls"><AppearanceOptions /><fieldset className="appearance-options"><legend>Workspace density</legend><label><input type="radio" name="density" value="comfortable" checked={appearance === "comfortable"} onChange={() => changeAppearance("comfortable")} /> Comfortable</label><label><input type="radio" name="density" value="compact" checked={appearance === "compact"} onChange={() => changeAppearance("compact")} /> Compact</label></fieldset></div></section>
    <section className="settings-card"><div><h2>Password</h2><p>Set a strong password. Supabase Auth manages password storage and verification.</p></div><form action={passwordAction} className="settings-form"><label>New password<input name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required /></label>{password.error && <p className="form-message form-error" role="alert">{password.error}</p>}{password.message && <p className="form-message form-success" role="status">{password.message}</p>}<button className="button button-secondary" disabled={passwordPending}>{passwordPending ? "Updating…" : "Update password"}</button></form></section>
    <section className="settings-card privacy-card"><div><h2>External analysis privacy</h2><p>Reputation lookups are off unless you opt in during each scan. Only selected URLs are sent. Message text is sent to an ML service only when you opt in on the scanner form.</p></div><span className="privacy-default">OFF BY DEFAULT</span></section>
    <section className="settings-card danger-settings"><div><h2>Delete account</h2><p>This permanently removes your Supabase account and cascades deletion of saved analyses, indicators, and profile settings.</p></div><form action={async (formData) => { if (window.confirm("This permanently deletes your PhishGuard account and saved data. Continue?")) await deleteAccountAction(formData); }} className="settings-form"><label>Type DELETE to confirm<input name="confirmation" autoComplete="off" required pattern="DELETE" /></label><button className="button button-danger" type="submit">Delete my account</button></form></section>
  </div>;
}

