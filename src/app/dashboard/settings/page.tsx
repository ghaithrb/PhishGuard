import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/settings-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Settings" };
export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / SETTINGS</div><h1>Workspace settings.</h1><p>Sign in to manage profile, retention, and account settings.</p></div><div className="history-empty">Settings are available when Supabase Auth is configured.</div></div>;
  let displayName = String(user.user_metadata?.display_name || "");
  let retentionDays = 0;
  if (isSupabaseConfigured()) {
    const { data } = await (await createSupabaseServerClient()).from("profiles").select("display_name,retention_days").eq("id", user.id).maybeSingle();
    if (data) { displayName = data.display_name || displayName; retentionDays = data.retention_days || 0; }
  }
  return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / SETTINGS</div><h1>Workspace settings.</h1><p>Manage your account, privacy, and saved analysis preferences.</p></div><SettingsForm email={user.email || ""} displayName={displayName} retentionDays={retentionDays} /></div>;
}

