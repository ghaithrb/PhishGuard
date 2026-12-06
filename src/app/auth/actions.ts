"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient, getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { consumeRateLimit } from "@/lib/security/rate-limit";

export interface AuthActionState { error?: string; message?: string }
const credentials = z.object({ email: z.string().trim().email().max(320), password: z.string().min(8).max(128) });
const displayName = z.string().trim().max(80).optional();

export async function loginAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured. Add the public Supabase URL and anon key to enable sign in." };
  const input = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!input.success) return { error: "Enter a valid email and a password of at least 8 characters." };
  const digest = createHash("sha256").update(input.data.email.toLowerCase()).digest("hex");
  const rate = await consumeRateLimit(`auth:${digest}`, 10, 900);
  if (!rate.allowed) return { error: "Too many sign-in attempts. Try again later." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);
  if (error) return { error: "Unable to sign in with those details. Check your email and password, then try again." };
  const requested = String(formData.get("next") || "/dashboard");
  const safeNext = requested.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\") ? requested : "/dashboard";
  redirect(safeNext);
}

export async function registerAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) return { error: "Supabase is not configured. Add the public Supabase URL and anon key to enable registration." };
  const input = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const name = displayName.safeParse(formData.get("displayName") || undefined);
  if (!input.success || !name.success) return { error: "Enter a valid email, a display name under 80 characters, and a password of at least 8 characters." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    ...input.data,
    options: { data: { display_name: name.data || "" }, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/auth/callback` },
  });
  if (error || !data.user) return { error: "Unable to create the account. Check the details or try again later." };
  if (!data.session) return { message: "Check your email for a confirmation link. Your account will be ready after confirmation." };
  redirect("/dashboard");
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function updatePasswordAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const password = String(formData.get("password") || "");
  if (password.length < 12 || password.length > 128) return { error: "Choose a password between 12 and 128 characters." };
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to update your password." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { error: "Password update failed. Try again later." } : { message: "Password updated." };
}

export async function updateProfileAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to update your profile." };
  const name = String(formData.get("displayName") || "").trim().slice(0, 80);
  const retention = Number(formData.get("retentionDays"));
  if (![0, 30, 90, 365].includes(retention)) return { error: "Choose a valid retention option." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("profiles").update({ display_name: name || null, retention_days: retention, updated_at: new Date().toISOString() }).eq("id", user.id);
  return error ? { error: "Profile settings could not be saved. Confirm the database migration has been applied." } : { message: "Profile settings saved." };
}

export async function deleteAccountAction(formData: FormData): Promise<AuthActionState> {
  if (String(formData.get("confirmation") || "") !== "DELETE") return { error: "Type DELETE to confirm account deletion." };
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to delete your account." };
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return { error: "Account deletion needs a server-only Supabase service role key. Contact the deployment administrator." };
  const { createSupabaseAdminClient } = await import("@/lib/supabase/admin");
  const admin = createSupabaseAdminClient();
  if (!admin) return { error: "Account deletion is not configured." };
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "Account deletion failed. Try again later." };
  await (await createSupabaseServerClient()).auth.signOut();
  redirect("/?accountDeleted=1");
}

